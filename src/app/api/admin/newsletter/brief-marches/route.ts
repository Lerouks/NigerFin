import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { marchesDuBrief } from '@/lib/newsletter/marches-brief';

// Toujours les cours du moment : jamais de réponse gardée en cache.
export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/newsletter/brief-marches
 * Les quatre cases « Les marchés » du Brief NFI, calculées sur les cours que le site
 * relève : clôture du dernier vendredi et variation sur une semaine. Lecture seule,
 * rien n'est enregistré : l'éditeur range les chiffres dans le brouillon. Admin seulement.
 */
export async function GET() {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    return NextResponse.json(await marchesDuBrief(), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    return serverError(err, 'admin-newsletter-brief-marches');
  }
}
