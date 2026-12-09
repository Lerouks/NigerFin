import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { logAuditEvent } from '@/lib/audit';
import { safeParseJSON } from '@/lib/validation';
import { serverError } from '@/lib/api-error';

/**
 * POST /api/admin/jours-offerts { jours } : ajoute 1 à 31 jours à tous les
 * accès NFI+ en cours, en une transaction (ajouter_jours_acces, migration
 * 00038). C'est la règle des conditions de vente après une panne de plus de
 * 24 heures : les jours perdus s'ajoutent d'office, sans que le lecteur ait à
 * le demander.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const { user, serviceClient } = auth;

    const body = (await safeParseJSON(request)) as { jours?: unknown } | null;
    const jours = typeof body?.jours === 'number' ? body.jours : Number(body?.jours);
    if (!Number.isInteger(jours) || jours < 1 || jours > 31) {
      return NextResponse.json({ error: 'Indiquez un nombre de jours entre 1 et 31.' }, { status: 400 });
    }

    const { data, error } = await serviceClient.rpc('ajouter_jours_acces', { p_jours: jours });
    if (error) return serverError(error, 'jours-offerts');
    const comptes = typeof data === 'number' ? data : 0;

    await logAuditEvent(user.id, 'jours_offerts_ajoutes', 'subscription', undefined, { jours, comptes });
    return NextResponse.json({ success: true, comptes });
  } catch (err) {
    return serverError(err, 'jours-offerts');
  }
}
