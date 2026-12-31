/**
 * Typographie française appliquée au texte saisi dans l'admin (titres,
 * sous-titres, chapôs, corps des articles) au moment de l'afficher.
 *
 * - Une espace insécable remplace l'espace avant « : », « ; », « ? » et « ! »,
 *   pour que la ponctuation ne tombe jamais seule en début de ligne
 *   (« Gazoduc Nigeria-Algérie : … » ne se coupe plus avant le deux-points).
 * - Une espace insécable colle les guillemets français à leur contenu.
 * - L'apostrophe droite entre deux lettres devient l'apostrophe typographique.
 *
 * On ne touche qu'aux espaces déjà présentes : un texte sans espace avant
 * la ponctuation (une adresse web, une heure) reste tel quel.
 */

const INSECABLE = ' ';

/**
 * Locutions qui ne se coupent jamais en fin de ligne. Le 11/12/2026, les CGU
 * laissaient « à tout » en bout de ligne et « moment » au début de la suivante
 * sur iPhone SE. Sans lookbehind : les vieux Safari d'iPhone refuseraient le script.
 */
const LOCUTIONS = ['à tout moment'];
const LOCUTION = new RegExp(`(^|[^\\p{L}])(${LOCUTIONS.map((l) => l.replace(/ /g, '[ \\u00a0]')).join('|')})(?!\\p{L})`, 'giu');

/** Soude les locutions de LOCUTIONS, sans toucher au reste du texte. */
export function souderLocutions(texte: string): string {
  return texte.replace(LOCUTION, (_, debut: string, locution: string) => `${debut}${locution.replace(/ /g, INSECABLE)}`);
}

/** Cinq mots ou plus collés à la suite : jamais voulu, sauf autour d'un nombre (« 5 000 000 de FCFA »). */
const COLLES = /(?:[^\s<>]+\u00a0+){4,}[^\s<>]+/gu;

/**
 * Un texte copié depuis un site ou un document arrive parfois avec une espace
 * insécable entre tous ses mots : le navigateur ne peut plus le couper et la
 * ligne sort de l'écran. Ces espaces redeviennent ordinaires ; celles d'un
 * nombre restent, et la ponctuation reprend la sienne juste après.
 */
export function decollerLesMots(texte: string): string {
  return texte.replace(COLLES, (suite) => suite.replace(/(\D)\u00a0+(?=\D)/gu, '$1 '));
}

export function typographier(texte: string): string;
export function typographier(texte: string | null | undefined): string | null | undefined;
export function typographier(texte: string | null | undefined): string | null | undefined {
  if (!texte) return texte;
  const propre = decollerLesMots(texte)
    .replace(/(\p{L})'(?=\p{L})/gu, '$1’')
    .replace(/[   ]+([:;?!])/g, `${INSECABLE}$1`)
    .replace(/«[   ]*/g, `«${INSECABLE}`)
    .replace(/[   ]*»/g, `${INSECABLE}»`);
  return souderLocutions(propre);
}

/** L'éditeur de l'admin écrit une espace insécable sous sa forme HTML. */
const ENTITE_INSECABLE = /&(?:nbsp|#160|#xa0);/gi;

/**
 * Même traitement pour du HTML : seuls les nœuds texte sont modifiés,
 * jamais les balises ni leurs attributs (liens, sources d'images).
 */
export function typographierHtml(html: string): string {
  if (!html) return html;
  return html
    .split(/(<[^>]*>)/)
    .map((morceau) => (morceau.startsWith('<') ? morceau : typographier(morceau.replace(ENTITE_INSECABLE, INSECABLE))))
    .join('');
}

/** Un paragraphe court, tout en gras et sans point final, écrit dans l'éditeur à la place d'un intertitre. */
const PARAGRAPHE_EN_GRAS = /<p>(\s*<(strong|b)>([^<>]{1,120})<\/\2>\s*)<\/p>/gi;

/**
 * « Le financement : le mur invisible », en gras sur sa propre ligne, est un
 * intertitre : la classe `intertitre` l'aligne à gauche (globals.css) et le fait
 * couper comme un titre. Justifié comme le texte, il était étiré jusqu'à la
 * marge ou coupé au milieu d'un groupe (« Ce qui change en ⏎ 2025 »,
 * 29/12/2026). Une phrase entière en gras, finie par un point, reste un
 * paragraphe.
 */
export function marquerIntertitres(html: string): string {
  return html.replace(PARAGRAPHE_EN_GRAS, (tout, contenu: string, _balise: string, texte: string) =>
    /[.…;,]\s*$/.test(texte) ? tout : `<p class="intertitre">${contenu}</p>`,
  );
}
