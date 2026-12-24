import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { listSubscribers } from '@/lib/newsletter/subscribers';
import { PRE_LANCEMENT_PAR_DEFAUT } from '@/lib/pre-lancement';

/** Ce que l'écran affiche quand la lecture des réglages échoue. */
const LECTURE_REGLAGES_ECHOUEE = 'La lecture des réglages du site a échoué. Réessayez.';

// GET, admin read of site features toggles
export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { data, error } = await auth.serviceClient
    .from('site_features')
    .select('market_ticker_enabled, prelaunch_enabled, updated_at')
    .eq('id', 1)
    .maybeSingle();

  // Une lecture en échec n'est jamais présentée comme un réglage : avant le
  // 23/12/2026, elle devenait « prelaunch_enabled: false », et l'écran
  // annonçait « Site en ligne » alors que le site restait fermé.
  if (error) {
    return NextResponse.json({ error: LECTURE_REGLAGES_ECHOUEE }, { status: 503 });
  }

  // Nombre d'inscrits à la liste de lancement (source='prelaunch', actifs).
  const { total: waitlistCount } = await listSubscribers({
    source: 'prelaunch',
    status: 'active',
    limit: 1,
  });

  if (!data) {
    // Aucune ligne : les valeurs que le site applique lui-même dans ce cas,
    // c'est-à-dire la porte du pré-lancement (src/lib/pre-lancement.ts).
    return NextResponse.json({
      market_ticker_enabled: true,
      prelaunch_enabled: PRE_LANCEMENT_PAR_DEFAUT,
      updated_at: null,
      waitlist_count: waitlistCount,
    });
  }

  return NextResponse.json({ ...data, waitlist_count: waitlistCount });
}

// PUT, admin update site features
export async function PUT(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const { serviceClient } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
  }
  const { market_ticker_enabled, prelaunch_enabled } =
    body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};

  const updates: Record<string, unknown> = {};
  if (typeof market_ticker_enabled === 'boolean') {
    updates.market_ticker_enabled = market_ticker_enabled;
  }
  if (typeof prelaunch_enabled === 'boolean') {
    updates.prelaunch_enabled = prelaunch_enabled;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'Rien à enregistrer.' }, { status: 400 });
  }

  // La ligne manque (base neuve) : elle naît avec le pré-lancement que le site
  // applique dans ce cas, jamais avec la valeur par défaut de la colonne
  // (false). Avant le 23/12/2026, un upsert du seul bandeau des marchés aurait
  // créé la ligne avec prelaunch_enabled = false, et ouvert le site au public.
  const { data: existante, error: erreurLecture } = await serviceClient
    .from('site_features')
    .select('id')
    .eq('id', 1)
    .maybeSingle();
  if (erreurLecture) {
    return serverError(erreurLecture, 'admin-site-features');
  }

  const ecriture = existante
    ? serviceClient.from('site_features').update(updates).eq('id', 1)
    : serviceClient.from('site_features').insert({ id: 1, prelaunch_enabled: PRE_LANCEMENT_PAR_DEFAUT, ...updates });
  const { data, error } = await ecriture.select().single();

  if (error) {
    return serverError(error, 'admin-site-features');
  }

  // Invalide le cache du fetcher serveur + force re-render de tout le site.
  // Mode 'layout' : le mode pré-lancement est appliqué dans le layout racine,
  // donc toutes les routes doivent être revalidées, pas seulement la home.
  revalidateTag('site-features', 'max');
  revalidatePath('/', 'layout');

  return NextResponse.json(data);
}
