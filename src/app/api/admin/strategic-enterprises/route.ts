import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { mettreALaCorbeille } from '@/lib/corbeille';
import { revaliderEntreprises as purgeAtlasCache } from '@/lib/revalidation-contenus';
import { isValidUUID } from '@/lib/validation';
import type { createServiceClient } from '@/lib/supabase';

/**
 * Bloque les schemes dangereux dans une URL stockee en DB (vecteur javascript:
 * en href). Whitelist stricte http/https. Renvoie null si invalide ou vide.
 */
function sanitizeUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** L'adresse d'une fiche, écrite comme l'atlas l'attend : minuscules, sans accents, des tirets. */
function slugify(texte: string): string {
  return texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const ADRESSE_PRISE = 'Une autre fiche utilise déjà cette adresse. Choisissez-en une autre.';
const VEDETTE_PRISE = 'Une autre fiche vient de devenir la vedette de l’atlas. Réessayez.';
const ADRESSE_VIDE = 'Indiquez l’adresse de la fiche, ou un nom qui contient des lettres.';

/** Une contrainte unique refusée : l'adresse (slug) ou la vedette (index partiel). */
function reponseDoublon(erreur: { code?: string; message?: string } | null): NextResponse | null {
  if (erreur?.code !== '23505') return null;
  const vedette = (erreur.message ?? '').includes('featured');
  return NextResponse.json({ error: vedette ? VEDETTE_PRISE : ADRESSE_PRISE }, { status: 409 });
}

/**
 * Schema Zod commun pour POST + PUT. Tous les champs hors name/sector sont
 * optionnels. Les URLs sont sanitisees via sanitizeUrl en aval pour bloquer
 * javascript: et autres schemes. Le PUT accepte les memes champs + id.
 */
const enterpriseInputSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis').max(120),
  sector: z.string().trim().min(1, 'Secteur requis').max(80),
  description: z.string().trim().max(2000).optional().default(''),
  detailed_description: z.string().trim().max(20000).nullable().optional(),
  full_name: z.string().trim().max(240).nullable().optional(),
  slug: z.string().trim().max(120).nullable().optional(),
  founded_year: z
    .union([z.number().int().min(1800).max(2100), z.null()])
    .optional(),
  headquarters: z.string().trim().max(200).nullable().optional(),
  employees: z.string().trim().max(200).nullable().optional(),
  revenue: z.string().trim().max(200).nullable().optional(),
  ownership: z.string().trim().max(500).nullable().optional(),
  website: z.string().trim().max(500).nullable().optional(),
  logo_url: z.string().trim().max(500).nullable().optional(),
  image_url: z.string().trim().max(500).nullable().optional(),
  display_order: z.number().int().min(0).max(9999).optional(),
  is_visible: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  // Les points clés du formulaire (28/12/2026) : trois au plus, chacun complet.
  key_facts: z
    .array(z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(80) }))
    .max(3)
    .nullable()
    .optional(),
});

/** Le nom de chaque champ tel que le formulaire de l'admin l'affiche. */
const NOMS_DES_CHAMPS: Readonly<Record<string, string>> = {
  name: 'Nom',
  sector: 'Secteur',
  description: 'Description courte',
  detailed_description: 'Description détaillée',
  full_name: 'Nom complet',
  slug: 'Adresse de la fiche',
  founded_year: 'Année de fondation',
  headquarters: 'Siège social',
  employees: 'Employés',
  revenue: 'Chiffre d’affaires',
  ownership: 'Actionnariat',
  website: 'Site web',
  logo_url: 'Adresse du logo',
  image_url: 'Adresse de l’image',
  display_order: 'Ordre d’affichage',
  is_visible: 'Visible sur le site',
  is_featured: 'Vedette de l’atlas',
  key_facts: 'Points clés',
};

/**
 * Le champ refusé, nommé comme dans le formulaire. Avant le 23/12/2026, la
 * route répondait « Donnees invalides » sans dire lequel : il fallait
 * deviner. Les messages de Zod, en anglais, ne sont jamais renvoyés.
 */
