/**
 * Le Niger en points, né pour l'ancienne page d'attente ; sert à la page Niger,
 * aux cartes des fiches entreprises et à leurs images de partage.
 *
 * CARTE_NIGER est produit le 23/11/2026, ne pas le modifier à la main (le
 * tracé des points, en bas du fichier, en est tiré). Contour du pays :
 * Natural Earth 1:50 m (domaine public), 255 sommets ; la frontière
 * sud-est suit la Komadougou Yobé jusqu'au lac Tchad. Projection
 * équirectangulaire corrigée à la latitude moyenne, ramenée à une toile de
 * 1000 × 785. Points sur une grille de 13 : chaque ligne donne des plages
 * [première colonne, dernière colonne, …] de points dans le pays (2496
 * points en tout). Villes : les huit chefs-lieux de région et Arlit, à leurs
 * coordonnées publiques. Diffa est collée à la frontière (la Komadougou Yobé) :
 * à sa vraie place (787,8 ; 677,5), elle tombait sous la dernière rangée de
 * points, hors du pays. Elle est posée sur le point du pays le plus proche,
 * 8 px au nord (un point couvre environ 20 km). Corrigé le 24/11/2026.
 */
export const CARTE_NIGER = {
  largeur: 1000,
  hauteur: 785,
  pas: 13,
  lignes: [
    [57, 59],
    [55, 63],
    [53, 65],
    [52, 66, 71, 71],
    [50, 67, 69, 71],
    [49, 72],
    [47, 72],
    [45, 72],
    [44, 72],
    [42, 72],
    [40, 72],
    [39, 73],
    [37, 74],
    [36, 74],
    [34, 74],
    [33, 75],
    [32, 76],
    [31, 75],
    [30, 75],
    [29, 75],
    [28, 75],
    [24, 75],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 74],
    [20, 73],
    [20, 72],
    [19, 71],
    [19, 70],
    [18, 69],
    [18, 68],
    [17, 68],
    [14, 14, 16, 67],
    [5, 66],
    [4, 66],
    [0, 65],
    [0, 65],
    [0, 64],
    [1, 64],
    [1, 64],
    [2, 24, 27, 64],
    [3, 20, 30, 63],
    [4, 18, 31, 61],
    [4, 18, 32, 35, 39, 47, 57, 59],
    [4, 18, 33, 33, 41, 46],
    [5, 18, 43, 45],
    [7, 7, 10, 17],
    [10, 16],
    [9, 10, 14, 16],
    [10, 10, 15, 16],
    [16, 16],
  ] as number[][],
  villes: [
    { nom: 'Niamey', x: 124.2, y: 664.5 },
    { nom: 'Tillabéri', x: 81.6, y: 618.0 },
    { nom: 'Dosso', x: 191.8, y: 695.2 },
    { nom: 'Tahoua', x: 323.0, y: 573.0 },
    { nom: 'Maradi', x: 439.1, y: 665.2 },
    { nom: 'Zinder', x: 558.5, y: 645.0 },
    { nom: 'Agadez', x: 495.4, y: 434.6 },
    { nom: 'Diffa', x: 786.5, y: 669.5 },
    { nom: 'Arlit', x: 457.1, y: 317.5 },
  ],
};

/** Rayon d'un point de la carte, en unités de la toile. */
const RAYON_DU_POINT = 2.7;

/**
 * Les points du pays en un seul tracé SVG, pour la page Niger et les cartes
 * des fiches entreprises. Dessinés un par un, les 2 496 ronds pesaient environ
 * 300 Ko par page (écrits dans le HTML, puis une seconde fois dans les données
 * de React) et ajoutaient 2 500 nœuds à la page (constat du 23/12/2026).
 *
 * Chaque plage de points d'une ligne devient un trait en pointillé : un tiret
 * de longueur nulle tous les 13 (le pas de la grille), dont les bouts ronds,
 * sur une épaisseur de 5,4, dessinent un rond de rayon 2,7 centré sur le point.
 * Le trait s'arrête un demi-pas après le dernier point : posé au bout exact du
 * trait, ce dernier tiret ne serait pas dessiné. Le pointillé repart au début
 * de chaque plage. Les ronds ne se touchent pas, si bien qu'une opacité posée
 * sur le tracé rend comme celle de l'ancien groupe de ronds.
 */
export const POINTS_EN_TRAIT = {
  d: CARTE_NIGER.lignes
    .flatMap((plages, rang) => {
      const y = CARTE_NIGER.pas / 2 + rang * CARTE_NIGER.pas;
      const traits: string[] = [];
      for (let i = 0; i < plages.length; i += 2) {
        const debut = CARTE_NIGER.pas / 2 + plages[i]! * CARTE_NIGER.pas;
        const fin = (plages[i + 1]! + 1) * CARTE_NIGER.pas;
        traits.push(`M${debut} ${y}H${fin}`);
      }
      return traits;
    })
    .join(''),
  strokeWidth: 2 * RAYON_DU_POINT,
  strokeLinecap: 'round',
  strokeDasharray: `0 ${CARTE_NIGER.pas}`,
} as const;
