/**
 * Affichage des nombres des simulateurs, à la française (30/11/2026).
 *
 * Virgule décimale, espace fine insécable entre les milliers et avant « % »,
 * jamais « 92.1% » ni « 6.0M ». Ces fonctions ne font que PRÉSENTER un résultat
 * déjà calculé : aucun calcul d'un simulateur ne passe par ici. L'export PDF
 * remplace l'espace fine par une espace simple (usePdfExport), la police du
 * PDF n'ayant pas ce caractère.
 */
export const ESPACE_FINE = ' ';

/** 1234567.8 → « 1 234 568 » ; avec décimales : nombreFr(7.94, 1) → « 7,9 ». */
export function nombreFr(n: number, decimales = 0): string {
  return n.toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

/** 92.13 → « 92,1 % ». */
export function pourcentFr(n: number, decimales = 1): string {
  return `${nombreFr(n, decimales)}${ESPACE_FINE}%`;
}

/** Variation signée : 9.7 → « +9,7 % », -1.3 → « −1,3 % ». */
export function variationFr(n: number, decimales = 1): string {
  const signe = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${signe}${pourcentFr(Math.abs(n), decimales)}`;
}

/** Taux tel que saisi, sans arrondi imposé : 8 → « 8 % », 8.5 → « 8,5 % ». */
export function tauxSaisiFr(n: number): string {
  return `${n.toLocaleString('fr-FR', { maximumFractionDigits: 4 })}${ESPACE_FINE}%`;
}

/**
 * Graduation d'un axe de graphique : « 6 M », « 4,5 M », « 750 000 ».
 * Jamais « k » : on écrit le nombre en entier sous le million.
 */
export function graduationFr(v: number): string {
  const absolu = Math.abs(v);
  if (absolu >= 1e9) return `${(v / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}${ESPACE_FINE}Md`;
  if (absolu >= 1e6) return `${(v / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}${ESPACE_FINE}M`;
  return nombreFr(v);
}
