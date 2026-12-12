import { estPageOuverte } from '@/lib/pre-lancement';

// Choix de l'habillage des pages (menu du site ou non), lu par HabillageDuSite
// dans le navigateur. Fonctions pures, testées dans habillage.test.ts.

/** Segment de la page introuvable de Next.js (adresse inconnue). */
const SEGMENT_INTROUVABLE = '/_not-found';

/**
 * Chemin de la page réellement affichée, d'après l'arbre des routes et non
 * d'après l'adresse : quand le proxy réécrit une page fermée vers la page
 * d'attente, l'adresse reste « /finance » mais l'arbre est celui de
 * « /attente ». Les groupes de routes, « (auth) », n'apparaissent pas dans
 * les adresses : ils sont retirés.
 */
export function cheminAffiche(segments: string[]): string {
  return `/${segments.filter((segment) => !segment.startsWith('(')).join('/')}`;
}

/**
 * Habillage choisi pour une page :
 * - « seule » : la page d'attente occupe tout l'écran, même pour un admin ;
 * - « visiteur » : page ouverte pendant le pré-lancement, sans le menu du site
 *   (la page porte la marque et le retour à l'accueil, HabillagePreLancement) ;
 * - « site » : le site complet, menu, bandeau, pied de page.
 */
export type Habillage = 'seule' | 'visiteur' | 'site';

export function choisirHabillage(entree: {
  segments: string[];
  preLancement: boolean;
  admin: boolean;
}): Habillage {
  const { segments, preLancement, admin } = entree;
  if (segments[0] === 'attente') return 'seule';
  if (!preLancement || admin) return 'site';
  // Pendant le pré-lancement, le proxy ne laisse un visiteur voir que la page
  // d'attente, les pages ouvertes et, sous une section ouverte, la page
  // introuvable : celles-là sont habillées pour un visiteur tant que le
  // navigateur n'a pas reconnu un admin. Une page fermée n'arrive qu'à un admin.
  const ouverte = segments[0] === SEGMENT_INTROUVABLE || estPageOuverte(cheminAffiche(segments));
  return ouverte ? 'visiteur' : 'site';
}
