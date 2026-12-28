/**
 * Échelles de la molette des simulateurs (choix du propriétaire du 05/12/2026,
 * « B · Molette », sur planche face à un curseur et à des boutons).
 *
 * La molette s'arrête sur des valeurs « rondes » dont le pas grandit avec la
 * valeur. Une valeur tapée au clavier reste telle quelle : la règle se place
 * seulement sur l'arrêt le plus proche. Le simulateur reçoit toujours la même
 * chaîne brute qu'avant (« 5000000 », « 8.5 ») : ses calculs ne changent pas.
 *
 * Les repères (graduations longues, avec leur étiquette) sont espacés d'au
 * moins 88 px quand l'étiquette est un montant, pour que deux voisines ne se
 * touchent jamais.
 */

import { ESPACE_FINE } from '../format';

export interface Echelle {
  /** Les arrêts, du plus petit au plus grand. */
  valeurs: number[];
  /** Les arrêts qui portent une étiquette sur la règle. */
  reperes: number[];
  /** Les valeurs proposées en un toucher sous la règle (les durées seulement). */
  raccourcis?: number[];
  /** L'unité, qui peut dépendre de la valeur (« 1 an », « 3 ans »). */
  unite: string | ((v: number) => string);
  /** Vrai pour un taux ou une durée en années : la virgule est acceptée. */
  decimales?: boolean;
  /** Chiffres imposés après la virgule (taux de la CNSS : « 16,40 »). */
  fixes?: number;
  /** Vrai pour un montant : espaces entre les milliers. */
  milliers?: boolean;
  /** Étiquette d'un repère de la règle. */
  repere: (v: number) => string;
  /** Écart entre deux graduations, en pixels. */
  pas: number;
}

function suite(debut: number, fin: number, pas: number): number[] {
  const valeurs: number[] = [];
  for (let i = 0; ; i += 1) {
    const v = Math.round((debut + i * pas) * 1000) / 1000;
    if (v > fin + 1e-9) break;
    valeurs.push(v);
  }
  return valeurs;
}

/** Plusieurs suites mises bout à bout : [début, fin, pas] pour chacune. */
function paliers(morceaux: [number, number, number][]): number[] {
  return [...new Set(morceaux.flatMap(([debut, fin, pas]) => suite(debut, fin, pas)))].sort((a, b) => a - b);
}

function grouper(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE_FINE);
}

/** « 500 000 », « 1 million », « 1,5 million », « 2 millions » : jamais « 1 M ». */
export function montantCourt(v: number): string {
  if (v < 1_000_000) return grouper(v);
  const m = v / 1_000_000;
  return `${m.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}\u00a0million${m >= 2 ? 's' : ''}`;
}

