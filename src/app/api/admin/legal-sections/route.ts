import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { mettreALaCorbeille } from '@/lib/corbeille';
import { revaliderPagesLegales as revalidateAllLegalPages } from '@/lib/revalidation-contenus';
import { isValidUUID, safeParseJSON } from '@/lib/validation';

const DEMANDE_ILLISIBLE = 'Demande illisible. Rechargez la page, puis recommencez.';
const RIEN_ENREGISTRE = 'Rien n’a été enregistré. Réessayez.';

const SectionModifiee = z.object({
  id: z.string().refine((v) => isValidUUID(v)),
  heading: z.string().max(500),
  text: z.string().max(200_000),
  display_order: z.number().int().min(0).max(100_000),
});

const CorpsEnregistrement = z.object({
  sections: z.array(SectionModifiee).max(500),
});

const NouvelleSection = z.object({
  page_slug: z.string().trim().min(1).max(80),
  heading: z.string().trim().min(1).max(500),
  text: z.string().max(200_000).optional(),
  display_order: z.number().int().min(0).max(100_000).optional(),
});

/** Un échec d'écriture : signalé à Sentry, et l'écran apprend que rien n'est parti. */
function echecEcriture(erreur: unknown): NextResponse {
  Sentry.captureException(erreur, { tags: { context: 'admin-legal-sections' } });
  return NextResponse.json({ error: RIEN_ENREGISTRE }, { status: 500 });
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const slug = req.nextUrl.searchParams.get('page') || 'mentions-legales';

  const { data, error } = await auth.serviceClient
    .from('legal_sections')
    .select('*')
    .eq('page_slug', slug)
    .order('display_order', { ascending: true });

  if (error) return serverError(error, 'admin-legal-sections');

  return NextResponse.json(data || []);
}

/**
 * Enregistre toutes les sections d'une page d'un seul geste. Jusqu'au
 * 23/12/2026, la route les écrivait une par une et s'arrêtait à la première
 * erreur : les premières restaient enregistrées, sans que les pages soient
 * rafraîchies, et la base gardait une version mixte que l'écran taisait.
 *
 * Désormais, un seul upsert (une seule instruction SQL, donc tout ou rien)
 * écrit la liste complète. Il ne doit rien créer : les identifiants sont
 * d'abord relus, et la page de chaque section vient de la base, jamais de la
 * demande. Une section supprimée entre-temps arrête tout avant l'écriture.
 */
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  let brut: unknown;
  try {
    brut = await req.json();
  } catch {
    return NextResponse.json({ error: DEMANDE_ILLISIBLE }, { status: 400 });
  }
  const lu = CorpsEnregistrement.safeParse(brut);
  if (!lu.success) {
    return NextResponse.json({ error: 'Une section est incomplète. Rechargez la page, puis recommencez.' }, { status: 400 });
  }
  const { sections } = lu.data;
  if (sections.length === 0) return NextResponse.json({ success: true });

  const ids = sections.map((s) => s.id);
  if (new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: 'Une section apparaît deux fois. Rechargez la page, puis recommencez.' }, { status: 400 });
  }

  const { data: existantes, error: erreurLecture } = await auth.serviceClient
    .from('legal_sections')
    .select('id, page_slug')
    .in('id', ids);
  if (erreurLecture) return echecEcriture(erreurLecture);

  const pageDe = new Map<string, string>();
  for (const ligne of (existantes ?? []) as { id: string; page_slug: string }[]) {
    pageDe.set(ligne.id, ligne.page_slug);
  }
  if (ids.some((id) => !pageDe.has(id))) {
    return NextResponse.json(
      { error: 'Une section a été supprimée entre-temps. Rien n’a été enregistré : rechargez la page, puis recommencez.' },
      { status: 409 },
    );
  }

  const maintenant = new Date().toISOString();
  const lignes = sections.map((s) => ({
    id: s.id,
    page_slug: pageDe.get(s.id)!,
    heading: s.heading,
    text: s.text,
    display_order: s.display_order,
    updated_at: maintenant,
  }));

  const { error } = await auth.serviceClient
    .from('legal_sections')
    .upsert(lignes, { onConflict: 'id' });
  if (error) return echecEcriture(error);

  revalidateAllLegalPages();
  return NextResponse.json({ success: true });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  let brut: unknown;
  try {
    brut = await req.json();
  } catch {
    return NextResponse.json({ error: DEMANDE_ILLISIBLE }, { status: 400 });
  }
  const lu = NouvelleSection.safeParse(brut);
  if (!lu.success) {
    return NextResponse.json({ error: 'Indiquez la page et le titre de la section.' }, { status: 400 });
  }
  const { page_slug, heading, text, display_order } = lu.data;

  const { data, error } = await auth.serviceClient
    .from('legal_sections')
    .insert({ page_slug, heading, text: text || '', display_order: display_order || 0 })
    .select()
    .single();

  if (error) return serverError(error, 'admin-legal-sections');

  revalidateAllLegalPages();
  return NextResponse.json(data);
}

// DELETE: la section part à la corbeille. La corbeille rafraîchit elle-même
// les pages légales, avec la même liste qu'à la restauration.
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const corps = await safeParseJSON<{ id?: unknown }>(req);
  if (!corps || !isValidUUID(corps.id)) {
    return NextResponse.json({ error: 'Identifiant de section manquant ou invalide.' }, { status: 400 });
  }

  const resultat = await mettreALaCorbeille(auth.serviceClient, 'legal_sections', corps.id, auth.user.id);
  if (!resultat.ok) return NextResponse.json({ error: resultat.motif }, { status: resultat.statut });
  return NextResponse.json({ success: true, corbeille: true, idCorbeille: resultat.idCorbeille });
}