function messageFicheRefusee(erreur: z.ZodError): string {
  const probleme = erreur.issues[0];
  const champ = probleme ? NOMS_DES_CHAMPS[String(probleme.path[0])] : undefined;
  if (!probleme || !champ) return 'Données invalides. Vérifiez les champs de la fiche.';
  const nom = `«\u202f${champ}\u202f»`;
  const nombre = 'origin' in probleme && (probleme.origin === 'number' || probleme.origin === 'int');
  if (probleme.code === 'too_big') {
    return nombre ? `Données invalides\u00a0: la valeur de ${nom} est trop grande.` : `Données invalides\u00a0: le champ ${nom} est trop long.`;
  }
  if (probleme.code === 'too_small') {
    return nombre ? `Données invalides\u00a0: la valeur de ${nom} est trop petite.` : `Données invalides\u00a0: le champ ${nom} est obligatoire.`;
  }
  return `Données invalides\u00a0: vérifiez le champ ${nom}.`;
}

// GET: list all strategic enterprises (admin)
export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { data, error } = await auth.serviceClient
    .from('strategic_enterprises')
    .select('*')
    .order('display_order')
    .order('name');

  if (error) return serverError(error, 'admin-strategic-enterprises');
  return NextResponse.json(data);
}

// POST: create
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
  }

  const parsed = enterpriseInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: messageFicheRefusee(parsed.error), issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const input = parsed.data;

  // L'adresse tapée, remise en forme, sinon celle du nom.
  const finalSlug = slugify(input.slug ?? '') || slugify(input.name);
  if (!finalSlug) {
    return NextResponse.json({ error: ADRESSE_VIDE }, { status: 400 });
  }

  const { data, error } = await auth.serviceClient
    .from('strategic_enterprises')
    .insert({
      name: input.name,
      slug: finalSlug,
      sector: input.sector,
      description: input.description ?? '',
      logo_url: sanitizeUrl(input.logo_url),
      image_url: sanitizeUrl(input.image_url),
      display_order: input.display_order ?? 0,
      is_visible: input.is_visible ?? true,
      full_name: input.full_name ?? null,
      founded_year: input.founded_year ?? null,
      headquarters: input.headquarters ?? null,
      employees: input.employees ?? null,
      revenue: input.revenue ?? null,
      ownership: input.ownership ?? null,
      website: sanitizeUrl(input.website),
      detailed_description: input.detailed_description ?? null,
      key_facts: input.key_facts ?? [],
      // La vedette se donne après l'insertion, comme au PUT : l'index unique
      // partiel refuserait une seconde vedette. Jusqu'au 23/12/2026, la case
      // cochée à la création était tout simplement perdue.
      is_featured: false,
    })
    .select()
    .single();

  const doublon = reponseDoublon(error);
  if (doublon) return doublon;
  if (error) return serverError(error, 'admin-strategic-enterprises');

  if (input.is_featured === true && data?.id) {
    const vedette = await donnerLaVedette(auth.serviceClient, data.id);
    purgeAtlasCache(data.slug);
    if (!vedette.ok) {
      return NextResponse.json({
        ...data,
        avertissement: 'La fiche est créée, mais elle n’a pas pu devenir la vedette de l’atlas. Modifiez-la pour cocher à nouveau «\u202fVedette\u202f».',
      });
    }
    return NextResponse.json(vedette.fiche);
  }

  purgeAtlasCache(data?.slug);
  return NextResponse.json(data);
}

/**
 * Fait d'une fiche la seule vedette de l'atlas : les autres perdent d'abord la
 * vedette (l'index unique partiel refuserait sinon), puis celle-ci la reçoit.
 */
