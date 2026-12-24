import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { mettreALaCorbeille } from '@/lib/corbeille';
import { revaliderArticles } from '@/lib/revalidation-contenus';
import { parseJsonBody, isValidUUID } from '@/lib/validation';
import { sanitizeHtml } from '@/lib/sanitize-html';
import { NOM_DU_SITE } from '@/lib/config';

// Sec H-3 / M-8 : allowlist explicite des colonnes editables + sanitize HTML
// du body cote serveur (defense en profondeur, meme si TipTap genere du HTML
// propre cote editeur).
const ArticleStatus = z.enum(['draft', 'published', 'archived']);
const ContentType = z.enum(['free', 'premium']);

const CreateArticleBody = z.object({
  title: z.string().min(1).max(300),
  subtitle: z.string().max(500).nullable().optional(),
  slug: z.string().max(200).optional(),
  excerpt: z.string().max(1000).nullable().optional(),
  category: z.string().max(60).optional(),
  sections: z.array(z.string().max(60)).max(10).optional(),
  content_type: ContentType.optional(),
  author_name: z.string().max(120).optional(),
  author_avatar: z.string().max(500).nullable().optional(),
  main_image_url: z.string().max(2000).nullable().optional(),
  main_image_alt: z.string().max(500).nullable().optional(),
  main_image_caption: z.string().max(500).nullable().optional(),
  main_image_source: z.string().max(500).nullable().optional(),
  body: z.string().max(500000).optional(),
  read_time: z.number().int().nullable().optional(),
  tags: z.array(z.string().max(60)).max(30).optional(),
  seo_title: z.string().max(300).nullable().optional(),
  seo_description: z.string().max(500).nullable().optional(),
  status: ArticleStatus.optional(),
  published_at: z.string().max(40).nullable().optional(),
});

const UpdateArticleBody = CreateArticleBody.partial().extend({
  id: z.string().refine((v) => isValidUUID(v), { message: 'Identifiant d’article invalide.' }),
});

/** Une adresse déjà prise par un autre article (contrainte articles_slug_key). */
const ADRESSE_PRISE = 'Un autre article utilise déjà cette adresse. Choisissez-en une autre.';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function estDoublon(erreur: { code?: string } | null): boolean {
  return erreur?.code === '23505';
}

// Chaque garde renvoie la réponse de requireAdmin telle quelle : 401 sans
// session, 403 sans le rôle, 403 « Double vérification requise. » sans la
// seconde étape, 503 si le service manque. Avant le 23/12/2026, la route les
// ramenait toutes à un 401 « Unauthorized », que l'écran traduisait en
// « Votre session a expiré », même quand seule la double vérification manquait.

// GET: list all articles (including drafts) for admin
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  // If id is provided, return full article
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (id) {
    // Un lien direct (Cockpit, palette de commandes) peut viser un article
    // supprimé depuis : avant le 23/12/2026, .single() en faisait une erreur
    // 500, et l'écran parlait d'une panne au lieu de dire qu'il n'existe plus.
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant d’article manquant ou invalide.' }, { status: 400 });
    }
    const { data, error } = await auth.serviceClient
      .from('articles')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) return serverError(error, 'admin-articles');
    if (!data) return NextResponse.json({ error: 'Cet article n’existe plus.' }, { status: 404 });
    return NextResponse.json(data);
  }

  // Otherwise return all articles with full data for editing
  const { data, error } = await auth.serviceClient
    .from('articles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return serverError(error, 'admin-articles');
  return NextResponse.json(data);
}

// POST: create article
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const parsed = await parseJsonBody(req, CreateArticleBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data;
  const slug = slugify(body.slug ?? '') || slugify(body.title);
  if (!slug) {
    return NextResponse.json({ error: 'Indiquez l’adresse de l’article.' }, { status: 400 });
  }

  const contentType = body.content_type ?? 'free';
  const sections = body.sections && body.sections.length > 0
    ? body.sections
    : [body.category || 'economie'];
  const safeBody = body.body ? sanitizeHtml(body.body) : '';

  const { data, error } = await auth.serviceClient.from('articles').insert({
    title: body.title,
    subtitle: body.subtitle ?? null,
    slug,
    excerpt: body.excerpt ?? null,
    category: sections[0],
    sections,
    content_type: contentType,
    author_name: body.author_name || NOM_DU_SITE,
    author_avatar: body.author_avatar ?? null,
    main_image_url: body.main_image_url ?? null,
    main_image_alt: body.main_image_alt ?? null,
    main_image_caption: body.main_image_caption ?? null,
    main_image_source: body.main_image_source ?? null,
    body: safeBody,
    read_time: body.read_time ?? null,
    tags: body.tags || [],
    seo_title: body.seo_title ?? null,
    seo_description: body.seo_description ?? null,
    status: body.status || 'draft',
    published_at: body.status === 'published'
      ? (body.published_at || new Date().toISOString())
      : body.published_at ?? null,
  }).select().single();

  if (estDoublon(error)) return NextResponse.json({ error: ADRESSE_PRISE }, { status: 409 });
  if (error) return serverError(error, 'admin-articles');

  // Revalidate caches so the article appears immediately on the site
  if (data?.status === 'published') {
    revaliderArticles(data?.slug);
  }

  return NextResponse.json(data);
}

