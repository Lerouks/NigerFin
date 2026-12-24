import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { isValidUUID, normalizeUuid, safeParseJSON } from '@/lib/validation';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { DEMANDE_ILLISIBLE, ERREUR_SERVEUR, SERVICE_INDISPONIBLE, SESSION_EXPIREE } from '@/lib/api/messages';

export async function GET(request: NextRequest) {
  const articleIdRecu = request.nextUrl.searchParams.get('article_id');
  if (!articleIdRecu || !isValidUUID(articleIdRecu)) {
    return NextResponse.json({ error: 'article_id invalide (UUID requis)' }, { status: 400 });
  }
  // Comme la base l'écrit : article_id est du texte, comparé à la lettre près.
  const articleId = normalizeUuid(articleIdRecu);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ count: 0, isLiked: false });
  }

  // Optimized: get count and user like status in parallel
  const { data: { user } } = await supabase.auth.getUser();

  const countPromise = supabase
    .from('article_likes')
    .select('*', { count: 'exact', head: true })
    .eq('article_id', articleId);

  const userLikePromise = user
    ? supabase
        .from('article_likes')
        .select('id')
        .eq('article_id', articleId)
        .eq('user_id', user.id)
        .maybeSingle()
    : Promise.resolve({ data: null });

  const [countResult, userLikeResult] = await Promise.all([countPromise, userLikePromise]);

  return NextResponse.json({
    count: countResult.count || 0,
    isLiked: !!userLikeResult.data,
  });
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });
    }

    // Rate limit: 30 likes per minute per user
    const rl = await checkRateLimit(`likes:${user.id}`, RATE_LIMITS.likes.limit, RATE_LIMITS.likes.windowMs);
    if (rl.limited) {
      // Relayé tel quel par le bouton « J'aime » : des mots de lecteur, pas « requêtes ».
      return NextResponse.json({ error: 'Trop de réactions d’un coup. Réessayez plus tard.' }, { status: 429 });
    }

    const body = await safeParseJSON(request);
    if (!body) {
      return NextResponse.json({ error: DEMANDE_ILLISIBLE }, { status: 400 });
    }

    const { article_id: articleIdRecu } = body as { article_id?: string };
    if (!articleIdRecu || !isValidUUID(articleIdRecu)) {
      return NextResponse.json({ error: 'article_id invalide (UUID requis)' }, { status: 400 });
    }
    // Cherché et enregistré en minuscules, comme la base écrit l'identifiant de
    // l'article : la corbeille retrouve ainsi ce j'aime quand l'article part pour de bon.
    const article_id = normalizeUuid(articleIdRecu);

    // Le serveur écrit avec le client de service, une fois tout vérifié ici :
    // depuis le 11/12/2026, la base ne laisse plus un lecteur écrire lui-même
    // dans les « j'aime ».
    const service = createServiceClient();
    if (!service) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    const { data: profil } = await service
      .from('user_profiles')
      .select('blocked')
      .eq('id', user.id)
      .maybeSingle();
    if (profil?.blocked) {
      return NextResponse.json({ error: 'Votre compte n’est plus autorisé à réagir aux articles.' }, { status: 403 });
    }

    // Check if already liked
    const { data: existing } = await service
      .from('article_likes')
      .select('id')
      .eq('article_id', article_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      // Unlike : on capture l'erreur Supabase pour Sentry sinon la suppression
      // peut echouer silencieusement (audit 2026-05-20)
      const { error: deleteError } = await service
        .from('article_likes')
        .delete()
        .eq('id', existing.id)
        .eq('user_id', user.id);
      if (deleteError) {
        Sentry.captureException(deleteError, {
          tags: { context: 'likes-api', op: 'unlike' },
          extra: { article_id, user_id: user.id },
        });
        return NextResponse.json({ error: 'Erreur suppression like' }, { status: 500 });
      }
      return NextResponse.json({ liked: false });
    } else {
      // Like, sur un article qui existe
      const { data: article } = await service
        .from('articles')
        .select('id')
        .eq('id', article_id)
        .eq('status', 'published')
        .maybeSingle();
      if (!article) {
        return NextResponse.json({ error: 'Cet article est introuvable.' }, { status: 404 });
      }

      const { error: insertError } = await service
        .from('article_likes')
        .insert({ article_id, user_id: user.id });
      if (insertError) {
        Sentry.captureException(insertError, {
          tags: { context: 'likes-api', op: 'like' },
          extra: { article_id, user_id: user.id },
        });
        return NextResponse.json({ error: 'Erreur création like' }, { status: 500 });
      }
      return NextResponse.json({ liked: true });
    }
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'likes-api' } });
    return NextResponse.json({ error: ERREUR_SERVEUR }, { status: 500 });
  }
}
