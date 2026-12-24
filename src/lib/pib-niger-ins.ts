import { INS_PIB_NOMINAL } from '@/data/ins-indicators';

export interface PointAnnuel {
  year: number;
  value: number | null;
}

/**
 * Série du PIB nominal du Niger en francs CFA : celle de la Banque mondiale,
 * sauf l'année que l'INS a publiée dans ses comptes nationaux, où le chiffre
 * de l'INS fait foi (choix du propriétaire du 05/12/2026).
 *
 * Sans série de la Banque mondiale (service injoignable), rien n'est ajouté :
 * la page dit alors « Données indisponibles », comme pour les autres chiffres.
 */
export function pibAvecChiffreIns(serie: readonly PointAnnuel[]): PointAnnuel[] {
  if (serie.length === 0) return [];
  const { annee, fcfa } = INS_PIB_NOMINAL;
  const remplace = serie.map((point) => (point.year === annee ? { year: point.year, value: fcfa } : point));
  return remplace.some((point) => point.year === annee) ? remplace : [...remplace, { year: annee, value: fcfa }];
}

/**
 * PIB par habitant en francs CFA, accordé au PIB ci-dessus : pour l'année de
 * l'INS, son PIB divisé par la population de la Banque mondiale. En 2025,
 * 12 354 milliards pour 27,9 millions d'habitants, soit environ 442 500 FCFA ;
 * la Banque mondiale, sur son propre PIB, en donnait 451 200. Les autres
 * années restent celles de la Banque mondiale (même PIB que l'INS en 2024).
 * Choix du propriétaire du 05/12/2026.
 *
 * Sans population pour cette année, la série reste celle de la Banque
 * mondiale ; sans série du tout, rien n'est inventé.
 */
export function pibParHabitantAvecChiffreIns(
  serie: readonly PointAnnuel[],
  population: readonly PointAnnuel[],
): PointAnnuel[] {
  if (serie.length === 0) return [];
  const { annee, fcfa } = INS_PIB_NOMINAL;
  const habitants = population.find((point) => point.year === annee)?.value;
  if (!habitants) return [...serie];
  const valeur = fcfa / habitants;
  const remplace = serie.map((point) => (point.year === annee ? { year: point.year, value: valeur } : point));
  return remplace.some((point) => point.year === annee) ? remplace : [...remplace, { year: annee, value: valeur }];
}
