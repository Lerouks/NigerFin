import { INS_PIB_NOMINAL } from '@/data/ins-indicators';

export interface PointAnnuel {
  year: number;
  value: number | null;
}

/**
 * Série du PIB nominal du Niger en francs CFA : celle de la Banque mondiale,
 * sauf l'année que l'INS a publiée dans ses comptes nationaux, où le chiffre
 * de l'INS fait foi (choix de Raouf du 05/12/2026).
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
