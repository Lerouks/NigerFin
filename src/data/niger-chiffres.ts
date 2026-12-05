/**
 * Les chiffres de la page Niger, « Cent francs » (choisie par Raouf le 05/12/2026).
 *
 * Règle de Raouf : rien ne s'affiche qu'on ne puisse sourcer et dater. Tous
 * ces chiffres viennent de l'Institut national de la statistique (INS) :
 * comptes économiques rapides 2025 (publiés en avril 2026) et note de
 * conjoncture du 4e trimestre 2025 (mars 2026). Le plafond de dette est le
 * critère de convergence de l'UEMOA.
 *
 * Chaque chiffre n'est écrit qu'une fois, en nombre : la page en tire ses
 * phrases et ses grilles. Fichier distinct de ins-indicators.ts, qui sert aussi
 * au simulateur « Indices économiques » (à ne jamais toucher). À relire à
 * chaque nouvelle publication de l'INS : changer les valeurs, ANNEES, les
 * SOURCES_CHIFFRES, puis NIGER_CHIFFRES_MIS_A_JOUR.
 */

/** Date de la dernière vérification des chiffres de ce fichier. */
export const NIGER_CHIFFRES_MIS_A_JOUR = '2026-11-24';

const NB = ' ';

/** Les deux années que la page compare : la dernière connue et celle d'avant. */
export const ANNEES = { avant: 2024, apres: 2025 } as const;

/** Produit intérieur brut de l'année ANNEES.apres, en milliards de francs CFA (INS, avril 2026). */
export const PIB_MILLIARDS = 12354;

export interface PartDuPib {
  libelle: string;
  /** En pourcentage du PIB. */
  part: number;
}

/** Ce que produit le pays : secteurs primaire, tertiaire et secondaire (INS 2025). */
export const SECTEURS_PIB: PartDuPib[] = [
  { libelle: 'Agriculture et élevage', part: 47.4 },
  { libelle: 'Services', part: 33.6 },
  { libelle: 'Mines, industrie, BTP', part: 19.0 },
];

/** Dette publique en pourcentage du PIB (INS 2025) et plafond de l'UEMOA. */
export const DETTE_PUBLIQUE = { exterieure: 25.7, interieure: 22.2, totale: 47.9, plafondUemoa: 70 };

/** Part du pétrole brut dans les exportations, fin 2025 (INS, note de conjoncture). */
export const PETROLE_EXPORTATIONS = 89;

/**
 * La leçon d'Apprendre qui explique un chiffre. Le « i » à côté du chiffre y
 * mène (demande de Raouf du 04/12/2026) ; il n'apparaît que si la leçon est
 * publiée, pour ne jamais conduire à une leçon absente.
 */
export interface LeconLiee {
  /** Adresse du cours (thème) dans Apprendre. */
  cours: string;
  /** Adresse de la leçon dans son cours. */
  lecon: string;
  /** Ce que la leçon fait comprendre, dans le nom du lien : « Comprendre la croissance ». */
  sujet: string;
}

export type CleEvolution = 'croissance' | 'inflation' | 'deficit' | 'couverture';

export interface Evolution {
  cle: CleEvolution;
  /** En pourcentage, l'année ANNEES.avant puis l'année ANNEES.apres. */
  valeurAvant: number;
  valeur: number;
  lecon: LeconLiee;
}

/**
 * De ANNEES.avant à ANNEES.apres (INS). Le déficit est en part du PIB, dons
 * compris ; le taux de couverture rapporte les exportations aux importations.
 */
export const EN_UN_AN: Evolution[] = [
  {
    cle: 'croissance',
    valeurAvant: 8.3,
    valeur: 6.9,
    lecon: { cours: 'economie-monnaie', lecon: 'pib-croissance-et-recession', sujet: 'la croissance' },
  },
  {
    cle: 'inflation',
    valeurAvant: 9.1,
    valeur: -4.7,
    lecon: { cours: 'bases-finance', lecon: 'comprendre-l-inflation-et-ses-effets', sujet: 'l’inflation' },
  },
  {
    cle: 'deficit',
    valeurAvant: 4.3,
    valeur: 2.5,
    lecon: { cours: 'economie-monnaie', lecon: 'le-deficit-de-l-etat', sujet: 'le déficit de l’État' },
  },
  {
    cle: 'couverture',
    valeurAvant: 58.5,
    valeur: 81.5,
    lecon: { cours: 'economie-monnaie', lecon: 'le-commerce-exterieur-et-le-taux-de-couverture', sujet: 'le taux de couverture' },
  },
];

/** L'évolution d'un indicateur, par sa clé. */
export function evolution(cle: CleEvolution): Evolution {
  const e = EN_UN_AN.find((x) => x.cle === cle);
  if (!e) throw new Error(`Évolution inconnue : ${cle}`);
  return e;
}

/** La note des sources, en bas des chiffres. */
export const SOURCES_CHIFFRES =
  'Chiffres de l’Institut national de la statistique du Niger (INS) : comptes économiques rapides 2025, publiés en avril 2026, et note de conjoncture du 4e trimestre 2025, publiée en mars 2026. Le plafond de dette de 70 % est un critère de convergence de l’UEMOA.';

/** Pourcentage écrit à la française : 47,4 % (virgule, espace insécable). */
export function pourcentFr(valeur: number): string {
  return `${valeur.toFixed(1).replace('.', ',')}${NB}%`;
}

export { secteurFr } from '@/lib/typographie-fr';

/** Ville du siège : « Arlit, Niger » devient « Arlit ». */
export function villeDuSiege(siege: string | null | undefined): string {
  return (siege ?? '').split(',')[0]!.trim();
}
