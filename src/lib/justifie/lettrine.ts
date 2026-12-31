/**
 * La grande lettre d'un paragraphe (::first-letter flottant, globals.css) : où
 * elle finit dans le texte, la place qu'elle prend, et comment lire la position
 * des lettres qui la suivent.
 *
 * Elle emporte la ponctuation qui la touche (« L'économie », « "Le Niger" ») :
 * compter une seule lettre laissait dans la ligne une apostrophe de 15 px.
 *
 * Safari 26.5 décale la lecture : dans le texte qui suit la grande lettre, une
 * plage rend la place d'une lettre située plus loin, et la grande lettre ne se
 * lit plus (corrigé dans Safari 27). Vu dans le vrai Safari le 31/12/2026 : le
 * premier paragraphe des articles se mesurait de travers, perdait parfois ses
 * coupures, et « compte. » finissait seul sur sa ligne.
 */
export interface Lettrine {
  /** Le nœud de texte qui porte la grande lettre. */
  noeud: Text;
  /** Rang, dans ce nœud, du premier caractère après elle. */
  fin: number;
  /** De combien de caractères le navigateur décale la lecture de ce nœud (0, sauf Safari 26.5). */
  decalage: number;
  /** Largeur retirée aux lignes à côté d'elle, marge comprise. */
  largeur: number;
  /** Nombre de lignes à côté d'elle. */
  lignes: number;
}

/** Pose la plage sur les caractères a à b (exclu) du nœud, décalage compris. */
export function poserPlage(plage: Range, noeud: Text, a: number, b: number, lettrine: Lettrine | null) {
  const d = lettrine && lettrine.noeud === noeud ? lettrine.decalage : 0;
  plage.setStart(noeud, Math.max(0, a - d));
  plage.setEnd(noeud, Math.max(0, b - d));
}

/** Une boîte flottante raccourcit toutes les lignes dont le haut est au-dessus de son bas. */
export function lignesACote(hauteur: number, interligne: number): number {
  return Math.max(1, Math.ceil(hauteur / interligne - 0.05));
}

export function lireLettrine(bloc: HTMLElement): Lettrine | null {
  const lettre = getComputedStyle(bloc, '::first-letter');
  if (lettre.float !== 'left') return null;
  const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
  let noeud = marche.nextNode() as Text | null;
  while (noeud && !/\S/.test(noeud.data)) noeud = marche.nextNode() as Text | null;
  if (!noeud) return null;

  const style = getComputedStyle(bloc);
  const corps = parseFloat(style.fontSize) || 16;
  const px = (valeur: string) => parseFloat(valeur) || 0;
  const texte = noeud.data;
  const premier = texte.search(/\S/);
  const plage = document.createRange();
  const place = (a: number, b = a + 1) => {
    plage.setStart(noeud, a);
    plage.setEnd(noeud, b);
    return plage.getBoundingClientRect();
  };
  /** La grande lettre se reconnaît à sa taille. */
  const grande = (i: number) => place(i).height > corps * 1.6;

  let decalage = 0;
  let fin = premier;
  let largeur: number;
  if (grande(premier)) {
    while (fin < texte.length && grande(fin)) fin += 1;
    largeur = place(premier, fin).width + px(lettre.marginRight) + px(lettre.paddingRight);
  } else {
    // Lecture décalée : les derniers rangs du nœud n'ont plus de place, un par caractère de décalage.
    // Une lettre ajoutée le temps de compter : une espace à la fin du nœud, elle, peut ne pas en avoir.
    noeud.data = `${texte}x`;
    while (decalage < texte.length && place(texte.length - decalage).width < 0.5) decalage += 1;
    noeud.data = texte;
    fin = decalage || premier + 1;
    const suite = texte.slice(fin).search(/\S/);
    const bord = bloc.getBoundingClientRect().left + bloc.clientLeft + px(style.paddingLeft);
    largeur = decalage > 0 && suite >= 0 ? place(suite).left - bord + 1 : px(lettre.fontSize) * 0.6 + px(lettre.marginRight);
  }
  const hauteur =
    px(lettre.marginTop) + px(lettre.paddingTop) + (px(lettre.lineHeight) || px(lettre.fontSize) * 1.2) + px(lettre.paddingBottom) + px(lettre.marginBottom);
  return { noeud, fin, decalage, largeur, lignes: lignesACote(hauteur, px(style.lineHeight) || corps * 1.5) };
}
