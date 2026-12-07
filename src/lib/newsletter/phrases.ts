/**
 * Les mots de la newsletter, les mêmes partout où on la propose : fenêtre des
 * articles, bloc de l'accueil, page Newsletter. Choisis par Raouf le
 * 07/12/2026 pour qu'un lecteur venu d'Instagram, de Facebook ou de TikTok
 * retrouve la même promesse que sur nos profils (« il faut que ce soit
 * cohérent partout »). Aucune promesse de jour, d'heure ni de longueur tant
 * que la newsletter n'est pas définie (règle du 22/11/2026), et pas de nom :
 * elle n'en a pas encore.
 */

/**
 * Le titre, en trois groupes qui ne se coupent jamais : sur deux lignes,
 * « La finance du Niger à Wall Street » puis « dans votre boîte mail » ; sur
 * un écran très étroit, « La finance » descend seule en tête. Jamais « Wall
 * Street » coupé, jamais une dernière ligne de deux ou trois mots.
 */
export const TITRE_NEWSLETTER = ['La finance', 'du Niger à Wall Street', 'dans votre boîte mail'] as const;

/** La phrase : la bio de nos profils, mot pour mot, après « Du Niger à Wall Street ». */
export const PHRASE_NEWSLETTER =
  'On décrypte l’économie, la finance et le business pour les jeunes qui veulent savoir, agir et investir.';
