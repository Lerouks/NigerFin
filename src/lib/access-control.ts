import type { ContentType, UserRole } from '@/types';

// ─── Règles d'accès aux articles ─────────────────────────────────────────────
//
// Avec ou sans compte, on lit tous les articles gratuits. Le Premium est réservé
// aux abonnés : le quota mensuel d'articles Premium du compte gratuit a été retiré
// le 01/12/2026 (décision du propriétaire). Le serveur (/api/articles/[slug]/content)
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

/**
 * Le rôle qui compte pour l'accès, jugé comme le fait le serveur : un rôle
 * premium dont l'accès est échu redevient lecteur tout de suite, sans attendre
 * la tâche de nuit (2 h UTC) qui retire le rôle. Avant le 23/12/2026, le
 * navigateur ouvrait l'article et le serveur le refusait : le lecteur lisait
 * « Impossible de charger le contenu » au lieu du mur NFI+.
 */
export function roleEffectif(
  role: UserRole | null,
  abonnement?: { subscription_status?: string | null; subscription_end?: string | null } | null,
  maintenant: Date = new Date(),
): UserRole | null {
  if (role !== 'premium') return role;
  const fin = abonnement?.subscription_end;
  const actif = abonnement?.subscription_status === 'active' && !!fin && new Date(fin) > maintenant;
  return actif ? 'premium' : 'reader';
}

/**
 * Le niveau de vérification que Supabase note dans le jeton de session :
 * « aal1 » après le mot de passe ou le lien, « aal2 » après le code à six
 * chiffres. Lu sans vérifier la signature : le navigateur s'en sert seulement
 * pour ne pas demander ce que le serveur refusera, le serveur juge seul.
 * Jeton illisible : null.
 */
export function niveauDuJeton(jeton: string | null | undefined): string | null {
  const charge = jeton?.split('.')[1];
  if (!charge) return null;
  try {
    const { aal } = JSON.parse(atob(charge.replace(/-/g, '+').replace(/_/g, '/'))) as { aal?: unknown };
    return typeof aal === 'string' ? aal : null;
  } catch {
    return null;
  }
}

/**
 * Le rôle qui ouvre le contenu réservé dans le navigateur, jugé comme le font
 * /api/articles/[slug]/content et /api/apprendre/lecons/[id] : un accès NFI+
 * échu ne compte plus (roleEffectif), et l'administration n'ouvre rien tant que
 * son jeton dit « aal1 », code à six chiffres pas encore tapé (sessionVerifiee).
 * Avant le 24/12/2026, le navigateur demandait quand même le contenu et le
 * serveur répondait par un refus 403. Jeton illisible : on laisse le serveur
 * trancher, un admin vérifié n'est jamais privé de son contenu.
 */
export function roleDuContenu(
  role: UserRole | null,
  abonnement?: { subscription_status?: string | null; subscription_end?: string | null } | null,
  jeton?: string | null,
  maintenant: Date = new Date(),
): UserRole | null {
  const r = roleEffectif(role, abonnement, maintenant);
  return r === 'admin' && niveauDuJeton(jeton) === 'aal1' ? 'reader' : r;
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
