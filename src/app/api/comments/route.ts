import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { serverError } from '@/lib/api-error';
import { parsePagination, paginatedResponse } from '@/lib/pagination';
import { isValidUUID, normalizeUuid, safeParseJSON } from '@/lib/validation';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { sessionVerifiee } from '@/lib/admin-auth';
import { AUTEUR_SUPPRIME, nomPublic, supprimerCommentaire, versPublic, type LigneCommentaire } from '@/lib/commentaires';
import { SESSION_EXPIREE, SERVICE_INDISPONIBLE } from '@/lib/api/messages';

/**
 * Les refus de la publication et de la suppression, écrits pour le lecteur :
 * la section des commentaires les affiche tels quels. Avant le 23/12/2026, il
 * pouvait lire « Corps de requête JSON invalide », « Commentaire trop long
 * (max 5000 caractères) » ou « Non autorisé ». Le GET garde ses messages
 * techniques : ses refus ne sont jamais montrés.
 */
const COMMENTAIRE_ILLISIBLE = 'Le commentaire n’a pas pu être lu. Réessayez.';
const REPONSE_SANS_PARENT = 'Le commentaire auquel vous répondez est introuvable.';

/** La date d'un commentaire telle que la base la renvoie (2026-12-04T10:15:30.123456+00:00). */
const HORODATAGE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})?$/;

