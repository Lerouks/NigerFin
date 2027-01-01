import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { marchesDuBrief } from '@/lib/newsletter/marches-brief';

// Toujours les cours du moment : jamais de réponse gardée en cache.
export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/newsletter/brief-marches?depart=2027-01-04
 * Les six cases « Les marchés » du Relevé NFI, calculées sur les cours que le site
 * relève : clôture de la veille du départ et variation sur une semaine. Lecture seule,
 * rien n'est enregistré : l'éditeur range les chiffres dans le brouillon. Admin seulement.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;
    const depart = request.nextUrl.searchParams.get('depart') ?? '';
    const jour = /^\d{4}-\d{2}-\d{2}$/.test(depart) && !Number.isNaN(Date.parse(depart)) ? depart : null;
    return NextResponse.json(await marchesDuBrief(jour), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    return serverError(err, 'admin-newsletter-brief-marches');
  }
}
