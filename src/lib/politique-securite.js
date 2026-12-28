// @ts-check
/**
 * Politique de sécurité du contenu (CSP) de nfireport.com, en un seul endroit
 * pour next.config.js (pages publiques) et src/proxy.ts (pages sensibles).
 * Fichier en CommonJS : next.config.js le lit avec require().
 *
 * Deux politiques depuis l'étape 9 (cache des pages, 12/12/2026) :
 *
 * - Pages sensibles (admin, compte, paiement, connexion, inscription,
 *   retours de connexion, désabonnement) : un nonce neuf à chaque visite, avec
 *   'strict-dynamic'. Ces pages sont calculées à chaque visite (le nonce n'a de
 *   sens que là) et ne sont jamais mises en cache.
 *
 * - Toutes les autres pages : une liste fixe des sources autorisées, sans
 *   nonce. Une page gardée en cache est la même pour tous les lecteurs : elle ne
 *   peut pas porter un nonce par visite. C'est la politique « sans nonce » de la
 *   documentation de Next.js (guide Content Security Policy). Ces pages
 *   n'insèrent que nos propres textes, nettoyés, et les commentaires des
 *   lecteurs y sont rendus comme du texte simple.
 *
 * Une page qui reçoit la politique à nonce DOIT être calculée à chaque visite :
 * une page en cache n'a pas le nonce sur ses scripts et ne fonctionnerait plus.
 * Le test `politique-securite.test.ts` le vérifie pour chaque section.
 */

/** Sections calculées à chaque visite, avec la politique à nonce. */
const SECTIONS_A_NONCE = [
  '/admin',
  '/compte',
  '/paiement',
  '/connexion',
  '/inscription',
  '/auth',
  '/newsletter/desabonnement',
];

/**
 * `chemin` appartient à une section à nonce (la section ou l'une de ses
 * sous-pages ; « /compte » ne couvre pas « /comptes »).
 * @param {string} chemin
 * @returns {boolean}
 */
function estSectionANonce(chemin) {
  return SECTIONS_A_NONCE.some((section) => chemin === section || chemin.startsWith(`${section}/`));
}

/**
 * @param {string} scriptSrc
 * @param {boolean} dev
 * @returns {string}
 */
function assembler(scriptSrc, dev) {
  const directives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    // LOW-SEC-4 : seulement le stockage Supabase du site, pas tout *.supabase.co.
    // Paris depuis le 28/12/2026 ; l'ancien projet, le temps que les caches se vident.
    "img-src 'self' data: blob: https://images.unsplash.com https://eitojrcbgyjmonbigeli.supabase.co https://golrvonbqivqzywprjoo.supabase.co",
    "font-src 'self'",
    // Sec M-2 : iPay (domaine réel i-pay.money) fait un fetch POST vers
    // https://i-pay.money/api/sdk/payment_pages (connect-src) et affiche sa page
    // de paiement dans une fenêtre intégrée (frame-src).
    `connect-src 'self' data: https://*.supabase.co https://*.sentry.io https://*.posthog.com https://i-pay.money https://*.ipaymoney.com https://*.ifutur.com${dev ? ' ws://localhost:* http://localhost:*' : ''}`,
    // Turnstile, le contrôle anti-robots de Cloudflare, affiche sa vérification
    // dans une fenêtre intégrée challenges.cloudflare.com.
    'frame-src https://i-pay.money https://*.ipaymoney.com https://*.ifutur.com https://challenges.cloudflare.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!dev) directives.push('upgrade-insecure-requests');
  return directives.join('; ');
}

/**
 * Politique des pages sensibles. 'strict-dynamic' laisse les scripts chargés
 * par un script porteur du nonce en charger d'autres (React, Sentry, PostHog,
 * Turnstile, iPay). En développement, 'unsafe-eval' pour le rechargement à chaud.
 * @param {string} nonce
 * @param {boolean} dev
 * @returns {string}
 */
function cspAvecNonce(nonce, dev) {
  return assembler(
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    dev,
  );
}

/**
 * Politique des pages publiques, servies depuis le cache. Sans nonce ni
 * 'strict-dynamic', chaque source extérieure de script est nommée :
 * Turnstile (challenges.cloudflare.com) et les modules que PostHog charge
 * après l'accord aux cookies (eu-assets.i.posthog.com). Sentry et React sont
 * servis par le site lui-même.
 * @param {boolean} dev
 * @returns {string}
 */
function cspStatique(dev) {
  return assembler(
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://challenges.cloudflare.com https://*.posthog.com${dev ? " 'unsafe-eval'" : ''}`,
    dev,
  );
}

/**
 * Motif de next.config.js (headers) : toutes les adresses SAUF les sections à
 * nonce, qui reçoivent leur politique du proxy. Syntaxe de path-to-regexp,
 * vérifiée par le test avec le moteur de Next.js lui-même.
 */
const MOTIF_HORS_SECTIONS_A_NONCE = `/((?!(?:${SECTIONS_A_NONCE.map((section) => section.slice(1)).join('|')})(?:/|$)).*)`;

module.exports = {
  SECTIONS_A_NONCE,
  estSectionANonce,
  cspAvecNonce,
  cspStatique,
  MOTIF_HORS_SECTIONS_A_NONCE,
};