function nombre(v: number): string {
  return v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

function pourcent(v: number): string {
  return `${nombre(v)}${ESPACE_FINE}%`;
}

/** L'unité d'une valeur, au singulier ou au pluriel comme les textes des simulateurs. */
export function uniteDe(echelle: Echelle, v: number): string {
  return typeof echelle.unite === 'function' ? echelle.unite(v) : echelle.unite;
}

/** La chaîne brute attendue par le simulateur : « 5000000 », « 8.5 », « 16.40 ». */
export function brute(v: number, echelle: Echelle): string {
  if (echelle.fixes !== undefined) return v.toFixed(echelle.fixes);
  return echelle.decimales ? String(Math.round(v * 100) / 100) : String(Math.round(v));
}

/* ───────────────────────────── Les échelles ───────────────────────────── */

const PAS_FIN = 11;

/** Montant d'un emprunt : de 100 000 F à 100 millions. */
export const MONTANT_EMPRUNT: Echelle = {
  valeurs: paliers([
    [100_000, 1_000_000, 50_000],
    [1_250_000, 10_000_000, 250_000],
    [11_000_000, 50_000_000, 1_000_000],
    [55_000_000, 100_000_000, 5_000_000],
  ]),
  reperes: [100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 20_000_000, 30_000_000, 50_000_000, 100_000_000],
  unite: 'FCFA',
  milliers: true,
  repere: montantCourt,
  pas: PAS_FIN,
};

/** Capital d'un placement : de 10 000 F à 100 millions. */
export const CAPITAL: Echelle = {
  valeurs: paliers([
    [10_000, 100_000, 10_000],
    [150_000, 1_000_000, 50_000],
    [1_250_000, 10_000_000, 250_000],
    [11_000_000, 50_000_000, 1_000_000],
    [55_000_000, 100_000_000, 5_000_000],
  ]),
  reperes: [10_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 20_000_000, 30_000_000, 50_000_000, 100_000_000],
  unite: 'FCFA',
  milliers: true,
  repere: montantCourt,
  pas: PAS_FIN,
};

/** Un montant du mois (revenu, dépense, versement, salaire), de `debut` à `fin`. */
function montantDuMois(debut: number, fin: number): Echelle {
  const valeurs = paliers([
    [debut, 200_000, 5_000],
    [210_000, 500_000, 10_000],
    [525_000, 1_000_000, 25_000],
    [1_050_000, 2_000_000, 50_000],
    [2_100_000, 5_000_000, 100_000],
  ]).filter((v) => v >= debut && v <= fin);
  const reperes = [0, 50_000, 100_000, 150_000, 200_000, 300_000, 400_000, 500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000, 4_000_000, 5_000_000];
  return {
    valeurs,
    reperes: reperes.filter((r) => valeurs.includes(r)),
    unite: 'FCFA',
    milliers: true,
    repere: montantCourt,
    pas: PAS_FIN,
  };
}

/** Revenu du foyer, dépenses, versements : de 0 à 5 millions par mois. */
export const MONTANT_MENSUEL: Echelle = montantDuMois(0, 5_000_000);

/** Salaire brut : de 5 000 F aux 3 millions que le simulateur sait calculer. */
export const SALAIRE_BRUT: Echelle = montantDuMois(5_000, 3_000_000);

/** Taux d'un emprunt ou d'un placement : de 0,5 à 25 %, au dixième. */
export const TAUX: Echelle = {
  valeurs: suite(0.5, 25, 0.1),
  reperes: suite(1, 25, 1),
  unite: '%',
  decimales: true,
  repere: pourcent,
  pas: PAS_FIN,
};

/** Taux de la CNSS : de 0 à 30 %, au vingtième, deux chiffres après la virgule (« 16,40 »). */
export const TAUX_CNSS: Echelle = {
  valeurs: suite(0, 30, 0.05),
  reperes: suite(0, 30, 0.5),
  unite: '%',
  decimales: true,
  fixes: 2,
  repere: pourcent,
  pas: PAS_FIN,
};

/** Durée d'un emprunt : d'un mois à 30 ans, au mois puis par 3 et 6 mois. */
export const DUREE_MOIS: Echelle = {
  valeurs: paliers([
    [1, 12, 1],
    [15, 60, 3],
    [66, 360, 6],
  ]),
  reperes: [6, 12, 24, 36, 48, 60, 120, 180, 240, 300, 360],
  raccourcis: [12, 24, 36, 60],
  unite: 'mois',
  repere: (v) => `${v}`,
  pas: PAS_FIN,
};

/** Durée d'un placement : de six mois à 40 ans, par semestre. */
export const DUREE_ANS: Echelle = {
  valeurs: suite(0.5, 40, 0.5),
  reperes: [1, 5, 10, 15, 20, 25, 30, 35, 40],
  raccourcis: [1, 3, 5, 10],
  // Comme les textes des simulateurs : « 1 an », « 1,5 ans », « 3 ans ».
  unite: (v) => (v > 1 ? 'ans' : 'an'),
  decimales: true,
  repere: (v) => `${v}`,
  pas: PAS_FIN,
};

/** Taille du foyer : d'une à vingt personnes, chaque arrêt étiqueté. */
export const PERSONNES: Echelle = {
  valeurs: suite(1, 20, 1),
  reperes: suite(1, 20, 1),
  unite: 'pers.',
  repere: (v) => `${v}`,
  pas: 30,
};

/* ─────────────────────────── Se déplacer sur l'échelle ─────────────────────────── */

/** L'arrêt le plus proche d'une valeur (recherche par dichotomie). */
export function indexProche(valeurs: number[], v: number): number {
  const dernier = valeurs.length - 1;
  if (!(v > valeurs[0]!)) return 0;
  if (v >= valeurs[dernier]!) return dernier;
  let bas = 0;
  let haut = dernier;
  while (haut - bas > 1) {
    const milieu = (bas + haut) >> 1;
    if (valeurs[milieu]! <= v) bas = milieu;
    else haut = milieu;
  }
  return v - valeurs[bas]! <= valeurs[haut]! - v ? bas : haut;
}

/**
 * L'arrêt suivant (sens 1) ou précédent (sens -1), `pas` arrêts plus loin.
 * Depuis une valeur tapée entre deux arrêts, le premier pas va à l'arrêt
 * voisin ; depuis un champ vide (`v` vaut null), au premier arrêt.
 */
export function voisin(valeurs: number[], v: number | null, sens: 1 | -1, pas = 1): number {
  const dernier = valeurs.length - 1;
  // Au-delà des bornes de l'échelle, une flèche ne ramène pas la valeur en arrière.
  if (v !== null && sens > 0 && v >= valeurs[dernier]!) return Math.max(v, valeurs[dernier]!);
  if (v !== null && sens < 0 && v <= valeurs[0]!) return Math.min(v, valeurs[0]!);
  let i: number;
  if (v === null) i = sens > 0 ? -1 : 0;
  else {
    const proche = indexProche(valeurs, v);
    const exact = Math.abs(valeurs[proche]! - v) < 1e-9;
    if (exact) i = proche;
    else if (sens > 0) i = valeurs[proche]! > v ? proche - 1 : proche;
    else i = valeurs[proche]! < v ? proche + 1 : proche;
  }
  const cible = Math.min(dernier, Math.max(0, i + sens * pas));
  return valeurs[cible]!;
}
