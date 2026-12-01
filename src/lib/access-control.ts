import type { ContentType, UserRole } from '@/types';

// ─── Règles d'accès aux articles ─────────────────────────────────────────────
//
// Avec ou sans compte, on lit tous les articles gratuits. Le Premium est réservé
// aux abonnés : le quota mensuel d'articles Premium du compte gratuit a été retiré
// le 01/12/2026 (décision de Raouf). Le serveur (/api/articles/[slug]/content)
// applique la même règle.

export type AccessResult =
  | { allowed: true }
  | { allowed: false; reason: 'login_required' | 'paywall_reader' };

export function checkArticleAccess(contentType: ContentType, userRole: UserRole | null): AccessResult {
  // Sans compte : le gratuit est ouvert, le Premium demande un abonnement.
  if (!userRole) {
    if (contentType === 'free') return { allowed: true };
    return { allowed: false, reason: 'login_required' };
  }

  // Admin always has access
  if (userRole === 'admin') return { allowed: true };

  // Free content: accessible to all logged-in users
  if (contentType === 'free') return { allowed: true };

  // Premium content
  if (contentType === 'premium') {
    if (userRole === 'premium') return { allowed: true };
    // Compte gratuit : le Premium demande un abonnement.
    return { allowed: false, reason: 'paywall_reader' };
  }

  return { allowed: true };
}

export function getContentTypeFromArticle(article: { isPremium?: boolean; contentType?: ContentType }): ContentType {
  if (article.contentType) return article.contentType;
  return article.isPremium ? 'premium' : 'free';
}

export function canAccessTool(userRole: UserRole | null, isPremiumTool: boolean): boolean {
  if (!isPremiumTool) return true;
  if (!userRole) return false;
  return userRole === 'premium' || userRole === 'admin';
}
