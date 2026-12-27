import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { getAllArticles } from '@/lib/articles';
import { getCours } from '@/lib/apprendre/donnees';
import { apercuDeLArticle, ARTICLES_DU_TELEPHONE } from '@/lib/newsletter/apercu-telephone';
import { changements, lireReglages, photoValide, refusDesTextes } from '@/lib/nfi-plus/reglages';
import { ETIQUETTE_NFI_PLUS } from '@/lib/site-data';

/** Assez d'articles récents pour y trouver un gratuit et un réservé. */
const ARTICLES_LUS = 30;

/** L'écran « Fenêtres et murs » : ce qui a été changé, et où voir chaque fenêtre et chaque mur. */
export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const [{ data, error }, articles, cours] = await Promise.all([
    auth.serviceClient.from('site_features').select('fenetres_et_murs').eq('id', 1).maybeSingle(),
    getAllArticles(1, ARTICLES_LUS).then((r) => r.articles).catch(() => []),
    getCours().catch(() => []),
  ]);
  // Une lecture en échec n'est pas un écran aux réglages d'origine : l'écran le dit.
  if (error || !data) {
    return NextResponse.json({ error: 'La lecture des réglages a échoué. Réessayez.' }, { status: 503 });
  }

  const adresse = (reserve: boolean) => {
    const article = articles.find((a) => a.isPremium === reserve);
    return article ? `/articles/${article.slug.current}` : null;
  };
  return NextResponse.json({
    reglages: data.fenetres_et_murs ?? {},
    ou: {
      articleGratuit: adresse(false),
      articleReserve: adresse(true),
      lecon: cours.flatMap((c) => c.lecons).find((l) => l.premium)?.href ?? null,
    },
    telephone: articles.slice(0, ARTICLES_DU_TELEPHONE).map(apercuDeLArticle),
  });
}

/** Enregistre tout l'écran d'un coup ; la base ne garde que ce qui diffère du code. */
export async function PUT(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  let demande: unknown;
  try {
    demande = await request.json();
  } catch {
    demande = null;
  }
  if (!demande || typeof demande !== 'object' || Array.isArray(demande)) {
    return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
  }
  // Un texte ou une photo refusés se disent : lireReglages, lui, reprendrait ceux d'origine sans un mot.
  const { photo } = demande as { photo?: unknown };
  const refus = refusDesTextes(demande) ?? (photo && !photoValide(photo) ? 'La photo est introuvable. Choisissez-la à nouveau.' : null);
  if (refus) return NextResponse.json({ error: refus }, { status: 400 });

  const { data, error } = await auth.serviceClient
    .from('site_features')
    .update({ fenetres_et_murs: changements(lireReglages(demande)) })
    .eq('id', 1)
    .select('fenetres_et_murs')
    .maybeSingle();
  if (error) return serverError(error, 'admin-nfi-plus');
  if (!data) return NextResponse.json({ error: 'Les réglages du site sont introuvables. Rechargez la page.' }, { status: 404 });

  // Le layout racine lit ces réglages : toutes les pages gardées en cache se refont.
  revalidateTag(ETIQUETTE_NFI_PLUS, { expire: 0 });
  revalidatePath('/', 'layout');
  return NextResponse.json({ reglages: data.fenetres_et_murs });
}
