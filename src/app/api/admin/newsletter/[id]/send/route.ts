import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { isValidUUID } from '@/lib/validation';
import { serverError } from '@/lib/api-error';
import { dateACorriger } from '@/emails/brief/jour';
import { getIssue } from '@/lib/newsletter/issues';
import { EchecEnvoi, sendNewsletterIssue } from '@/lib/newsletter/send';
import { logAuditEvent } from '@/lib/audit';

/** La préparation de la liste chez Resend peut prendre quelques minutes : le maximum de Vercel. */
export const maxDuration = 300;

interface Params { id: string; }

/**
 * La date en haut du mail, quand un envoi immédiat la rendrait fausse : elle dit aussi si le numéro
 * porte la citation du lundi. Un numéro programmé qui part en retard garde la sienne, et la reprise
 * d'un envoi interrompu n'est jamais gênée.
 */
async function dateAEcrire(id: string): Promise<string | null> {
  const numero = await getIssue(id);
  if (!numero?.content.brief || !['draft', 'scheduled'].includes(numero.status)) return null;
  const libelle = numero.content.issueDateLabel ?? '';
  if (numero.scheduled_at && !dateACorriger(libelle, numero.scheduled_at)) return null;
  return dateACorriger(libelle, new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Niamey' }));
}

/**
 * POST /api/admin/newsletter/:id/send
 * Envoie un numéro à toute son audience, ou reprend un envoi interrompu. Admin
 * seulement. La réponse arrive une fois le numéro parti ; un échec dit en clair
 * si quelque chose est parti.
 */
export async function POST(_req: NextRequest, ctx: { params: Promise<Params> }) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { user } = auth;

    const { id } = await ctx.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant de numéro invalide.' }, { status: 400 });
    }

    const date = await dateAEcrire(id);
    if (date) {
      return NextResponse.json({ error: `La date en haut du mail n’est pas celle d’aujourd’hui. Écrivez « ${date} », enregistrez, puis recommencez. Rien n’est parti.` }, { status: 422 });
    }

    const result = await sendNewsletterIssue(id);
    if (!result.dejaEnvoye) {
      await logAuditEvent(user.id, 'newsletter.send', 'newsletter', id, {
        recipientsCount: result.recipientsCount,
        refuses: result.refuses,
      });
    }
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    if (err instanceof EchecEnvoi) return NextResponse.json({ error: err.message }, { status: err.statut });
    return serverError(err, 'admin-newsletter-send');
  }
}