// PUT: update article
export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const parsed = await parseJsonBody(req, UpdateArticleBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data;

  // L'état d'avant : son adresse, pour rafraîchir aussi l'ancienne page quand
  // l'adresse change (elle doit cesser d'être servie par le cache).
  const { data: avant, error: erreurLecture } = await auth.serviceClient
    .from('articles')
    .select('slug, status')
    .eq('id', body.id)
    .maybeSingle();
  if (erreurLecture) return serverError(erreurLecture, 'admin-articles');
  if (!avant) return NextResponse.json({ error: 'Article introuvable.' }, { status: 404 });
  const ancienneAdresse = typeof avant.slug === 'string' ? avant.slug : null;

  const updateData: Record<string, unknown> = {};
  const fields = [
    'title', 'subtitle', 'excerpt', 'sections',
    'author_name', 'author_avatar',
    'main_image_url', 'main_image_alt', 'main_image_caption', 'main_image_source', 'read_time', 'tags',
    'seo_title', 'seo_description', 'status', 'published_at',
  ] as const;

  for (const field of fields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  // L'adresse n'est réécrite que si elle change : une adresse déjà en base
  // reste telle quelle, même écrite autrement que slugify ne l'écrirait.
  if (body.slug !== undefined && body.slug !== ancienneAdresse) {
    const nouvelleAdresse = slugify(body.slug);
    if (!nouvelleAdresse) {
      return NextResponse.json({ error: 'Indiquez l’adresse de l’article.' }, { status: 400 });
    }
    if (nouvelleAdresse !== ancienneAdresse) updateData.slug = nouvelleAdresse;
  }

  // Sanitize HTML body server-side (TipTap output is already sanitized client-side
  // but defense in depth covers compromised admin or DB injection bypass).
  if (body.body !== undefined) {
    updateData.body = sanitizeHtml(body.body);
  }

  // Keep category in sync with first section
  if (Array.isArray(body.sections) && body.sections.length > 0) {
    updateData.category = body.sections[0];
  } else if (body.category !== undefined) {
    updateData.category = body.category;
  }

  if (body.content_type !== undefined) {
    updateData.content_type = body.content_type;
  }

  // Auto-set published_at when publishing for the first time
  if (body.status === 'published' && !body.published_at) {
    updateData.published_at = new Date().toISOString();
  }

  const { data, error } = await auth.serviceClient
    .from('articles')
    .update(updateData)
    .eq('id', body.id)
    .select()
    .single();

  if (estDoublon(error)) return NextResponse.json({ error: ADRESSE_PRISE }, { status: 409 });
  if (error) return serverError(error, 'admin-articles');

  // Après chaque enregistrement réussi, publié ou non : un article repassé en
  // brouillon ou archivé doit quitter l'accueil, les rubriques et sa page tout
  // de suite, au lieu d'y rester servi par le cache jusqu'à une heure.
  revaliderArticles(data?.slug);
  if (ancienneAdresse && ancienneAdresse !== data?.slug) {
    revalidatePath(`/articles/${ancienneAdresse}`);
  }

  return NextResponse.json(data);
}

// DELETE: l'article part à la corbeille, en une transaction (corbeille_mettre,
// migration 00032) : copié puis supprimé, ou rien du tout. Ses commentaires et
// ses j'aime ne partent pas avec lui : en production, ils n'ont pas de clé
// étrangère vers l'article, restent en modération sous « Article supprimé » et
// le retrouvent s'il revient. Quand il quitte la corbeille pour de bon (purge
// ou suppression définitive), ils sont supprimés avec lui. Les pages sont
// rafraîchies par la corbeille, avec la même liste qu'à la restauration.
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id || !isValidUUID(id)) {
    return NextResponse.json({ error: 'Identifiant d’article manquant ou invalide.' }, { status: 400 });
  }

  const resultat = await mettreALaCorbeille(auth.serviceClient, 'articles', id, auth.user.id);
  if (!resultat.ok) {
    return NextResponse.json({ error: resultat.motif }, { status: resultat.statut });
  }
  return NextResponse.json({ success: true, corbeille: true, idCorbeille: resultat.idCorbeille });
}
