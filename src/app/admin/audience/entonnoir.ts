/**
 * L'entonnoir du mois de la page Audience. L'ancien « Funnel de conversion »
 * divisait les inscrits de tous les temps par les pages vues du mois : un
 * pourcentage sans signification, qui pouvait dépasser 100 % (constat du
 * 23/12/2026). Chaque étape compte désormais le même mois, et chaque rapport
 * se lit comme ce qu'il est : un nombre pour 100.
 */

export interface ChiffresDuMois {
  viewsThisMonth?: number | null;
  newUsersThisMonth?: number | null;
  newPremiumThisMonth?: number | null;
}

export interface EtapeEntonnoir {
  libelle: string;
  precision: string;
  valeur: number | null;
}

/** Les trois étapes, toutes comptées depuis le 1er du mois à Niamey : pages vues, inscrits, nouveaux membres. */
export function etapesDuMois(
  chiffres: ChiffresDuMois | null | undefined,
): [EtapeEntonnoir, EtapeEntonnoir, EtapeEntonnoir] {
  return [
    { libelle: 'Pages vues', precision: 'depuis le 1er du mois', valeur: chiffres?.viewsThisMonth ?? null },
    { libelle: 'Inscrits', precision: 'comptes créés ce mois', valeur: chiffres?.newUsersThisMonth ?? null },
    {
      libelle: 'Nouveaux membres NFI+',
      precision: 'accès ouverts ce mois, encore actifs',
      valeur: chiffres?.newPremiumThisMonth ?? null,
    },
  ];
}

/** Combien pour 100, à une décimale ; null quand la base vaut zéro ou manque. */
export function pour100(nombre: number | null, base: number | null): number | null {
  if (nombre === null || base === null || !(base > 0)) return null;
  return Math.round((nombre / base) * 1000) / 10;
}

/**
 * « 2,5 inscriptions pour 100 pages vues », « 1 nouveau membre NFI+ pour 100
 * inscrits ». Le pluriel français commence à deux, décimales comprises.
 */
export function rapportPour100(valeur: number, singulier: string, pluriel: string, base: string): string {
  const chiffre = valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `${chiffre}\u00a0${valeur >= 2 ? pluriel : singulier} pour 100\u00a0${base}`;
}
