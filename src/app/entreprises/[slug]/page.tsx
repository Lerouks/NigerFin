import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createServiceClient } from '@/lib/supabase';
import { SITE_URL } from '@/lib/config';
import { descriptionDeFiche, titreDeFiche } from '@/lib/fiche-entreprise-meta';
import { ogDeBase, texteMeta, titreOnglet } from '@/lib/metadonnees';
import { searchArticles } from '@/lib/articles';
import { safeJsonLd } from '@/lib/seo';
import { getStrategicEnterprises } from '@/lib/strategic-enterprises';
import { villeDuSiege } from '@/data/niger-chiffres';
import {
  LIGNE_ENTREPRISE,
  PHOTO_ENTREPRISE,
  logoEntreprise,
  logoSurNoir,
  pointsSansRepetition,
  secteurCourt,
  siteOfficiel,
} from '@/data/entreprises-niger';
import { EnterpriseContent, type FicheEntreprise, type PhotoDeLaFiche } from './EnterpriseContent';

// Une heure, comme les autres pages publiques : l'admin rafraîchit déjà la
// fiche à chaque enregistrement (revaliderEntreprises), et rien n'y change
// seul (23/12/2026). Avant : recalculée toutes les 5 minutes.
export const revalidate = 3600;

interface EnterprisePageProps {
  params: Promise<{ slug: string }>;
}

/**
 * La fiche visible de cette adresse, ou null si elle n'existe pas. Une lecture
 * en échec lève son erreur au lieu de rendre null : sinon une panne passagère
 * de la base donnait une 404, gardée en cache comme une vraie absence
 * (23/12/2026). Mise en commun entre generateMetadata et la page (cache).
 */
const getEnterprise = cache(async (slug: string) => {
  const service = createServiceClient();
  if (!service) return null;

  const { data, error } = await service
    .from('strategic_enterprises')
    .select('*')
    .eq('slug', slug)
    .eq('is_visible', true)
    .maybeSingle();

  if (error) {
    throw new Error(`strategic_enterprises : lecture de « ${slug} » impossible (${error.message})`, { cause: error });
  }
  return data;
});

async function getAllEnterpriseSlugs(): Promise<string[]> {
  const service = createServiceClient();
  if (!service) return [];

  const { data } = await service
    .from('strategic_enterprises')
    .select('slug')
    .eq('is_visible', true);

  return (data || []).map((row: { slug: string }) => row.slug).filter(Boolean);
}

/** La photo de la fiche : celle choisie dans le code, sinon celle envoyée depuis l'admin. */
function photoDeLaFiche(slug: string, imageAdmin: string | null | undefined): PhotoDeLaFiche | null {
  const choisie = PHOTO_ENTREPRISE[slug];
  if (choisie) return choisie;
  return imageAdmin ? { src: imageAdmin, largeur: null, hauteur: null } : null;
}

export async function generateStaticParams() {
  try {
    const slugs = await getAllEnterpriseSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: EnterprisePageProps): Promise<Metadata> {
  const { slug } = await params;
  const enterprise = await getEnterprise(slug);
  // Fiche absente : la page rend la 404, qui porte ses propres métadonnées.
  if (!enterprise) return {};

  const titre = titreDeFiche(enterprise.name, enterprise.sector);
  const description = descriptionDeFiche(enterprise);
  const chemin = `/entreprises/${slug}`;

  return {
    title: titreOnglet(titre),
    description,
    keywords: [enterprise.name, enterprise.sector, 'Niger', 'entreprise', enterprise.full_name || ''].filter(Boolean),
    alternates: { canonical: chemin },
    // Une page d'entreprise, pas de personne : type « website » (« profile »
    // est prévu pour une personne). Pas d'image ici : celle de
    // opengraph-image.tsx, à côté, que Next ignore dès que la page en déclare
    // une. X reprend titre, description et image de l'Open Graph.
    openGraph: {
      ...ogDeBase(chemin, false),
      title: texteMeta(titre),
      description,
    },
  };
}

export default async function EnterprisePage({ params }: EnterprisePageProps) {
  const { slug } = await params;
  const enterprise = await getEnterprise(slug);

  if (!enterprise) {
    notFound();
  }

  // Articles qui citent l'entreprise, et les autres entreprises visibles.
  const [relatedArticles, toutes] = await Promise.all([
    searchArticles(enterprise.name, 6),
    getStrategicEnterprises(),
  ]);

  const ligne = LIGNE_ENTREPRISE[slug] ?? null;
  const fiche: FicheEntreprise = {
    nom: enterprise.name,
    nomComplet: enterprise.full_name && enterprise.full_name !== enterprise.name ? enterprise.full_name : null,
    ligne,
    logo: logoSurNoir(slug, enterprise.logo_url),
    ville: villeDuSiege(enterprise.headquarters),
    annee: enterprise.founded_year ?? null,
    secteur: secteurCourt(enterprise.sector),
    site: siteOfficiel(enterprise.website),
    presentation: enterprise.detailed_description || enterprise.description || '',
    points: pointsSansRepetition(enterprise.key_facts as { label: string; value: string }[] | null, ligne),
    photo: photoDeLaFiche(slug, enterprise.image_url),
  };

  const autres = toutes
    .filter((e) => e.slug && e.name && e.slug !== slug)
    .map((e) => ({
      nom: e.name,
      slug: e.slug!,
      ligne: LIGNE_ENTREPRISE[e.slug!] ?? null,
      ville: villeDuSiege(e.headquarters),
      annee: e.founded_year ?? null,
      logo: logoEntreprise(e.slug!, e.logo_url),
    }));

  const photoAbsolue = fiche.photo
    ? fiche.photo.src.startsWith('http')
      ? fiche.photo.src
      : `${SITE_URL}${fiche.photo.src}`
    : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: enterprise.full_name || enterprise.name,
    alternateName: enterprise.name,
    description: texteMeta(enterprise.description),
    ...(enterprise.headquarters && { address: { '@type': 'PostalAddress', addressLocality: enterprise.headquarters } }),
    ...(enterprise.founded_year && { foundingDate: String(enterprise.founded_year) }),
    ...(fiche.site && { url: fiche.site.url }),
    ...(enterprise.logo_url && { logo: enterprise.logo_url }),
    ...(photoAbsolue && { image: photoAbsolue }),
  };

  // Fil d'Ariane : les fiches vivent dans la rubrique Niger depuis que l'Atlas
  // /entreprises y a été fondu (24/11/2026).
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Niger', item: `${SITE_URL}/niger` },
      { '@type': 'ListItem', position: 3, name: enterprise.name, item: `${SITE_URL}/entreprises/${slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <EnterpriseContent fiche={fiche} autres={autres} articles={relatedArticles} />
    </>
  );
}
