/**
 * Les règles françaises de fin de ligne, sans navigateur : partagées par le
 * régleur (src/lib/justifie/regleur.ts), qui les applique au rendu réel, et
 * par les titres, soudés dès le serveur.
 */

/** Les mots qu'une ligne ne doit jamais laisser en bout de ligne : la liste de l'outil de contrôle (verif-lignes). */
export const FIN_INTERDITE = new Set<string>([
  'à', 'a', 'au', 'aux', 'avec', 'ce', 'ces', 'cet', 'cette', 'chez', 'dans', 'de', 'des', 'du', 'en', 'et',
  'la', 'le', 'les', 'leur', 'leurs', 'mais', 'ne', 'ni', 'nos', 'ou', 'par', 'pour', 'puis', 'que', 'qui',
  'sa', 'sans', 'se', 'ses', 'si', 'son', 'sous', 'sur', 'un', 'une', 'vers', 'vos', 'y',
  'l’', 'd’', 'qu’', 'n’', 's’', 'c’', 'j’',
  'il', 'ils', 'elle', 'elles', 'on', 'moins', 'entre', 'aussi', 'donc', 'bien', 'doit', 'peut',
  'je', 'tu', 'nous', 'vous', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'notre', 'votre',
  'chaque', 'plusieurs', 'quelques', 'aucun', 'aucune', 'certains', 'certaines', 'quel', 'quelle', 'quels', 'quelles',
  'après', 'avant', 'contre', 'depuis', 'pendant', 'parmi', 'durant', 'malgré', 'dès', 'envers', 'hors', 'via',
  'jusqu’à', 'jusqu’au', "jusqu'à", "jusqu'au", 'car', 'comme', 'dont', 'où', 'quand', 'lorsque', 'puisque',
  'plus', 'très', 'trop', 'assez',
]);

const FIN_DE_PHRASE = /[.!?…]\u202f?["»”)]?$/;
const ABREVIATION = /^(M\.|n°|art\.|p\.)$/i;
const DEBUT_DE_PHRASE = /^(?:«\u202f?|["“(])?\p{Lu}/u;
const PONCTUATION_EN_TETE = /^[:;!?»,.)]/;
/** « 4. » en tête d'un intertitre numéroté : un numéro, pas une fin de phrase. */
export const NUMERO = /^\d+\.$/;

/** Un vrai mot (lettre ou chiffre), pas une ponctuation isolée. */
export const estUnMot = (texte: string) => /[\p{L}\p{N}]/u.test(texte);
export const finitUnePhrase = (texte: string) => FIN_DE_PHRASE.test(texte) && !ABREVIATION.test(texte);
export const ouvreUnePhrase = (texte: string) => DEBUT_DE_PHRASE.test(texte);

export type Defaut =
  | { type: 'outil'; position: number }
  | { type: 'debut'; position: number }
  | { type: 'ponct' }
  | { type: 'fin' }
  /** La dernière ligne du paragraphe n'est que la fin d'un mot coupé (« ser- ⏎ vice. ») : vu par le régleur seul. */
  | { type: 'coupe' };

export interface FinDeParagraphe {
  /** B est la dernière ligne de son paragraphe (ou du bloc). */
  derniere: boolean;
  /** A finit elle-même un paragraphe : B en ouvre un autre. */
  aFinitParagraphe: boolean;
  /** Nombre de mots du paragraphe de B. */
  motsDuParagraphe: number;
  /** Largeurs de A et de B rapportées à la colonne (0 à 1). */
  partA: number;
  partB: number;
  /** Un autre paragraphe suit B dans le bloc. */
  suite: boolean;
}

export interface MotDeLigne {
  texte: string;
  /** Mot que la césure partage entre cette ligne et la suivante. */
  coupe: boolean;
  /** Numéro en tête de paragraphe (« 4. »). */
  numero?: boolean;
}

/**
 * Les défauts de la fin de la ligne A, B étant la ligne suivante (mots dans
 * l'ordre). Positions : indice du mot dans A.
 */
export function defautsDeLigne(A: readonly MotDeLigne[], B: readonly { texte: string }[], fin: FinDeParagraphe): Defaut[] {
  const defauts: Defaut[] = [];
  const dernier = A[A.length - 1];
  if (!dernier || B.length === 0) return defauts;
  if (!dernier.coupe && FIN_INTERDITE.has(dernier.texte.toLowerCase())) defauts.push({ type: 'outil', position: A.length - 1 });
  if (PONCTUATION_EN_TETE.test(B[0]!.texte)) defauts.push({ type: 'ponct' });
  for (let x = 1; x < A.length; x += 1) {
    const avant = A[x - 1]!;
    if (avant.numero || !finitUnePhrase(avant.texte) || !ouvreUnePhrase(A[x]!.texte)) continue;
    const mots = A.slice(x).filter((m) => estUnMot(m.texte)).length;
    if (mots >= 1 && mots <= 3) {
      defauts.push({ type: 'debut', position: x });
      break;
    }
  }
  if (fin.derniere && !fin.aFinitParagraphe) {
    const motsB = B.filter((m) => estUnMot(m.texte)).length;
    // Paragraphe : au moins quatre mots sur sa dernière ligne, et pas une ligne à moitié vide avant un autre paragraphe.
    if (fin.motsDuParagraphe >= 8 && (motsB <= 3 || (fin.suite && fin.partB < 0.5))) defauts.push({ type: 'fin' });
    // Phrase courte (un titre) : jamais un mot seul dessous, ni une dernière ligne de moins de la moitié de la précédente.
    if (fin.motsDuParagraphe >= 2 && fin.motsDuParagraphe < 8 && (motsB === 1 || fin.partB < 0.5 * fin.partA)) defauts.push({ type: 'fin' });
  }
  return defauts;
}

/**
 * Un titre soudé dès le serveur, sans attendre le régleur : le numéro reste
 * avec le mot qui le suit, chaque mot-outil avec le mot suivant et, avec
 * `derniers`, les deux derniers mots ensemble (jamais un mot seul dessous).
 * Espaces insécables : permises ici, un titre n'est pas justifié.
 */
export function titre(texte: string, { derniers = false } = {}): string {
  const mots = texte.split(/ +/).filter(Boolean);
  if (mots.length < 2) return texte;
  let sortie = mots[0]!;
  for (let i = 1; i < mots.length; i += 1) {
    const avant = mots[i - 1]!;
    const souder = (i === 1 && NUMERO.test(avant)) || FIN_INTERDITE.has(avant.toLowerCase()) || (derniers && mots.length >= 3 && i === mots.length - 1);
    sortie += (souder ? ' ' : ' ') + mots[i];
  }
  return sortie;
}

/** Empreinte courte d'un texte (FNV-1a) : change dès que le texte change. */
export function empreinte(texte: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i += 1) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
