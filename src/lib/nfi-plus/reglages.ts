/**
 * Ce que l'administration règle dans « Fenêtres et murs » (27/12/2026) : les
 * fenêtres de fin d'article, les phrases des murs, la photo. La base ne garde
 * que ce qui a changé (site_features.fenetres_et_murs, migration 00055) : un
 * réglage absent ou illisible vaut celui d'origine, écrit ici.
 *
 * La signature « La connaissance, votre meilleur capital. » et les prix ne se
 * règlent pas : l'une est la même partout (mails, PDF, pages), les autres
 * viennent de src/config/pricing.ts.
 */
import { NOM_NEWSLETTER, TITRE_NEWSLETTER } from '@/lib/newsletter/phrases';

/** Combien de jours une fenêtre fermée attend avant de revenir. */
export const DELAIS = [3, 7, 14, 30] as const;

/** Les trois cadrages d'une photo choisie dans l'administration, rangés sous la même adresse. */
export interface PhotoChoisie {
  /** Sans la fin (« -large-1200.webp »). */
  base: string;
  /** Ce que montre la photo, pour qui ne la voit pas. */
  alt: string;
}

export interface Reglages {
  /** Les trois fenêtres, allumées ou non. */
  fleuve: boolean;
  telephone: boolean;
  nfiPlus: boolean;
  /** Quand elles s'ouvrent : à la fin du texte, ou à la moitié. */
  quand: 'fin' | 'moitie';
  delai: number;
  /** Les mots des deux fenêtres du Relevé NFI. */
  titre: string;
  phrase: string;
  bouton: string;
  /** La phrase de chaque mur. */
  murArticle: string;
  murLecon: string;
  murSimulateur: string;
  /** À la place du fleuve, dans la fenêtre et au mur des leçons ; null : le fleuve. */
  photo: PhotoChoisie | null;
}

export const REGLAGES_D_ORIGINE: Reglages = {
  fleuve: true,
  telephone: true,
  nfiPlus: true,
  quand: 'fin',
  delai: 7,
  titre: NOM_NEWSLETTER,
  phrase: TITRE_NEWSLETTER.join(' '),
  bouton: 'S’inscrire',
  murArticle: 'La suite de cet article est réservée aux membres NFI+.',
  murLecon: 'La suite de cette leçon est réservée aux membres NFI+.',
  murSimulateur: 'Ce simulateur est réservé aux membres NFI+.',
  photo: null,
};

/** Les textes, et leur longueur au plus : au-delà, ils ne tiendraient plus sur le plus petit téléphone. */
export const LONGUEURS = {
  titre: 40,
  phrase: 120,
  bouton: 22,
  murArticle: 110,
  murLecon: 110,
  murSimulateur: 110,
} as const satisfies Partial<Record<keyof Reglages, number>>;

export type CleDeTexte = keyof typeof LONGUEURS;
export const TEXTES = Object.keys(LONGUEURS) as CleDeTexte[];
const INTERRUPTEURS = ['fleuve', 'telephone', 'nfiPlus'] as const;

/** Le dossier où l'administration range ses photos ; aucune autre adresse n'est acceptée. */
const ADRESSE_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/article-images\/nfi-plus\/[a-z0-9-]+$/;
export const ALT_MAX = 120;

export function photoValide(valeur: unknown): valeur is PhotoChoisie {
  if (!valeur || typeof valeur !== 'object') return false;
  const { base, alt } = valeur as Record<string, unknown>;
  return typeof base === 'string' && ADRESSE_PHOTO.test(base) && typeof alt === 'string' && alt.trim() !== '' && alt.length <= ALT_MAX;
}

/** Les espaces insécables d'un texte collé ne changent rien à ses mots. */
const mots = (texte: string) => texte.replace(/[\u00a0\u202f\s]+/g, ' ').trim();

/** Les réglages complets : ceux de la base quand ils sont justes, ceux d'origine sinon. */
export function lireReglages(brut: unknown): Reglages {
  const lus: Reglages = { ...REGLAGES_D_ORIGINE };
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return lus;
  const b = brut as Record<string, unknown>;
  for (const cle of INTERRUPTEURS) if (typeof b[cle] === 'boolean') lus[cle] = b[cle];
  for (const cle of TEXTES) {
    const texte = b[cle];
    if (typeof texte === 'string' && mots(texte) !== '' && mots(texte).length <= LONGUEURS[cle]) lus[cle] = mots(texte);
  }
  if (b.quand === 'fin' || b.quand === 'moitie') lus.quand = b.quand;
  if (typeof b.delai === 'number' && (DELAIS as readonly number[]).includes(b.delai)) lus.delai = b.delai;
  if (photoValide(b.photo)) lus.photo = { base: b.photo.base, alt: b.photo.alt };
  return lus;
}

/** Ce qui diffère des réglages d'origine, la seule chose que garde la base. */
export function changements(reglages: Reglages): Partial<Reglages> {
  return Object.fromEntries(
    (Object.keys(REGLAGES_D_ORIGINE) as (keyof Reglages)[])
      .filter((cle) => JSON.stringify(reglages[cle]) !== JSON.stringify(REGLAGES_D_ORIGINE[cle]))
      .map((cle) => [cle, reglages[cle]]),
  );
}

const NOMS: Record<CleDeTexte, string> = {
  titre: 'Le titre de la fenêtre',
  phrase: 'La phrase de la fenêtre',
  bouton: 'Le bouton de la fenêtre',
  murArticle: 'La phrase du mur des articles',
  murLecon: 'La phrase du mur des leçons',
  murSimulateur: 'La phrase du mur des simulateurs',
};

/** Pourquoi ces textes ne peuvent pas s'enregistrer ; null s'ils conviennent. */
export function refusDesTextes(textes: Partial<Record<CleDeTexte, unknown>>): string | null {
  for (const cle of TEXTES) {
    const texte = textes[cle];
    if (texte === undefined) continue;
    if (typeof texte !== 'string' || mots(texte) === '') return `${NOMS[cle]} est vide.`;
    if (mots(texte).length > LONGUEURS[cle]) return `${NOMS[cle]} dépasse ${LONGUEURS[cle]} caractères.`;
  }
  return null;
}
