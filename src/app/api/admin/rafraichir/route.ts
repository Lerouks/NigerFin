import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { safeParseJSON } from '@/lib/validation';
import { revaliderArticles } from '@/lib/revalidation-contenus';

/**
 * POST /api/admin/rafraichir   Corps : { type: 'article', slug?: string }
 *
 * L'app NFI écrit les articles directement en base, par son serveur-pont : le
 * site n'en sait rien. Depuis l'étape 9, l'accueil, les rubriques et les pages
 * d'articles sont gardés en cache jusqu'à une heure. Sans cet appel, un article
 * publié depuis l'app n'apparaissait qu'une heure plus tard, et un article
 * retiré restait lisible jusque-là (12/12/2026). L'app appelle cette route
 * après chaque écriture d'article ; l'admin du site, lui, rafraîchit déjà.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth && auth.error) return auth.error;

  const body = (await safeParseJSON(req)) as { type?: unknown; slug?: unknown } | null;
  if (body?.type !== 'article') {
    return NextResponse.json({ error: 'Type de contenu inconnu.' }, { status: 400 });
  }
  const slug = typeof body.slug === 'string' && /^[\p{L}\p{N}-]{1,200}$/u.test(body.slug) ? body.slug : null;
  revaliderArticles(slug);
  return NextResponse.json({ ok: true, slug });
}
