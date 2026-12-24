import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { isValidUUID, normalizeUuid } from '@/lib/validation';
import { logAuditEvent } from '@/lib/audit';
import { estPageAuDela, numeroDePage } from '@/lib/pagination';
import { AUTEUR_SUPPRIME, supprimerCommentaire } from '@/lib/commentaires';

// GET: list all comments with article title, paginated
export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { user, serviceClient } = auth;
  const url = request.nextUrl;
  const articleId = url.searchParams.get('article_id');
  const countOnly = url.searchParams.get('count_only');
  // Une page négative donnait un décalage négatif, donc une erreur 500.
  const page = numeroDePage(url.searchParams.get('page'));
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50') || 50, 100);
  const offset = (page - 1) * limit;

  // Count only (for badge). Avec « depuis » : les commentaires des lecteurs
  // arrivés après cette date, ceux de l'administrateur mis à part (la cloche
  // du cockpit).
  if (countOnly) {
    let compte = serviceClient
      .from('comments')
      .select('*', { count: 'exact', head: true })
      .neq('user_id', AUTEUR_SUPPRIME);
    const depuis = url.searchParams.get('depuis');
    if (depuis && !Number.isNaN(Date.parse(depuis))) {
      compte = compte.gt('created_at', new Date(depuis).toISOString()).neq('user_id', user.id);
    }
    const { count } = await compte;

    return NextResponse.json({ total: count || 0 });
  }

  // Build query
  let query = serviceClient
    .from('comments')
    .select('id, article_id, user_id, user_name, content, parent_comment_id, created_at', { count: 'exact', head: false })
    .neq('user_id', AUTEUR_SUPPRIME)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  // article_id est du texte, comparé à la lettre près : en minuscules, comme
  // la base écrit l'identifiant d'un article (voir normalizeUuid).
  if (articleId && isValidUUID(articleId)) {
    query = query.eq('article_id', normalizeUuid(articleId));
  }

  const { data: comments, count, error } = await query;
  if (estPageAuDela(error)) {
    let compte = serviceClient.from('comments').select('*', { count: 'exact', head: true }).neq('user_id', AUTEUR_SUPPRIME);
    if (articleId && isValidUUID(articleId)) compte = compte.eq('article_id', normalizeUuid(articleId));
    const { count: total } = await compte;
    return NextResponse.json({ data: [], total: total || 0, page, limit, totalPages: Math.ceil((total || 0) / limit) });
  }
  if (error) return serverError(error, 'admin-comments');

  // Fetch article titles for the comments
  const articleIds = [...new Set((comments || []).map((c) => c.article_id).filter(Boolean).map(normalizeUuid))];
  let articleMap: Record<string, string> = {};

  if (articleIds.length > 0) {
    const { data: articles } = await serviceClient
      .from('articles')
      .select('id, title')
      .in('id', articleIds);

    if (articles) {
      articleMap = Object.fromEntries(articles.map((a) => [a.id, a.title]));
    }
  }

  const enriched = (comments || []).map((c) => ({
    ...c,
    article_title: articleMap[normalizeUuid(c.article_id)] || 'Article supprimé',
  }));

  return NextResponse.json({
    data: enriched,
    total: count || 0,
    page,
    limit,
    totalPages: Math.ceil((count || 0) / limit),
  });
}

// DELETE: admin delete a comment
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { user, serviceClient } = auth;
  const commentId = request.nextUrl.searchParams.get('id');

  if (!commentId || !isValidUUID(commentId)) {
    return NextResponse.json({ error: 'Identifiant de commentaire manquant ou invalide.' }, { status: 400 });
  }

  // Fetch comment before deleting for audit
  const { data: comment } = await serviceClient
    .from('comments')
    .select('id, user_name, content, article_id')
    .eq('id', commentId)
    .single();

  if (!comment) {
    return NextResponse.json({ error: 'Ce commentaire n’existe plus.' }, { status: 404 });
  }

  // Les réponses des autres lecteurs restent : voir lib/commentaires.
  const { error } = await supprimerCommentaire(serviceClient, commentId);

  if (error) return serverError(error, 'admin-comments');

  await logAuditEvent(user.id, 'delete_comment', 'comment', commentId, {
    userName: comment.user_name,
    content: comment.content.substring(0, 100),
    articleId: comment.article_id,
  });

  return NextResponse.json({ success: true });
}