async function donnerLaVedette(
  service: NonNullable<ReturnType<typeof createServiceClient>>,
  id: string,
): Promise<{ ok: true; fiche: unknown } | { ok: false }> {
  const { error: erreurRetrait } = await service
    .from('strategic_enterprises')
    .update({ is_featured: false })
    .eq('is_featured', true)
    .neq('id', id);
  if (erreurRetrait) return { ok: false };
  const { data, error } = await service
    .from('strategic_enterprises')
    .update({ is_featured: true, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) return { ok: false };
  return { ok: true, fiche: data };
}

// PUT: update (partial updates accepted, all fields optional)
const enterpriseUpdateSchema = enterpriseInputSchema.partial().extend({
  id: z.string().uuid('Identifiant de fiche invalide.'),
});

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
  }

  const parsed = enterpriseUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: messageFicheRefusee(parsed.error), issues: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { id, ...input } = parsed.data;

  // L'état d'avant : son adresse (pour rafraîchir aussi l'ancienne page quand
  // elle change) et son nom (pour recalculer une adresse vidée).
  const { data: avant, error: erreurLecture } = await auth.serviceClient
    .from('strategic_enterprises')
    .select('slug, name')
    .eq('id', id)
    .maybeSingle();
  if (erreurLecture) return serverError(erreurLecture, 'admin-strategic-enterprises');
  if (!avant) return NextResponse.json({ error: 'Fiche introuvable.' }, { status: 404 });
  const ancienneAdresse = typeof avant.slug === 'string' && avant.slug ? avant.slug : null;

  // Construit l'objet update avec UNIQUEMENT les champs whitelistes presents.
  // Bloque le mass assignment sur des colonnes systeme (created_at, etc.).
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) updates.name = input.name;
  if (input.sector !== undefined) updates.sector = input.sector;
  if (input.description !== undefined) updates.description = input.description;
  if (input.detailed_description !== undefined) updates.detailed_description = input.detailed_description;
  if (input.full_name !== undefined) updates.full_name = input.full_name;
  // Une adresse vidée se recalcule à partir du nom, comme à la création : avant
  // le 23/12/2026, elle était enregistrée vide et la fiche devenait
  // injoignable. Une adresse tapée n'est remise en forme que si elle change :
  // une adresse déjà en base reste telle quelle.
  if (input.slug !== undefined) {
    const tapee = (input.slug ?? '').trim();
    const inchangee = tapee !== '' && tapee === ancienneAdresse;
    if (!inchangee) {
      const nouvelleAdresse = slugify(tapee) || slugify(input.name ?? String(avant.name ?? ''));
      if (!nouvelleAdresse) {
        return NextResponse.json({ error: ADRESSE_VIDE }, { status: 400 });
      }
      if (nouvelleAdresse !== ancienneAdresse) updates.slug = nouvelleAdresse;
    }
  }
  if (input.founded_year !== undefined) updates.founded_year = input.founded_year;
  if (input.headquarters !== undefined) updates.headquarters = input.headquarters;
  if (input.employees !== undefined) updates.employees = input.employees;
  if (input.revenue !== undefined) updates.revenue = input.revenue;
  if (input.ownership !== undefined) updates.ownership = input.ownership;
  if (input.website !== undefined) updates.website = sanitizeUrl(input.website);
  if (input.logo_url !== undefined) updates.logo_url = sanitizeUrl(input.logo_url);
  if (input.image_url !== undefined) updates.image_url = sanitizeUrl(input.image_url);
  if (input.display_order !== undefined) updates.display_order = input.display_order;
  if (input.is_visible !== undefined) updates.is_visible = input.is_visible;
  if (input.is_featured !== undefined) updates.is_featured = input.is_featured;
  if (input.key_facts !== undefined) updates.key_facts = input.key_facts;

  // is_featured exclusif : si on set true, on unset toutes les autres avant
  // (l'index unique partial Postgres bloquerait sinon).
  if (updates.is_featured === true) {
    const { error: unsetError } = await auth.serviceClient
      .from('strategic_enterprises')
      .update({ is_featured: false })
      .eq('is_featured', true)
      .neq('id', id);
    if (unsetError) return serverError(unsetError, 'admin-strategic-enterprises-unset-featured');
  }

  const { data, error } = await auth.serviceClient
    .from('strategic_enterprises')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  const doublon = reponseDoublon(error);
  if (doublon) return doublon;
  if (error) return serverError(error, 'admin-strategic-enterprises');
  purgeAtlasCache(data?.slug);
  if (ancienneAdresse && ancienneAdresse !== data?.slug) {
    revalidatePath(`/entreprises/${ancienneAdresse}`);
  }
  return NextResponse.json(data);
}

// DELETE: la fiche part à la corbeille. Avant, la page de la fiche n'était pas
// rafraîchie (le slug n'était pas lu) ; la copie le connaît, et la corbeille
// rafraîchit l'atlas ET la fiche, à la suppression comme à la restauration.
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const id = new URL(request.url).searchParams.get('id');
  if (!isValidUUID(id)) {
    return NextResponse.json({ error: 'Identifiant de fiche manquant ou invalide.' }, { status: 400 });
  }

  const resultat = await mettreALaCorbeille(auth.serviceClient, 'strategic_enterprises', id, auth.user.id);
  if (!resultat.ok) return NextResponse.json({ error: resultat.motif }, { status: resultat.statut });
  return NextResponse.json({ success: true, corbeille: true, idCorbeille: resultat.idCorbeille });
}
