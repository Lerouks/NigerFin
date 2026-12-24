/**
 * Les mots de la newsletter, les mêmes partout où on la propose : fenêtre des
 * articles, bloc de l'accueil, page Newsletter. Choisis par le propriétaire
 * le 07/12/2026 pour qu'un lecteur venu d'Instagram, de Facebook ou de TikTok
 * retrouve la même promesse que sur nos profils (« il faut que ce soit
 * cohérent partout »). Aucune promesse de jour, d'heure ni de longueur tant
 * que la newsletter n'est pas définie (règle du 22/11/2026). Son nom, « Le
 * Relevé NFI » (19/12/2026), est celui de ses mails, toujours écrit en entier
 * (règle du propriétaire) : la page Newsletter le donne dans son onglet, son
 * aperçu de partage et sa partie « Pourquoi », le bloc d'inscription de
 * l'accueil et de la page Newsletter en tête de son titre, et la case de
 * l'inscription et de l'écran de bienvenue dans sa phrase (23/12/2026).
 */

/** Le nom de la newsletter, celui de ses mails : toujours en entier, jamais coupé. */
export const NOM_NEWSLETTER = 'Le Relevé NFI';

/**
 * Le titre, en trois groupes qui ne se coupent jamais : sur deux lignes,
 * « La finance du Niger à Wall Street » puis « dans votre boîte mail » ; sur
 * un écran très étroit, « La finance » descend seule en tête. Jamais « Wall
 * Street » coupé, jamais une dernière ligne de deux ou trois mots.
 */
export const TITRE_NEWSLETTER = ['La finance', 'du Niger à Wall Street', 'dans votre boîte mail'] as const;

/** Un groupe du titre placé dans une phrase : « la finance », sans majuscule. */
export function groupeEnPhrase(groupe: string): string {
  return groupe.charAt(0).toLowerCase() + groupe.slice(1);
}

/**
 * La case de l'inscription et de l'écran de bienvenue, la même aux deux
 * endroits (deux phrases différentes avant le 23/12/2026) : six groupes soudés
 * par des espaces insécables, la ligne ne se coupe qu'entre deux. Chaque
 * groupe tient dans la case d'un écran de 320 px (214 px) ; mesuré le
 * 23/12/2026, de 320 à 1 280 px, aucune ligne ne finit sur un petit mot et la
 * dernière garde quatre mots.
 */
export const PROMESSE_CASE_NEWSLETTER = [
  `Recevoir ${groupeEnPhrase(NOM_NEWSLETTER)},`,
  'la newsletter de NFI REPORT :',
  ...TITRE_NEWSLETTER.map((g, i) => (i === 0 ? groupeEnPhrase(g) : g)),
  '(désinscription à tout moment).',
]
  .map((groupe) => groupe.replace(/ /g, '\u00a0'))
  .join(' ');

/** La phrase : la bio de nos profils, mot pour mot, après « Du Niger à Wall Street ». */
export const PHRASE_NEWSLETTER =
  'On décrypte l’économie, la finance et le business pour les jeunes qui veulent savoir, agir et investir.';
