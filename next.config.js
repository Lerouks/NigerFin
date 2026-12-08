// Sentry 10.75 : withSentryConfig se lit désormais depuis « @sentry/nextjs/config ».
// L'ancien chemin affiche un avertissement à chaque build et cessera de
// fonctionner en v11.
const { withSentryConfig } = require('@sentry/nextjs/config');
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  // Masque l'entete `x-powered-by: Next.js` (information disclosure mineure).
  poweredByHeader: false,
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
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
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
        // marchés ont leur rubrique, Bourse (choix de Raouf : « Bourse », /bourse).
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
        // L'Atlas des entreprises est fondu dans la page Niger (choix de Raouf,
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
      // cours, les parcours sont fondus dedans (décisions de Raouf).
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
      {
        source: '/education/:cours',
        destination: '/apprendre/:cours',
        permanent: true,
      },
      // Simulateurs prend son adresse le 25/11/2026 (choix de Raouf, avant
      // l'ouverture du site) : /outils devient /simulateurs, et chaque simulateur
      // une adresse courte. Les adresses changées d'abord, puis les autres.
      { source: '/outils', destination: '/simulateurs', permanent: true },
      { source: '/outil', destination: '/simulateurs', permanent: true },
      { source: '/outil/simulateur-salaire', destination: '/simulateurs/salaire', permanent: true },
      { source: '/outil/simulateur-emprunt', destination: '/simulateurs/emprunt', permanent: true },
      { source: '/outil/interet-compose', destination: '/simulateurs/interets-composes', permanent: true },
      { source: '/outil/interet-simple', destination: '/simulateurs/interets-simples', permanent: true },
      { source: '/outil/:slug', destination: '/simulateurs/:slug', permanent: true },
    ];
  },
  async headers() {
    // La CSP est maintenant generee dynamiquement avec un nonce par requete
    // dans src/proxy.ts (middleware). Voir la fonction buildCspHeader.
    // Cette configuration ne gere plus que les headers statiques sans nonce.
    return [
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
          // Content-Security-Policy gere dynamiquement avec un nonce par
          // requete dans src/proxy.ts (middleware) pour CSP nonce-based.
        ],
      },
    ];
  },
};

// Essai Cloudflare : côté serveur, Sentry prend sa version prévue pour les moteurs
// légers (export « workerd » du paquet). La version Node appelle createRequire au
// démarrage, ce que le moteur de Cloudflare refuse : toutes les pages tombaient en 500.
if (process.env.NFI_CLOUDFLARE === '1') {
  const sentryLeger = require('path').join(__dirname, 'node_modules/@sentry/nextjs/build/esm/edge/index.js');
  const webpackAvant = nextConfig.webpack;
  nextConfig.webpack = (config, options) => {
    const c = webpackAvant ? webpackAvant(config, options) : config;
    if (options.isServer && options.nextRuntime === 'nodejs') {
      c.resolve.alias = { ...c.resolve.alias, '@sentry/nextjs$': sentryLeger };
    }
    return c;
  };
}

module.exports = process.env.NFI_SANS_ENVELOPPE === '1' ? withBundleAnalyzer(nextConfig) : withSentryConfig(withBundleAnalyzer(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  webpack: {
    treeshake: { removeDebugLogging: true },
  },
});