export async function GET(request: NextRequest) {
  const articleIdRecu = request.nextUrl.searchParams.get('article_id');
  if (!articleIdRecu || !isValidUUID(articleIdRecu)) {
    return NextResponse.json({ error: 'article_id invalide (UUID requis)' }, { status: 400 });
  }
  // Comme la base l'écrit : article_id est du texte, comparé à la lettre près.
  const articleId = normalizeUuid(articleIdRecu);

  const params = parsePagination(request.nextUrl.searchParams);

  // « apres » : la suite d'une discussion, à partir de la date du dernier
  // commentaire déjà chargé, lui compris (la page écarte les doublons). Par
  // numéro de page, une suppression entre deux chargements décalait tout et
  // faisait sauter un commentaire.
  const apres = request.nextUrl.searchParams.get('apres');
  if (apres !== null && !HORODATAGE.test(apres)) {
    return NextResponse.json({ error: 'apres invalide (date ISO requise)' }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(paginatedResponse([], 0, params));
  }

  const { count } = await supabase
    .from('comments')
    .select('*', { count: 'exact', head: true })
    .eq('article_id', articleId);

  let requete = supabase
    .from('comments')
    .select('id, article_id, user_id, user_name, content, parent_comment_id, created_at')
    .eq('article_id', articleId);
  if (apres) requete = requete.gte('created_at', apres);
  const debut = apres ? 0 : params.offset;
  // Une ligne de plus que la page : elle dit seulement s'il reste une suite.
  const { data, error } = await requete
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .range(debut, debut + params.limit);

  if (error) {
    return serverError(error, 'comments');
  }

  const recues = (data || []) as LigneCommentaire[];
  const suite = recues.length > params.limit;
  // « visibles » : le nombre affiché aux lecteurs, sans les commentaires vidés
  // qui ne restent que pour garder leurs réponses (voir lib/commentaires).
  const lignes = recues.slice(0, params.limit);
  let visibles = lignes.filter((c) => c.user_id !== AUTEUR_SUPPRIME).length;
  if ((count || 0) > lignes.length) {
    const { count: compte } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true })
      .eq('article_id', articleId)
      .neq('user_id', AUTEUR_SUPPRIME);
    visibles = compte ?? visibles;
  }

  return NextResponse.json({ ...paginatedResponse(lignes.map(versPublic), count || 0, params), visibles, suite });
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

    // Rate limit: 10 comments per minute per user
    const rl = await checkRateLimit(`comments:${user.id}`, RATE_LIMITS.comments.limit, RATE_LIMITS.comments.windowMs);
    if (rl.limited) {
      return NextResponse.json({ error: 'Trop de commentaires. Réessayez plus tard.' }, { status: 429 });
    }

    const body = await safeParseJSON(request);
    if (!body) {
      return NextResponse.json({ error: COMMENTAIRE_ILLISIBLE }, { status: 400 });
    }

    const { article_id, content, parent_comment_id } = body as {
      article_id?: string;
      content?: string;
      parent_comment_id?: string;
    };

    if (!article_id || !isValidUUID(article_id)) {
      return NextResponse.json({ error: 'Cet article est introuvable.' }, { status: 400 });
    }
    // Enregistré en minuscules, comme la base écrit l'identifiant de l'article :
    // la corbeille retrouve ainsi ce commentaire quand l'article part pour de bon.
    const articleId = normalizeUuid(article_id);

    if (!content?.trim()) {
      return NextResponse.json({ error: 'Écrivez votre commentaire avant de le publier.' }, { status: 400 });
    }

    if (content.trim().length > 5000) {
      return NextResponse.json({ error: 'Votre commentaire dépasse 5\u202f000 caractères.' }, { status: 400 });
    }

    if (parent_comment_id && !isValidUUID(parent_comment_id)) {
      return NextResponse.json({ error: REPONSE_SANS_PARENT }, { status: 400 });
    }

    // Le serveur écrit le commentaire avec le client de service, une fois tout
    // vérifié ici : depuis le 11/12/2026, la base ne laisse plus un lecteur
    // écrire lui-même dans les commentaires. Le nom vient du profil.
    const service = createServiceClient();
    if (!service) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    const { data: profil } = await service
      .from('user_profiles')
      .select('first_name, last_name, full_name, role, blocked')
      .eq('id', user.id)
      .maybeSingle();

    if (profil?.blocked) {
      return NextResponse.json(
        { error: 'Votre compte n’est plus autorisé à commenter. Écrivez-nous si c’est une erreur.' },
        { status: 403 },
      );
    }

    const { data: article } = await service
      .from('articles')
      .select('id')
      .eq('id', articleId)
      .eq('status', 'published')
      .maybeSingle();

    if (!article) {
      return NextResponse.json({ error: 'Cet article est introuvable.' }, { status: 404 });
    }

    // Validate parent comment exists and belongs to the same article
    if (parent_comment_id) {
      const { data: parentComment } = await supabase
        .from('comments')
        .select('id, article_id, user_id')
        .eq('id', parent_comment_id)
        .single();

      if (!parentComment) {
        return NextResponse.json({ error: REPONSE_SANS_PARENT }, { status: 404 });
      }
      if (parentComment.user_id === AUTEUR_SUPPRIME) {
        return NextResponse.json({ error: 'Ce commentaire a été supprimé.' }, { status: 400 });
      }
      if (normalizeUuid(parentComment.article_id) !== articleId) {
        return NextResponse.json({ error: REPONSE_SANS_PARENT }, { status: 400 });
      }
    }

    const { data, error } = await service
      .from('comments')
      .insert({
        article_id: articleId,
        user_id: user.id,
        user_name: nomPublic(profil),
        content: content.trim(),
        parent_comment_id: parent_comment_id || null,
      })
      .select()
      .single();

    if (error) {
      return serverError(error, 'comments');
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Le commentaire n’a pas pu être publié. Réessayez dans un instant.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });
    }

    const commentId = request.nextUrl.searchParams.get('id');
    if (!commentId || !isValidUUID(commentId)) {
      return NextResponse.json({ error: 'Ce commentaire est introuvable.' }, { status: 400 });
    }

    // Fetch the comment to verify ownership
    const { data: comment, error: fetchError } = await supabase
      .from('comments')
      .select('id, user_id')
      .eq('id', commentId)
      .single();

    if (fetchError || !comment || comment.user_id === AUTEUR_SUPPRIME) {
      return NextResponse.json({ error: 'Ce commentaire a déjà été supprimé.' }, { status: 404 });
    }

    // Le client de service, une fois le droit vérifié : avec le client du
    // lecteur, la base refusait sans le dire qu'un administrateur supprime le
    // commentaire d'un autre (seul l'auteur y a droit), et la réponse disait
    // pourtant « supprimé ».
    const service = createServiceClient();
    if (!service) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    // Allow deletion by author or admin
    const isAuthor = comment.user_id === user.id;
    if (!isAuthor) {
      const { data: profile } = await service
        .from('user_profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      if (profile?.role !== 'admin') {
        return NextResponse.json({ error: 'Vous ne pouvez supprimer que vos propres commentaires.' }, { status: 403 });
      }
      // Supprimer le commentaire d'un autre demande la double vérification.
      if (!(await sessionVerifiee(supabase))) {
        return NextResponse.json(
          { error: 'Double vérification requise : ouvrez le Cockpit, tapez votre code, puis réessayez.', code: 'verification_requise' },
          { status: 403 },
        );
      }
    }

    const { mode, parentEfface, error } = await supprimerCommentaire(service, commentId);
    if (error) {
      return serverError(error, 'comments');
    }

    return NextResponse.json({ success: true, mode, parent_efface: parentEfface });
  } catch {
    return NextResponse.json({ error: 'Le commentaire n’a pas pu être supprimé. Réessayez dans un instant.' }, { status: 500 });
  }
}
