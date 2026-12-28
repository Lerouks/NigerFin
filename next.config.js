// Sentry 10.75 : withSentryConfig se lit désormais depuis « @sentry/nextjs/config ».
// L'ancien chemin affiche un avertissement à chaque build et cessera de
// fonctionner en v11.
const { withSentryConfig } = require('@sentry/nextjs/config');
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});
const { cspStatique, MOTIF_HORS_SECTIONS_A_NONCE } = require('./src/lib/politique-securite.js');

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  // Masque l'entete `x-powered-by: Next.js` (information disclosure mineure).
  poweredByHeader: false,
  // exceljs (exports Excel) reste hors du paquet compilé : unzipper 0.12, qu'il
  // embarque, garde un require('@aws-sdk/client-s3') jamais appelé ici, que le
  // compilateur voulait résoudre et sur lequel la construction échouait (26/12/2026).
  serverExternalPackages: ['exceljs'],
  transpilePackages: [
    'react-markdown',
    'rehype-raw',
    'hast-util-raw',
    'hast-util-from-parse5',
    'hast-util-to-parse5',
    'vfile',
    'unist-util-visit',
    'dompurify',
  ],
  images: {
    formats: ['image/avif', 'image/webp'],
    dangerouslyAllowSVG: false,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Trim deviceSizes/imageSizes : reduit l'explosion combinatoire du cache
    // image Vercel. 4 breakpoints couvrent 95% du parc mobile/tablet/desktop/wide.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [16, 64, 128, 384],
    qualities: [75, 85, 90],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Les seules images externes que le site sert (11/12/2026) : celles de notre
    // stockage Supabase, et les deux photos de secours du code. Toute autre
    // adresse est refusée, pour que personne ne fasse retailler ses images à
    // nos frais. Depuis le 28/12/2026, la base et ses fichiers sont à Paris
    // (eitojrcbgyjmonbigeli) ; l'ancien projet de Californie reste permis le
    // temps que les caches se vident, puis sera retiré avec sa mise en pause.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'eitojrcbgyjmonbigeli.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'golrvonbqivqzywprjoo.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/photo-1658402834565-80bf66bda0f0',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/photo-1610375461246-83df859d849d',
      },
    ],
  },
  async redirects() {
    return [
      {
        // La carte des institutions, page à part puis dans Finance (26/11/2026),
        // vit dans Apprendre depuis le 03/12/2026 : l'ancienne page y renvoie.
        source: '/finance/institutions',
        destination: '/apprendre#institutions',
        permanent: true,
      },
      {
        // La page Marchés est supprimée le 02/12/2026 ; depuis le 04/12/2026, les
        // marchés ont leur rubrique, Bourse (choix du propriétaire : « Bourse », /bourse).
        source: '/marches',
        destination: '/bourse',
        permanent: true,
      },
      {
        source: '/niger/entreprises-strategiques',
        destination: '/niger#entreprises',
        permanent: true,
      },
      {
        // L'Atlas des entreprises est fondu dans la page Niger (choix du propriétaire,
        // 24/11/2026). Les fiches gardent leur adresse /entreprises/[slug].
        source: '/entreprises',
        destination: '/niger#entreprises',
        permanent: true,
      },
      {
        source: '/niger/presentation',
        destination: '/niger',
        permanent: true,
      },
      // Apprendre prend son adresse le 25/11/2026 : les thèmes deviennent des
      // cours, les parcours sont fondus dedans (décisions du propriétaire).
      {
        source: '/education/parcours/:slug*',
        destination: '/apprendre',
        permanent: true,
      },
      {
        source: '/education',
        destination: '/apprendre',
        permanent: true,
      },
      // Les thèmes regroupés le 26/11/2026 (table ANCIENS_COURS de
      // src/lib/apprendre/anciens-cours.ts, que ce fichier ne peut pas lire) :
      // un seul renvoi vers le thème qui les a repris, au lieu de deux de suite.
      { source: '/education/economie-niger', destination: '/apprendre/economie-monnaie', permanent: true },
      { source: '/education/devises-change', destination: '/apprendre/economie-monnaie', permanent: true },
      { source: '/education/bourse-investissement', destination: '/apprendre/bourse-crypto', permanent: true },
      { source: '/education/crypto-blockchain', destination: '/apprendre/bourse-crypto', permanent: true },
      { source: '/education/budget-banque', destination: '/apprendre/budget-assurance', permanent: true },
      { source: '/education/assurance-prevoyance', destination: '/apprendre/budget-assurance', permanent: true },
      { source: '/education/entrepreneuriat', destination: '/apprendre/entreprise-impots', permanent: true },
      { source: '/education/fiscalite-droit', destination: '/apprendre/entreprise-impots', permanent: true },
      { source: '/education/immobilier', destination: '/apprendre', permanent: true },
      {
        source: '/education/:cours',
        destination: '/apprendre/:cours',
        permanent: true,
      },
      // Simulateurs prend son adresse le 25/11/2026 (choix du propriétaire, avant
      // l'ouverture du site) : /outils devient /simulateurs, et chaque simulateur
      // une adresse courte. Les adresses changées d'abord, puis les autres.
      { source: '/outils', destination: '/simulateurs', permanent: true },
      { source: '/outil', destination: '/simulateurs', permanent: true },
      { source: '/outil/simulateur-salaire', destination: '/simulateurs/salaire', permanent: true },
      { source: '/outil/simulateur-emprunt', destination: '/simulateurs/emprunt', permanent: true },
      { source: '/outil/interet-compose', destination: '/simulateurs/interets-composes', permanent: true },
      { source: '/outil/interet-simple', destination: '/simulateurs/interets-simples', permanent: true },
      { source: '/outil/:slug', destination: '/simulateurs/:slug', permanent: true },
      // Premium devient NFI+ le 07/12/2026 (page V2 choisie par le propriétaire), avant
      // l'ouverture du site : la présentation à /plus, les tarifs à /plus/tarifs.
      { source: '/premium', destination: '/plus', permanent: true },
      { source: '/pricing', destination: '/plus/tarifs', permanent: true },
    ];
  },
  async headers() {
    // Politique de sécurité (src/lib/politique-securite.js) : la politique fixe
    // pour toutes les pages hors sections sensibles, qui peuvent ainsi être
    // gardées en cache ; les sections sensibles (admin, compte, paiement,
    // connexion…) reçoivent du proxy une politique à nonce, à chaque visite.
    const dev = process.env.NODE_ENV === 'development';
    return [
      {
        source: MOTIF_HORS_SECTIONS_A_NONCE,
        headers: [{ key: 'Content-Security-Policy', value: cspStatique(dev) }],
      },
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, follow',
          },
        ],
      },
      {
        // L'adresse technique de Vercel sert le même site : seul nfireport.com
        // doit entrer dans Google (le lien canonique de chaque page y mène déjà).
        source: '/:path*',
        has: [{ type: 'host', value: 'nfireport.vercel.app' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            // NB : ne PAS ajouter de directive `push`. `push` n'existe pas dans
            // la spec Permissions-Policy, les navigateurs la rejettent
            // ("Unrecognized feature: 'push'"). Le Web Push du Cockpit admin ne
            // depend pas de cet en-tete (il repose sur le service worker + la
            // permission de notification + HTTPS, same-origin par defaut).
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

module.exports = withSentryConfig(withBundleAnalyzer(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  webpack: {
    treeshake: { removeDebugLogging: true },
  },
});
