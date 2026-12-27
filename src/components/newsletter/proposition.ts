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
 */
export const DELAI_AVANT_RETOUR = 7 * 24 * 3600 * 1000;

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

export function choisirProposition(l: Lecteur, maintenant: number): Proposition | null {
  const recent = (quand: number | null) => quand !== null && maintenant - quand < DELAI_AVANT_RETOUR;
  if (l.role === 'premium' || l.role === 'admin' || l.desabonne) return null;
  if (l.abonne) return recent(l.nfiPlusFermeLe) || recent(l.inscritLe) ? null : { offre: 'nfi-plus' };
  if (recent(l.releveFermeLe)) return null;
  return { offre: 'releve', image: l.fermetures % 2 === 0 ? 'fleuve' : 'telephone' };
}
