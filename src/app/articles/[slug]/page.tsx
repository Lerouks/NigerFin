import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAllArticles, getArticleBySlug, getRelatedArticles, getAllArticleSlugs } from '@/lib/articles';
import { apercuDeLArticle, ARTICLES_DU_TELEPHONE } from '@/lib/newsletter/apercu-telephone';
import type { Article } from '@/types';
import { IMAGE_DE_PARTAGE, NOM_DU_SITE, SITE_URL } from '@/lib/config';
import { descriptionSeo, ogDeBase, texteMeta, titreOnglet } from '@/lib/metadonnees';
import { ArticleContent } from './ArticleContent';
import { sanitizeHtml } from '@/lib/sanitize-html';
import { safeJsonLd } from '@/lib/seo';
import { ArticleHeader } from './ArticleHeader';
import { EncadreCoursDuJour } from '@/components/EncadreCoursDuJour';
import { rubriqueDuMenu } from '@/lib/navigation';
import { SECTION_META } from '@/lib/sections';

export const revalidate = 3600;

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

/** Vrai quand l'article est signé par la rédaction (« NFI REPORT », vide…). */
function auteurEstLaRedaction(nom: string | null | undefined): boolean {
  const n = (nom ?? '').trim().toLowerCase();
  return n === '' || n === NOM_DU_SITE.toLowerCase();
}

/**
 * Image de partage d'un article sans photo : celle du site, dessinée avec la
 * marque en capitales (src/app/opengraph-image.tsx). L'ancienne
 * /og-default.jpg écrivait « NFI Report » avec un halo (23/12/2026).
 */
const IMAGE_SANS_PHOTO = `${SITE_URL}${IMAGE_DE_PARTAGE.url}`;

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);
  // Article absent : la page rend la 404, qui porte ses propres métadonnées.
  if (!result) return {};

  const { article } = result;
  const chemin = `/articles/${article.slug.current}`;
  const titre = texteMeta(article.title);
  const resume = descriptionSeo(article.excerpt);
  // La photo de l'article, sans dimensions : elles varient d'une photo à
  // l'autre (aucune ne faisait les 1200 × 630 annoncés), et le réseau mesure
  // l'image qu'il charge. Sans photo, l'image du site, dont la taille est sûre.
  const image = article.mainImage?.url ? { url: article.mainImage.url, alt: titre } : IMAGE_DE_PARTAGE;

  return {
    // Titre entier, jamais coupé par « … » au milieu d'une phrase : Google
    // raccourcit lui-même un titre trop long. La marque suit s'il y a la place.
    title: titreOnglet(article.seo?.metaTitle || article.title),
    description: descriptionSeo(article.seo?.metaDescription || article.excerpt),
    alternates: { canonical: chemin },
    openGraph: {
      ...ogDeBase(chemin, false),
      type: 'article',
      title: titre,
      description: resume,
      publishedTime: article.publishedAt,
      authors: [article.author.name],
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: titre,
      description: resume,
      images: [image.url],
    },
  };
}

export async function generateStaticParams() {
  try {
    const slugs = await getAllArticleSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const result = await getArticleBySlug(slug);

  if (!result) {
    notFound();
  }

  const { article, htmlBody } = result;

  // Security: never include premium body in static payload
  const isPremium = article.contentType === 'premium' || article.isPremium;
  // Le texte gratuit est nettoyé ICI, côté serveur, pour être dans la page dès
  // son arrivée (01/12/2026) : avant, il n'apparaissait qu'après le chargement
  // du code, en retard pour le lecteur, absent pour Google, et la page trop
  // courte au retour arrière remontait en haut. Le nettoyage du navigateur
  // (DOMPurify) rend une chaîne vide côté serveur : il ne sert plus qu'au
  // texte Premium, chargé après la vérification de l'abonnement.
  const safeHtmlBody = isPremium ? '' : sanitizeHtml(htmlBody);

  // Les derniers articles publiés vont sur l'écran du téléphone de la fenêtre
  // newsletter (07/12/2026). Si leur lecture échoue, l'article lu les remplace.
  const [related, derniers] = await Promise.all([
    getRelatedArticles(article.slug.current, article.category, article.tags || []),
    getAllArticles(1, ARTICLES_DU_TELEPHONE)
      .then((r) => r.articles)
      .catch((): Article[] => []),
  ]);
  const apercuTelephone = (derniers.length > 0 ? derniers : [article]).map(apercuDeLArticle);

  const siteUrl = SITE_URL;
  const articleUrl = `${siteUrl}/articles/${article.slug.current}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: texteMeta(article.title),
    description: texteMeta(article.excerpt),
    image: article.mainImage?.url || IMAGE_SANS_PHOTO,
    datePublished: article.publishedAt,
    // SEO H-2 : Google re-crawl seulement quand dateModified change. Sans
    // updated_at, les corrections post-publication ne sont jamais reprises.
    dateModified: article.updatedAt || article.publishedAt,
    // Un article signé par la rédaction a pour auteur le média lui-même : Google
    // demande une Organization, jamais une Person qui porterait le nom du média.
    author: auteurEstLaRedaction(article.author.name)
      ? { '@type': 'Organization', name: NOM_DU_SITE, url: siteUrl }
      : { '@type': 'Person', name: article.author.name },
    publisher: {
      '@type': 'Organization',
      name: NOM_DU_SITE,
      url: siteUrl,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    isAccessibleForFree: !isPremium,
    ...(isPremium && {
      hasPart: {
        '@type': 'WebPageElement',
        isAccessibleForFree: false,
        // Le corps réservé, tel que ProtectedArticleBody le rend pour un membre :
        // aucun élément de la page ne portait la classe « .prose ».
        cssSelector: '.article-content--protected',
      },
    }),
  };

  // SEO M-2 : BreadcrumbList JSON-LD pour rich results SERP.
  // La rubrique du menu qui range l'article (Entreprises → Niger, Marchés →
  // Finance), avec son libellé accentué et son adresse réelle.
  const rubrique = SECTION_META[rubriqueDuMenu(article.category)];
  const categoryLabel = rubrique?.label ?? article.category;
  const categoryPath = rubrique?.path ?? `/${article.category}`;
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: categoryLabel, item: `${siteUrl}${categoryPath}` },
      { '@type': 'ListItem', position: 3, name: texteMeta(article.title), item: articleUrl },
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
      <ArticleContent
        article={article}
        htmlBody={safeHtmlBody}
        relatedArticles={related}
        header={<ArticleHeader article={article} />}
        encadreCours={<EncadreCoursDuJour />}
        apercuTelephone={apercuTelephone}
      />
    </>
  );
}
