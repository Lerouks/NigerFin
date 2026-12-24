import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Sentry from '@sentry/nextjs';
import { requireAdmin } from '@/lib/admin-auth';
import { montantRecu } from '@/config/pricing';
import { lireToutesLesLignes } from '@/lib/pagination';
import {
  derniersMoisNiamey,
  encaisseDuMois,
  encaisseEntre,
  encaisseParMois,
  evolution,
  periodesNiamey,
  type PaiementVerifie,
} from '../overview/indicateurs';

/**
 * Le détail du revenu, lu par Argent en secours quand l'aperçu ne donne pas
 * la courbe des mois. Il compte comme le Cockpit (overview/indicateurs.ts) :
 * ce que NFI reçoit, frais d'iPay déduits, à la date de validation, sur le
 * calendrier de Niamey. Avant le 23/12/2026, la route lisait les paiements en
 * une seule fois (1 000 lignes au plus, sans le dire), bornait les mois à
 * l'heure du serveur, oubliait la dernière journée du mois précédent, et une
 * lecture en échec répondait 0 FCFA au lieu d'une erreur.
 */

type PaiementDuDetail = PaiementVerifie & { tier: string | null };

const ECHEC_LECTURE = 'Le revenu n’a pas pu être lu. Réessayez dans un instant.';

/** Tous les paiements validés, lus par pages, avec leur formule. */
async function lirePaiements(service: SupabaseClient): Promise<{ data: PaiementDuDetail[]; error: unknown }> {
  const { count, error } = await service
    .from('payment_requests')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'verified');
  if (error) return { data: [] as PaiementDuDetail[], error };
  return lireToutesLesLignes<PaiementDuDetail>(
    (debut, fin) =>
      service
        .from('payment_requests')
        .select('user_id, amount, tier, billing_cycle, payment_method, created_at, verified_at, subscription_expires_at')
        .eq('status', 'verified')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(debut, fin),
    { total: count },
  );
}

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { serviceClient } = auth;

  const [paiements, enAttente] = await Promise.all([
    lirePaiements(serviceClient),
    serviceClient
      .from('payment_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
  ]);

  // Un revenu faux est pire qu'un revenu absent : une lecture en échec
  // répond une erreur, jamais 0 FCFA.
  if (paiements.error || enAttente.error) {
    Sentry.captureException(paiements.error ?? enAttente.error, { tags: { context: 'admin-revenue' } });
    return NextResponse.json({ error: ECHEC_LECTURE }, { status: 500 });
  }

  const lignes = paiements.data;
  const maintenant = new Date();
  const { debutMois, debutMoisPrecedent } = periodesNiamey(maintenant);

  let totalRevenue = 0;
  const byTier: Record<string, number> = { premium: 0 };
  const byMethod: Record<string, number> = {};
  for (const p of lignes) {
    const montant = montantRecu(p);
    totalRevenue += montant;
    const formule = p.tier ?? 'premium';
    byTier[formule] = (byTier[formule] ?? 0) + montant;
    const moyen = p.payment_method ?? 'inconnu';
    byMethod[moyen] = (byMethod[moyen] ?? 0) + montant;
  }

  const thisMonth = encaisseDuMois(lignes, maintenant);
  const lastMonth = encaisseEntre(lignes, debutMoisPrecedent, debutMois);
  const parMois = encaisseParMois(lignes);
  const monthly = derniersMoisNiamey(maintenant, 12).map(({ cle }) => ({ month: cle, revenue: parMois[cle] ?? 0 }));

  return NextResponse.json({
    totalRevenue,
    thisMonth,
    lastMonth,
    // Null quand le mois précédent n'a rien encaissé : l'ancien « +100 % » était un chiffre inventé.
    growthPercent: evolution(thisMonth, lastMonth),
    byTier,
    byMethod,
    monthly,
    totalPayments: lignes.length,
    pendingCount: enAttente.count ?? 0,
  });
}
