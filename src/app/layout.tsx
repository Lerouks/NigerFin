import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Playfair_Display } from 'next/font/google';
import { Providers } from './providers';
import { HabillageDuSite } from '@/components/coming-soon/HabillageDuSite';
import { IMAGE_DE_PARTAGE, NOM_DU_SITE, SITE_URL, TITRE_DU_SITE } from '@/lib/config';
import { getFlashBanner, getReglagesNfiPlus, getSiteFeatures } from '@/lib/site-data';
import './globals.css';
import { RESEAUX_SOCIAUX } from '@/lib/reseaux-sociaux';
import { PHRASE_NEWSLETTER } from '@/lib/newsletter/phrases';

// Inter en police variable (toutes les graisses de 100 à 900 dans un seul
// fichier de 48 Ko, sous-ensemble latin de @fontsource-variable/inter 5.2.5).
// Les quatre fichiers fixes d'avant (96 Ko) s'arrêtaient au gras 700 : les
// titres en extra-gras et en black du site s'affichaient en gras simple.
const inter = localFont({
  src: '../fonts/Inter-Variable.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-inter',
  display: 'swap',
});

// Serif de marque (charte NFI) : réservée au wordmark et au slogan/citation.
// Auto-hébergée par next/font au build (aucune requête externe au runtime, compatible CSP).
// 800 : NFI REPORT en grand sur la photo de la page d'attente (05/12/2026).
const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '700', '800'],
  style: ['normal'],
  variable: '--font-playfair',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

const baseMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITRE_DU_SITE,
    template: `%s | ${NOM_DU_SITE}`,
  },
  // La promesse de nos profils, mot pour mot (23/12/2026) : avant, une
  // deuxième phrase sans verbe (« Articles, analyses, simulateurs… »).
  description: PHRASE_NEWSLETTER,
  keywords: [
    'Niger',
    'économie',
    'finance',
    'BRVM',
    'UEMOA',
    'Afrique',
    'investissement',
    'uranium',
    'FCFA',
  ],
  // Icône d'onglet (02/12/2026, choix de la direction) : carré noir aux coins
  // arrondis et pyramide blanche épaissie, comme l'icône de TradingView et
  // comme l'icône iPhone et le logo de la connexion Google. Mesuré dans le
  // Safari du Mac : noir en mode clair ; en mode sombre, Safari entoure toute
  // icône foncée d'un fin contour blanc, TradingView compris. L'ancien rond
  // argent vers graphite (23/11) évitait ce contour mais paraissait gris.
  // Safari ignore les icônes par mode (attribut media, SVG). « ?v=4 » change
  // l'adresse pour que Safari remplace l'icône déjà en cache.
  icons: {
    icon: [
      { url: '/favicon.ico?v=4', sizes: '16x16 32x32 48x48' },
      { url: '/icone-32.png?v=4', sizes: '32x32', type: 'image/png' },
      { url: '/icone-192.png?v=4', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: NOM_DU_SITE,
    images: [IMAGE_DE_PARTAGE],
  },
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
  },
  // Safari sur iPhone transformait seul les numéros de téléphone en liens avant
  // l'arrivée de React, qui trouvait alors une page différente de la sienne et
  // la redessinait (Mentions légales, 07/12/2026). Les numéros utiles portent
  // leur propre lien d'appel (tel:).
  formatDetection: { telephone: false },
};

export async function generateMetadata(): Promise<Metadata> {
  const { prelaunchEnabled } = await getSiteFeatures();
  // En pré-lancement, tout le site passe en noindex : Googlebot est anonyme,
  // il voit donc la page « Prochainement ». Retour à l'indexation au lancement.
  // `follow` reste vrai dans les deux cas : « noindex, follow » laisse Google
  // parcourir les liens et apprendre l'architecture du site pendant l'attente,
  // sans rien publier dans ses résultats. Un `nofollow` ferait perdre ce temps.
  return {
    ...baseMetadata,
    robots: { index: !prelaunchEnabled, follow: true },
  };
}

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'NewsMediaOrganization',
  name: NOM_DU_SITE,
  alternateName: TITRE_DU_SITE,
  url: SITE_URL,
  logo: `${SITE_URL}/icon.png`,
  description:
    "Média d’information économique et financière dédié au Niger et à l’Afrique de l’Ouest.",
  inLanguage: 'fr-FR',
  areaServed: ['NE', 'Afrique de l’Ouest'],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: 'contact@nfireport.com',
    availableLanguage: ['French'],
  },
  sameAs: Object.values(RESEAUX_SOCIAUX),
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: NOM_DU_SITE,
  url: SITE_URL,
  inLanguage: 'fr-FR',
  publisher: {
    '@type': 'NewsMediaOrganization',
    name: NOM_DU_SITE,
  },
  // Plus de SearchAction (23/12/2026) : /articles ne lit pas « search », la
  // recherche annoncée à Google tombait sur la liste entière.
};

// Le layout racine ne lit ni les en-têtes ni les cookies de la visite : toutes
// les pages publiques peuvent ainsi être gardées en cache et servies telles
// quelles à chaque lecteur (étape 9, 12/12/2026). Il ne lit que des réglages
// communs à tous, eux-mêmes gardés en cache (site-data.ts).
//
// Mode pré-lancement. La porte est tenue par src/proxy.ts : toute page fermée
// y est réécrite vers la page d'attente pour un visiteur, navigations internes
// comprises. L'habillage (menu du site ou non) est choisi dans le navigateur
// par HabillageDuSite, d'après la page affichée et le rôle du lecteur.
//
// Les données structurées (JSON-LD) sont des blocs de données, jamais
// exécutés : la politique de sécurité ne les concerne pas, elles n'ont pas
// besoin de nonce.
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ prelaunchEnabled }, initialFlashBanner, reglagesNfiPlus] = await Promise.all([
    getSiteFeatures(),
    getFlashBanner(),
    getReglagesNfiPlus(),
  ]);

  return (
    <html lang="fr" dir="ltr" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <Providers>
          <HabillageDuSite preLancement={prelaunchEnabled} initialFlashBanner={initialFlashBanner} reglagesNfiPlus={reglagesNfiPlus}>
            {children}
          </HabillageDuSite>
        </Providers>
      </body>
    </html>
  );
}
