import type { Depart, Profil } from '@/lib/apercu';
import { REGLAGES_D_ORIGINE, type Reglages } from '@/lib/nfi-plus/reglages';

/**
 * Ce que la fenêtre propose à la fin d'un article gratuit, et avec quelle image
 * (choix du propriétaire, 27/12/2026). Sans navigateur ni React : testé tel quel.
 *
 * - Visiteur ou compte gratuit sans newsletter : Le Relevé NFI, avec le fleuve la
 *   première fois, puis le téléphone, puis le fleuve, à chaque retour.
 * - Abonné du Relevé NFI : NFI+, avec la carte de membre.
 * - Membre NFI+, administration, ou désabonné depuis cet appareil : rien. Qui a
 *   choisi de partir n'est pas relancé.
 * - Une fenêtre fermée ne revient pas avant 7 jours ; après une inscription (à la
 *   newsletter ou au site), NFI+ attend aussi 7 jours.
 *
 * L'administration éteint une fenêtre ou change ce délai dans « Fenêtres et murs ».
 */
const JOUR = 24 * 3600 * 1000;

export type Proposition = { offre: 'releve'; image: 'fleuve' | 'telephone' } | { offre: 'nfi-plus' };

export interface Lecteur {
  role: string | null | undefined;
  /** Reçoit Le Relevé NFI : son compte ou cet appareil le dit. */
  abonne: boolean;
  /** S'est désabonné depuis cet appareil. */
  desabonne: boolean;
  /** Combien de fois la fenêtre du Relevé NFI a été fermée sur cet appareil. */
  fermetures: number;
  /** Dernière fermeture de chaque fenêtre, et dernière inscription ; null si jamais. */
  releveFermeLe: number | null;
  nfiPlusFermeLe: number | null;
  inscritLe: number | null;
}

/** Le Relevé NFI avec l'image du tour : le fleuve, le téléphone, le fleuve ; toujours la même si l'autre est éteinte. */
function releve(fermetures: number, reglages: Reglages): Proposition | null {
  const images = (['fleuve', 'telephone'] as const).filter((image) => reglages[image]);
  const image = images[fermetures % images.length];
  return image ? { offre: 'releve', image } : null;
}

export function choisirProposition(l: Lecteur, maintenant: number, reglages: Reglages = REGLAGES_D_ORIGINE): Proposition | null {
  const recent = (quand: number | null) => quand !== null && maintenant - quand < reglages.delai * JOUR;
  if (l.role === 'premium' || l.role === 'admin' || l.desabonne) return null;
  if (l.abonne) return !reglages.nfiPlus || recent(l.nfiPlusFermeLe) || recent(l.inscritLe) ? null : { offre: 'nfi-plus' };
  return recent(l.releveFermeLe) ? null : releve(l.fermetures, reglages);
}

/**
 * En aperçu (src/lib/apercu.ts), l'administration voit la fenêtre à chaque
 * article, sans attendre 7 jours : celle qu'elle a demandée, même éteinte, sinon
 * celle du lecteur choisi. La mémoire de son appareil ne compte pas.
 */
export function propositionEnApercu(profil: Profil, depart: Depart, reglages: Reglages): Proposition | null {
  if (depart.fenetre === 'nfi-plus') return { offre: 'nfi-plus' };
  if (depart.fenetre) return { offre: 'releve', image: depart.fenetre };
  if (profil === 'membre') return null;
  if (profil === 'abonne') return reglages.nfiPlus ? { offre: 'nfi-plus' } : null;
  return releve(depart.fermetures ?? 0, reglages);
}
