/** Les trois cadrages d'une photo : large pour le téléphone (en deux tailles), haut pour l'ordinateur. */
export const CADRAGES = [
  { fin: 'large-1200', largeur: 1200, hauteur: 715 },
  { fin: 'large-800', largeur: 800, hauteur: 477 },
  { fin: 'haut-1100', largeur: 1100, hauteur: 1207 },
] as const;

/** En dessous, la photo serait floue sur un ordinateur. */
export const LARGEUR_MIN = 1200;
export const HAUTEUR_MIN = 800;

/** Le point à garder au centre, de 0 (gauche, haut) à 1 (droite, bas). */
export interface Point {
  x: number;
  y: number;
}

/**
 * Le plus grand rectangle au format voulu, centré autant que possible sur le
 * point : jamais une bande vide, jamais une photo étirée.
 */
export function cadrer(photo: { largeur: number; hauteur: number }, format: { largeur: number; hauteur: number }, point: Point) {
  const rapport = format.largeur / format.hauteur;
  const width = Math.min(photo.largeur, Math.round(photo.hauteur * rapport));
  const height = Math.min(photo.hauteur, Math.round(photo.largeur / rapport));
  const placer = (taille: number, coupe: number, centre: number) =>
    Math.round(Math.min(Math.max(centre * taille - coupe / 2, 0), taille - coupe));
  return { left: placer(photo.largeur, width, point.x), top: placer(photo.hauteur, height, point.y), width, height };
}
