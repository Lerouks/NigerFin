import type { Metadata } from 'next';
import { IMAGE_DE_PARTAGE, NOM_DU_SITE } from '@/lib/config';
import { enPhrases, ponctuationFr } from '@/lib/typographie-fr';

/**
 * Les métadonnées d'une page : titre de l'onglet, description pour Google et
 * aperçu de partage (WhatsApp, Facebook, X). Une seule façon de les écrire,
 * pour que toutes les pages suivent les mêmes règles (23/12/2026) :
 * - la typographie du texte des pages (apostrophe ’, insécable avant « : ») ;
 * - jamais un titre ni une description coupés au milieu d'une phrase par
 *   « … » : Google raccourcit lui-même un texte trop long ;
 * - un Open Graph complet sur chaque page (adresse, nom du site, langue,
 *   image), parce que celui d'une page remplace celui du layout au lieu de le
 *   compléter ;
 * - le titre de partage sans la marque, que og:site_name porte déjà.
 */

/** Au-delà d'environ 60 signes, Google coupe le titre d'un résultat. */
export const TITRE_MAX = 60;
/** Au-delà d'environ 160 signes, Google coupe la description d'un résultat. */
export const DESCRIPTION_MAX = 160;

const SUFFIXE_MARQUE = ` | ${NOM_DU_SITE}`;

/**
 * Texte d'une métadonnée à la typographie du site : apostrophe courbe,
 * insécables de ponctuation, milliers. Sans le trait d'union insécable de
 * ponctuationFr : un onglet, Google ou un réseau social recopient le texte, le
 * trait d'union ordinaire y reste le bon.
 */
export function texteMeta(texte: string | null | undefined): string {
  if (!texte) return '';
  return ponctuationFr(texte.replace(/[ \t\r\n]+/g, ' ').trim()).replace(/\u2011/g, '-');
}

/**
 * Description pour Google et les aperçus : des phrases entières. On garde
 * autant de phrases que la limite le permet ; une première phrase plus longue
 * reste entière, plutôt qu'abandonnée au milieu.
 */
export function descriptionSeo(texte: string | null | undefined, max = DESCRIPTION_MAX): string {
  const propre = texteMeta(texte);
  if (propre.length <= max) return propre;
  const phrases = enPhrases(propre);
  let retenu = '';
  for (const phrase of phrases) {
    const suite = retenu ? `${retenu} ${phrase}` : phrase;
    if (suite.length > max) break;
    retenu = suite;
  }
  return retenu || (phrases[0] ?? propre);
}

/**
 * Titre de l'onglet et du résultat Google : « Titre | NFI REPORT » quand
 * l'ensemble tient en 60 signes et que le titre ne nomme pas déjà la marque ;
 * sinon le titre seul, entier, jamais coupé. C'est la règle des titres de
 * Bourse, des Simulateurs et de NFI+, décidés sans la marque parce qu'avec
 * elle ils dépassaient 60 signes. Le titre est donné complet (absolute) : il
 * ne dépend pas du gabarit d'un layout, que la page 404 ne reçoit pas.
 */
export function titreOnglet(titre: string): { absolute: string } {
  const propre = texteMeta(titre);
  const avecMarque = `${propre}${SUFFIXE_MARQUE}`;
  return { absolute: propre.includes(NOM_DU_SITE) || avecMarque.length > TITRE_MAX ? propre : avecMarque };
}

/**
 * Le socle Open Graph de chaque page : type, nom du site, langue, adresse et,
 * sauf quand le dossier de la page dessine sa propre image
 * (opengraph-image.tsx, que Next ignore dès que la page en déclare une),
 * l'image de partage du site.
 */
export function ogDeBase(chemin: string, image = true) {
  return {
    type: 'website' as const,
    siteName: NOM_DU_SITE,
    locale: 'fr_FR',
    url: chemin,
    ...(image ? { images: [IMAGE_DE_PARTAGE] } : {}),
  };
}

export interface PageMeta {
  /** Titre de la page, sans la marque : titreOnglet l'ajoute s'il y a la place. */
  titre: string;
  description: string;
  /** Adresse de la page depuis la racine, « /economie » : canonique et og:url. */
  chemin: string;
  /** Titre de l'aperçu de partage, s'il diffère du titre (toujours sans la marque). */
  titrePartage?: string;
  /** Description de l'aperçu de partage, si elle diffère. */
  descriptionPartage?: string;
  /** false quand le dossier de la page dessine sa propre image de partage. */
  image?: boolean;
}

/** Les métadonnées complètes d'une page publique. */
export function metadonneesDePage(page: PageMeta): Metadata {
  return {
    title: titreOnglet(page.titre),
    description: descriptionSeo(page.description),
    alternates: { canonical: page.chemin },
    openGraph: {
      ...ogDeBase(page.chemin, page.image !== false),
      title: texteMeta(page.titrePartage ?? page.titre),
      description: descriptionSeo(page.descriptionPartage ?? page.description),
    },
  };
}
