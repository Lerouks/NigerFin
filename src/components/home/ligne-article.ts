/**
 * Une petite ligne d'article sur téléphone, photo à gauche et titre à droite : la
 * même dans « Dernières actualités », dans les rubriques de l'accueil et sur la
 * page introuvable. Sous 320 px (texte agrandi), la photo passe au-dessus du
 * titre : à côté, la colonne du titre ne laissait plus la place d'un mot comme
 * « investissement » (11/12/2026). Sous 360 px, la photo se réduit à 80 px : à
 * 96 px, « dépendance ? » restait seul sur la dernière ligne d'un titre sur
 * iPhone SE (31/12/2026).
 */
export const LIGNE = 'items-start gap-3 max-[319px]:block min-[360px]:gap-4';
export const PHOTO_DE_LIGNE = 'aspect-[16/10] w-20 shrink-0 rounded-md max-[319px]:w-full min-[360px]:w-24 min-[375px]:w-[120px]';
/** La taille du titre suit l'écran sous 337 px (15,2 px à 320 px). */
export const TITRE_DE_LIGNE = 'text-[length:clamp(15px,4.75vw,16px)]';
