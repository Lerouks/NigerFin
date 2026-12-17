/**
 * Centralized site configuration.
 * All site-wide constants should live here to avoid scattered hardcoded values.
 */

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://nfireport.com';

/**
 * Nom du site, tout en majuscules comme la marque (décision de la direction,
 * 23/11/2026), et titre de l'onglet de l'accueil et de la page d'attente :
 * deux-points à la française, jamais de tiret.
 */
export const NOM_DU_SITE = 'NFI REPORT';
export const TITRE_DU_SITE = `${NOM_DU_SITE}\u00a0: actualités économiques et financières du Niger`;

/**
 * Image de partage par défaut (WhatsApp, Facebook, X), 1200 × 630, dessinée par
 * src/app/opengraph-image.tsx avec la marque en majuscules. L'ancienne
 * public/og-image.png écrivait « NFI Report ». Largeur et hauteur sont déclarées
 * pour que Facebook montre l'image dès le premier partage d'une adresse.
 */
export const IMAGE_DE_PARTAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: TITRE_DU_SITE,
  type: 'image/png',
};

/**
 * Truncate a title for the HTML <title> tag (SEO).
 * Cuts at the last word boundary before maxLen, preserves meaning.
 * Adds an ellipsis only if truncated.
 */
export function truncateSeoTitle(title: string, maxLen = 58): string {
  if (!title) return '';
  if (title.length <= maxLen) return title;
  const slice = title.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[.,;:!?-]+$/, '') + '…';
}

/**
 * Truncate a meta description (SEO).
 * Targets ~150 chars (Google SERP limit) at the last word boundary.
 */
export function truncateSeoDescription(text: string, maxLen = 150): string {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[.,;:!?-]+$/, '') + '…';
}
