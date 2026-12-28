import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SITE_URL } from '@/lib/config';
import { metadonneesDePage } from '@/lib/metadonnees';
import { safeJsonLd } from '@/lib/seo';
import { ToolContent } from './ToolContent';
import { ToolSeoContent } from './ToolSeoContent';

export const revalidate = 86400;

const toolsMeta: Record<string, { title: string; description: string; premium: boolean }> = {
  'emprunt': {
    title: "Simulateur d'emprunt : mensualités et coût",
    description: 'Calculez vos mensualités, le coût total et les intérêts de votre emprunt selon les taux pratiqués au Niger et dans l\'UEMOA.',
    premium: false,
  },
  'interets-simples': {
    title: "Calculateur d'intérêts simples gratuit",
    description: 'Calculez les intérêts simples sur votre placement, votre épargne ou votre crédit court terme. Formule, exemples et conseils adaptés au contexte UEMOA.',
    premium: false,
  },
  'salaire': {
    title: 'Simulateur salaire Niger : net depuis brut',
    description: 'Estimez votre salaire net mensuel à partir du brut selon les barèmes CNSS et l\'impôt sur les traitements et salaires (ITS) en vigueur au Niger.',
    premium: true,
  },
  'indices-economiques': {
    title: 'Indices économiques Niger et UEMOA',
    description: 'Consultez les principaux indicateurs économiques du Niger et de la zone UEMOA : PIB, inflation, taux directeur BCEAO, dette, réserves de change.',
    premium: false,
  },
  'interets-composes': {
    title: "Calculateur d'intérêts composés en FCFA",
    description: 'Simulez la croissance de votre capital sur le long terme avec les intérêts composés. Visualisez l\'effet boule de neige de votre épargne.',
    premium: true,
  },
  'budget-familial': {
    title: 'Simulateur de budget familial Niger',
    description: "Analysez votre budget familial poste par poste, face à des fourchettes de repère adaptées au Niger. Obtenez des conseils personnalisés et exportez un récapitulatif PDF.",
    premium: true,
  },
};

interface ToolPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = toolsMeta[slug];
  if (!tool) return { title: 'Simulateur introuvable' };
  // L'aperçu de partage du simulateur, et non plus celui de l'accueil (28/12/2026,
  // accord du propriétaire pour les aperçus seulement) : son titre, sa phrase, son
  // adresse, et l'image dessinée par opengraph-image.tsx, à côté.
  return metadonneesDePage({
    titre: tool.title,
    description: tool.description,
    chemin: `/simulateurs/${slug}`,
    image: false,
  });
}

export async function generateStaticParams() {
  return Object.keys(toolsMeta).map((slug) => ({ slug }));
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { slug } = await params;
  const tool = toolsMeta[slug];
  if (!tool) notFound();

  // SEO M-3 : SoftwareApplication schema. Sert a Google pour les rich results
  // sur les outils financiers (mensualites, simulateurs).
  const softwareLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.title,
    description: tool.description,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    url: `${SITE_URL}/simulateurs/${slug}`,
    inLanguage: 'fr',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'XOF',
      availability: 'https://schema.org/InStock',
    },
    publisher: {
      '@type': 'Organization',
      name: 'NFI REPORT',
      url: SITE_URL,
    },
  };
  // SEO M-2 : BreadcrumbList pour SERP riche.
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Simulateurs', item: `${SITE_URL}/simulateurs` },
      { '@type': 'ListItem', position: 3, name: tool.title, item: `${SITE_URL}/simulateurs/${slug}` },
    ],
  };

  return (
    <>
      {/* Données structurées : blocs de données jamais exécutés, sans nonce,
          pour que la page reste gardée en cache (étape 9, accord du propriétaire du
          12/12/2026). safeJsonLd pour bloquer XSS via champs admin-edited
          (HIGH-1 audit security-reviewer 2026-05-27). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <ToolContent
        slug={slug}
        title={tool.title}
        description={tool.description}
        isPremium={tool.premium}
      />
      <ToolSeoContent slug={slug} />
    </>
  );
}
