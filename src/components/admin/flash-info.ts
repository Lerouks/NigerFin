/**
 * Le bandeau « Flash » de l'accueil, côté admin : vérification des flashs
 * avant l'enregistrement, et calcul de ce qu'un iPhone en montre.
 */

export interface FlashSaisi {
  tag: string;
  text: string;
}

export const FLASH_SANS_TEXTE = 'Chaque flash doit avoir un texte.';
export const FLASH_SANS_ETIQUETTE = 'Chaque flash doit avoir une étiquette.';

/** Les flashs tels qu'ils seront enregistrés : sans espaces autour. */
export function nettoyerFlashs(items: FlashSaisi[]): FlashSaisi[] {
  return items.map((item) => ({ tag: item.tag.trim(), text: item.text.trim() }));
}

/**
 * La raison de refuser l'enregistrement, ou null. Avant le 23/12/2026, un
 * flash vide s'enregistrait, et le bandeau public affichait une étiquette
 * seule.
 */
export function erreurDesFlashs(items: FlashSaisi[]): string | null {
  const propres = nettoyerFlashs(items);
  if (propres.some((item) => item.text === '')) return FLASH_SANS_TEXTE;
  if (propres.some((item) => item.tag === '')) return FLASH_SANS_ETIQUETTE;
  return null;
}

/**
 * Le bandeau public sur un iPhone de 390 points de large, d'après les
 * classes de src/components/BreakingNews.tsx (à garder en accord) :
 * marges px-4, éclair de 14 px puis gap-1.5, libellé « FLASH », gap-3,
 * trait de 1 px, gap-3, le texte (l'étiquette est masquée sous 640 px),
 * gap-3, puis le bouton Fermer (ml-1, p-1 autour d'une icône de 14 px).
 */
export const BANDEAU_IPHONE = {
  largeurEcran: 390,
  /** Tout ce qui n'est ni le texte ni le libellé « FLASH ». */
  largeurFixe: 16 + 16 + 14 + 6 + 12 + 1 + 12 + 12 + 4 + 22,
  libelle: 'FLASH',
  /** text-[11px] font-black tracking-[0.15em] */
  policeLibelle: { taille: 11, graisse: 900, espacement: 0.15 },
  /** text-xs, en graisse 500 : globals.css donne cette graisse à .text-xs. */
  policeTexte: { taille: 12, graisse: 500 },
} as const;

/**
 * Le début du texte qu'affiche une ligne de `largeurMax` pixels coupée par
 * « truncate » : la plus longue tête qui tient avec les points de suspension.
 */
export function partieVisible(
  texte: string,
  largeurDe: (s: string) => number,
  largeurMax: number,
): { visible: string; coupe: boolean } {
  if (largeurDe(texte) <= largeurMax) return { visible: texte, coupe: false };
  const largeurPoints = largeurDe('…');
  let bas = 0;
  let haut = texte.length;
  while (bas < haut) {
    const milieu = Math.ceil((bas + haut) / 2);
    if (largeurDe(texte.slice(0, milieu)) + largeurPoints <= largeurMax) bas = milieu;
    else haut = milieu - 1;
  }
  return { visible: texte.slice(0, bas).trimEnd(), coupe: true };
}
