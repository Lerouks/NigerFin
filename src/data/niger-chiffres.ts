/**
 * Les chiffres de la page Niger, « Chiffres et entreprises » (24/11/2026).
 *
 * Règle du propriétaire : rien ne s'affiche qu'on ne puisse sourcer et dater. Tous
 * ces chiffres viennent de l'Institut national de la statistique (INS) :
 * comptes économiques rapides 2025 (publiés en avril 2026) et note de
 * conjoncture du 4e trimestre 2025 (mars 2026). Le plafond de dette est le
 * critère de convergence de l'UEMOA.
 *
 * Fichier distinct de ins-indicators.ts, qui sert aussi au simulateur
 * « Indices économiques » (à ne jamais toucher). À relire à chaque nouvelle
 * publication de l'INS, puis changer NIGER_CHIFFRES_MIS_A_JOUR.
 *
 * Règle du propriétaire du 26/11/2026, postérieure à la maquette : aucun chiffre
 * d'une année antérieure à 2025. Le bloc « En un an, de 2024 à 2025 » et les
 * compléments « … en 2024 » des chiffres clés sont donc retirés (23/12/2026) ;
 * les « i » vers les leçons passent sur les chiffres clés.
 */

/**
 * Date de la dernière vérification des chiffres de ce fichier : un repère pour
 * le code, jamais affiché (une date de mise à jour écrite sur la page vieillit).
 */
export const NIGER_CHIFFRES_MIS_A_JOUR = '2026-11-24';

/**
 * Fin de validité des chiffres de ce fichier (26/12/2026). L'INS publie les
 * comptes rapides d'une année au printemps suivant : ceux de 2026 sont
 * attendus vers avril 2027. Passé le 30 juin 2027 sans relecture, la page
 * Niger cache ces chiffres plutôt que de montrer ceux de 2025 comme les
 * derniers connus. Après relecture, repousser cette date d'un an.
 */
export const NIGER_CHIFFRES_VALABLES_JUSQU_AU = '2027-06-30';

/** Vrai tant que les chiffres de ce fichier peuvent s'afficher (jusqu'à minuit, heure de Niamey). */
export function chiffresNigerAJour(maintenant: Date = new Date()): boolean {
  return maintenant.getTime() <= Date.parse(`${NIGER_CHIFFRES_VALABLES_JUSQU_AU}T23:59:59+01:00`);
}

const NB = '\u00a0';
const FINE = '\u202f';
const MOINS = '\u2212';

/**
 * La leçon d'Apprendre qui explique un chiffre. Le « i » à côté du chiffre y
 * mène (demande du propriétaire du 04/12/2026) ; il n'apparaît que si la leçon est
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

export interface ChiffreCle {
  libelle: string;
  valeur: string;
  /** Ce que compte la valeur : son unité ou sa mesure, jamais le chiffre d'une autre année. */
  complement: string;
  source: string;
  /** Une leçon par chiffre au plus, jamais la même pour deux chiffres. */
  lecon?: LeconLiee;
}

export const CHIFFRES_CLES: ChiffreCle[] = [
  {
    libelle: 'PIB 2025',
    valeur: `12${FINE}354`,
    complement: 'milliards de FCFA',
    source: `INS, avril${NB}2026`,
  },
  {
    libelle: 'Croissance 2025',
    valeur: `+6,9${NB}%`,
    // Le libellé de l'INS : « Taux de croissance du PIB réel ».
    complement: 'du PIB réel',
    source: `INS, avril${NB}2026`,
    lecon: { cours: 'economie-monnaie', lecon: 'pib-croissance-et-recession', sujet: 'la croissance' },
  },
  {
    libelle: 'Inflation 2025',
    valeur: `${MOINS}4,7${NB}%`,
    complement: 'en moyenne annuelle',
    source: `INS, avril${NB}2026`,
    lecon: { cours: 'bases-finance', lecon: 'comprendre-l-inflation-et-ses-effets', sujet: 'l’inflation' },
  },
  {
    libelle: 'Pétrole brut',
    valeur: `89${NB}%`,
    complement: 'des exportations',
    source: `INS, fin${NB}2025`,
    lecon: { cours: 'economie-monnaie', lecon: 'le-commerce-exterieur-et-le-taux-de-couverture', sujet: 'le commerce extérieur' },
  },
];

export interface PartDuPib {
  libelle: string;
  /** En pourcentage du PIB 2025. */
  part: number;
}

/**
 * Ce que produit le pays : secteurs primaire, tertiaire et secondaire (INS
 * 2025). Les libellés nomment tout ce que l'INS range dans chaque secteur
 * (comptes rapides 2025, tableau annexe 4) : la forêt et la pêche avec
 * l'agriculture et l'élevage, l'énergie avec les mines, l'industrie et le BTP.
 */
export const SECTEURS_PIB: PartDuPib[] = [
  { libelle: 'Agriculture, élevage, forêt et pêche', part: 47.4 },
  { libelle: 'Services', part: 33.6 },
  { libelle: 'Mines, industrie, énergie et BTP', part: 19.0 },
];

/** Dette publique 2025 en pourcentage du PIB (INS) et plafond de l'UEMOA. */
export const DETTE_PUBLIQUE = { exterieure: 25.7, interieure: 22.2, totale: 47.9, plafondUemoa: 70 };

/** Pourcentage écrit à la française : 47,4 % (virgule, espace insécable). */
export function pourcentFr(valeur: number): string {
  return `${valeur.toFixed(1).replace('.', ',')}${NB}%`;
}

export { secteurFr } from '@/lib/typographie-fr';

/** Ville du siège : « Arlit, Niger » devient « Arlit ». */
export function villeDuSiege(siege: string | null | undefined): string {
  return (siege ?? '').split(',')[0]!.trim();
}
