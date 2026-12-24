import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { verifyBearerSecret } from '@/lib/secret-compare';
import { createServiceClient } from '@/lib/supabase';
import { sendTransactionalEmail } from '@/lib/email';
import { subscriptionExpirationWarningEmail, subscriptionExpiredEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { nomDuLecteur } from '@/lib/paiement/activation';
import { rappelDuJour, type Rappel } from '@/lib/paiement/rappels';

/**
 * Tâche du matin (9 h à Niamey) : les rappels de fin d'accès NFI+, chacun
 * avec un bouton « Prolonger mon accès » (décision du propriétaire du 07/12/2026).
 *
 * - 7 jours avant la fin, pour les accès de 3 mois et d'un an ;
 * - 3 jours avant ;
 * - le jour de la fin ;
 * - 3 jours après, si l'accès n'a pas été prolongé.
 *
 * Les jours se comptent sur le calendrier de Niamey. Chaque rappel envoyé
 * s'inscrit dans rappels_fin_acces (migration 00038), après l'envoi réussi
 * seulement : un rappel ne part jamais deux fois, et un échec est retenté le
 * lendemain s'il est encore du jour. Quand le lecteur prolonge, sa fin d'accès
 * change et ses rappels repartent pour la nouvelle date.
 *
 * Appel : GET /api/cron/expiration-warning, en-tête Authorization: Bearer <CRON_SECRET>.
 */

const JOUR = 24 * 60 * 60 * 1000;

interface ProfilARappeler {
  id: string;
  email: string | null;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  subscription_status: string;
  subscription_start: string | null;
  subscription_end: string;
}

export async function GET(request: NextRequest) {
  if (!verifyBearerSecret(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const service = createServiceClient();
  if (!service) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const maintenant = new Date();
  const { data: profils, error } = await service
    .from('user_profiles')
    .select('id, email, full_name, first_name, last_name, subscription_status, subscription_start, subscription_end')
    .in('subscription_status', ['active', 'expired'])
    .gte('subscription_end', new Date(maintenant.getTime() - 4 * JOUR).toISOString())
    .lte('subscription_end', new Date(maintenant.getTime() + 8 * JOUR).toISOString());
  if (error) {
    Sentry.captureException(error, { tags: { context: 'rappels-lecture' } });
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 });
  }

  const candidats = ((profils ?? []) as ProfilARappeler[]).filter((p) => Boolean(p.email));
  if (!candidats.length) return NextResponse.json({ envoyes: 0, prevus: 0 });

  const { data: abonnements, error: e0 } = await service
    .from('subscriptions')
    .select('user_id, billing_cycle')
    .in('user_id', candidats.map((p) => p.id));
  if (e0) {
    Sentry.captureException(e0, { tags: { context: 'rappels-formules' } });
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 });
  }
  const formules = new Map((abonnements ?? []).map((a) => [a.user_id as string, (a.billing_cycle as string | null) ?? undefined]));

  const aRappeler = candidats
    .map((profil) => ({ profil, rappel: rappelDuJour(profil, maintenant, formules.get(profil.id)) }))
    .filter((x): x is { profil: ProfilARappeler; rappel: Rappel } => x.rappel !== null);
  if (!aRappeler.length) return NextResponse.json({ envoyes: 0, prevus: 0 });

  const { data: dejaEnvoyes, error: e1 } = await service
    .from('rappels_fin_acces')
    .select('user_id, fin_acces, rappel')
    .in('user_id', aRappeler.map((x) => x.profil.id));
  if (e1) {
    Sentry.captureException(e1, { tags: { context: 'rappels-deja-envoyes' } });
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 });
  }
  const envoyes = new Set((dejaEnvoyes ?? []).map((r) => `${r.user_id}|${new Date(r.fin_acces as string).getTime()}|${r.rappel}`));

  let nombre = 0;
  for (const { profil, rappel } of aRappeler) {
    const fin = profil.subscription_end;
    if (envoyes.has(`${profil.id}|${new Date(fin).getTime()}|${rappel}`)) continue;
    const formule = formules.get(profil.id);
    const nom = nomDuLecteur(profil);

    try {
      const mail = rappel === 'j+3'
        ? await applyOverridesTo('subscription_expired', subscriptionExpiredEmail(nom, fin, formule))
        : await applyOverridesTo(
            'subscription_expiration_warning',
            subscriptionExpirationWarningEmail(nom, fin, rappel === 'j-7' ? 7 : rappel === 'j-3' ? 3 : 0, formule, new Date(fin) <= maintenant),
          );
      const envoi = await sendTransactionalEmail({
        to: profil.email as string,
        ...mail,
        emailType: rappel === 'j+3' ? 'subscription_expired' : 'subscription_expiration_warning',
        userId: profil.id,
      });
      if (!envoi) continue;
      nombre++;
      const { error: e2 } = await service.from('rappels_fin_acces').insert({ user_id: profil.id, fin_acces: fin, rappel });
      if (e2) Sentry.captureException(e2, { tags: { context: 'rappels-inscription' }, extra: { userId: profil.id, rappel } });
    } catch (err) {
      Sentry.captureException(err, { tags: { context: 'rappels-envoi' }, extra: { userId: profil.id, rappel } });
    }
  }

  return NextResponse.json({ envoyes: nombre, prevus: aRappeler.length });
}
