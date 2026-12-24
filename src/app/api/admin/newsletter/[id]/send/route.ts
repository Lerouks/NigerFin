import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { isValidUUID } from '@/lib/validation';
import { serverError } from '@/lib/api-error';
import { EchecEnvoi, sendNewsletterIssue } from '@/lib/newsletter/send';
import { logAuditEvent } from '@/lib/audit';

/** La préparation de la liste chez Resend peut prendre quelques minutes : le maximum de Vercel. */
export const maxDuration = 300;

interface Params { id: string; }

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
