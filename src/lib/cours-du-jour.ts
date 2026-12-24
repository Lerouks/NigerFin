import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { PARITE_EURO_FCFA, coursBce, coursLesPlusRecents, type SourceDevises } from '@/lib/bce';
import { coursBceaoSurPeriode, encadreBceao, type CoursBceao } from '@/lib/bceao';
import { lireSeancesBrvm, type SeanceBrvm } from '@/lib/brvm-seances';
import { serieNairaCbn } from '@/lib/cbn';

/**
 * « Les cours du jour » de la page Finance (24/11/2026, maquette validée par
 * le propriétaire). Règle : chaque cours vient d'une source réelle et datée. Une source
 * en panne retire sa tuile ; le site n'affiche jamais un chiffre inventé, ni un
 * cours de plus de dix jours.
 *
 * Sources officielles depuis le 25/11/2026 (choix fait en autonomie, à la
 * demande du propriétaire de « réfléchir à d'où viennent les chiffres ») :
 * - Euro : parité fixe du franc CFA, 655,957 FCFA.
 * - Dollar : cours de référence de la BCEAO (bceao.ts) ou de la Banque centrale
 *   européenne converti par la parité fixe (bce.ts) : c'est le même chiffre, la
 *   BCEAO le calcule ainsi, mais elle le publie environ deux jours plus tard.
 *   Le plus récent des deux l'emporte, la BCEAO à date égale (03/12/2026).
 * - Naira : cours officiel de la Banque centrale du Nigeria (cbn.ts). Il
 *   remplace un cours « indicatif » de source inconnue, 2 % trop haut.
 * - BRVM Composite et BOA Niger (seule société nigérienne cotée) : séances
 *   relevées par le site chaque soir de séance (voir brvm-seances.ts).
 * - Or et Brent : cours de New York (COMEX, NYMEX) lus chez Yahoo Finance, à la
 *   clôture des séances finies seulement (23/12/2026) ; l'or est converti en
 *   FCFA le gramme avec le dollar du même jour. Aucune source officielle ne les
 *   publie gratuitement chaque jour.
 * - Taux directeur de la BCEAO : lu sur la page d'accueil de la BCEAO, avec sa
 *   date d'entrée en vigueur.
 *
 * Chaque tuile porte le texte de sa source : le bouton « Sources » dit toujours
 * d'où vient le chiffre affiché, secours compris.
 */

export { PARITE_EURO_FCFA };
const GRAMMES_PAR_ONCE = 31.1034768;
const DELAI_MS = 8000;
const JOUR_MS = 86_400_000;
/** Au-delà, un cours n'est plus « du jour » : sa tuile disparaît. */
const AGE_MAX_JOURS = 10;
/** Profondeur des courbes. */
const PROFONDEUR_JOURS = 31;

export interface PointDeCours {
  /** AAAA-MM-JJ */
  date: string;
  valeur: number;
}

type CleCours = 'euro' | 'dollar' | 'naira' | 'brvm' | 'boan' | 'or' | 'brent' | 'taux';

export interface Cours {
  cle: CleCours;
  libelle: string;
  valeur: number;
  unite: string;
  decimales: number;
  /** Date du dernier cours ; null pour l'euro, dont la parité ne bouge pas. */
  date: string | null;
  /** Variation en % depuis le cours précédent ; null si sans objet. */
  variation: number | null;
  /** Points de la courbe, du plus ancien au plus récent ; vide pour l'euro. */
  serie: PointDeCours[];
  /** Ce que dit la ligne sous le chiffre quand il n'y a pas de variation. */
  mention?: string;
  /** Ce que mesure la courbe, pour les lecteurs d'écran. */
  descriptionCourbe?: string;
  /** D'où vient le chiffre, en une phrase (bouton « Sources »). */
  source: string;
}

// ─── Calculs (purs, testés) ──────────────────────────────────────────────────

const dateIso = (d: Date) => d.toISOString().slice(0, 10);

export function variationPourcent(serie: PointDeCours[]): number | null {
  if (serie.length < 2) return null;
  const avant = serie[serie.length - 2]!.valeur;
  const apres = serie[serie.length - 1]!.valeur;
  return avant ? ((apres - avant) / avant) * 100 : null;
}

/** Les points des 31 derniers jours avant le dernier point. */
export function dernierMois(serie: PointDeCours[]): PointDeCours[] {
  const dernier = serie.at(-1);
  if (!dernier) return [];
  const limite = dateIso(new Date(Date.parse(dernier.date) - PROFONDEUR_JOURS * JOUR_MS));
  return serie.filter((p) => p.date >= limite);
}

/** Âge en jours d'un cours daté, à la date donnée. */
export function ageEnJours(date: string, aujourdhui: Date): number {
  return Math.floor((Date.parse(dateIso(aujourdhui)) - Date.parse(date)) / JOUR_MS);
}

/** Une devise des cours de référence (BCEAO ou BCE), jour par jour, en FCFA. */
export function serieDevise(jours: CoursBceao[], nom: string): PointDeCours[] {
  return jours
    .map((j) => ({ date: j.date, valeur: j.devises[nom] ?? NaN }))
    .filter((p) => Number.isFinite(p.valeur) && p.valeur > 0);
}

/** Dernier point connu à une date donnée (ou avant). */
export function pointA(serie: PointDeCours[], date: string): PointDeCours | undefined {
  let trouve: PointDeCours | undefined;
  for (const p of serie) {
    if (p.date <= date) trouve = p;
    else break;
  }
  return trouve ?? serie[0];
}

/** Or en dollars l'once, converti en FCFA le gramme avec le dollar du même jour. */
export function orEnFcfaLeGramme(or: PointDeCours[], dollar: PointDeCours[]): PointDeCours[] {
  return or
    .map((p) => {
      const usd = pointA(dollar, p.date);
      return usd ? { date: p.date, valeur: (p.valeur * usd.valeur) / GRAMMES_PAR_ONCE } : null;
    })
    .filter((p): p is PointDeCours => p !== null);
}

interface ReponseYahoo {
  chart?: {
    result?: Array<{
      meta?: {
        gmtoffset?: number;
        /** La séance du moment, en secondes depuis 1970 : sa barre du jour bouge jusqu'à `end`. */
        currentTradingPeriod?: { regular?: { start?: number; end?: number } };
      };
      timestamp?: number[];
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }>;
  };
}

/** Clôtures quotidiennes d'un graphique Yahoo, datées à l'heure de la place. */
export function pointsYahoo(json: ReponseYahoo): PointDeCours[] {
  const r = json.chart?.result?.[0];
  const horodatages = r?.timestamp ?? [];
  const clotures = r?.indicators?.quote?.[0]?.close ?? [];
  const decalage = r?.meta?.gmtoffset ?? 0;
  const parDate = new Map<string, number>();
  horodatages.forEach((t, i) => {
    const valeur = clotures[i];
    if (typeof valeur === 'number' && Number.isFinite(valeur) && valeur > 0) {
      parDate.set(dateIso(new Date((t + decalage) * 1000)), valeur);
    }
  });
  return [...parDate].map(([date, valeur]) => ({ date, valeur })).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Les seules clôtures définitives d'un graphique Yahoo de l'or ou du Brent : la
 * barre de la séance encore ouverte est retirée. Son « cours de clôture » suit
 * le marché jusqu'à la fin de la séance (23 h 59 à New York pour ces contrats) :
 * l'accueil et la page Bourse, préparés à quelques heures d'écart, affichaient
 * ainsi deux cours « du 22 décembre » (71 387 et 71 202 FCFA le gramme d'or,
 * 91,31 et 90,71 dollars le baril, 23/12/2026). Une clôture définitive ne bouge
 * plus : toutes les pages donnent le même cours pour le même jour. Sans la
 * séance du moment dans la réponse, une barre de moins de 24 heures est tenue
 * pour ouverte. `maintenant` : l'heure de la lecture, en millisecondes.
 */
export function cloturesDefinitives(json: ReponseYahoo, maintenant: number): PointDeCours[] {
  const r = json.chart?.result?.[0];
  if (!r) return [];
  const horodatages = r.timestamp ?? [];
  const clotures = r.indicators?.quote?.[0]?.close ?? [];
  const seance = r.meta?.currentTradingPeriod?.regular;
  const seconde = maintenant / 1000;
  const ouverte = (t: number) =>
    typeof seance?.start === 'number' && typeof seance.end === 'number'
      ? t >= seance.start && seconde < seance.end
      : seconde < t + 86_400;
  const gardes = horodatages.map((t) => !ouverte(t));
  return pointsYahoo({
    chart: {
      result: [
        {
          ...r,
          timestamp: horodatages.filter((_, i) => gardes[i]),
          indicators: { quote: [{ close: clotures.filter((_, i) => gardes[i]) }] },
        },
      ],
    },
  });
}

/** Une lecture d'une source gardée en cache, avec l'heure où elle a été faite (en millisecondes). */
export interface Lecture<T> {
  valeur: T;
  lueLe: number;
}

/** Le cache se renouvelle chaque heure : au-delà de deux heures, la source a manqué au moins une relecture. */
export const AGE_MAX_LECTURE_MS = 2 * 3_600_000;

/**
 * La valeur d'une lecture gardée en cache. Quand la relecture d'une source
 * échoue, unstable_cache continue de servir l'ancienne valeur sans rien
 * signaler : le 23/12/2026, le S&P 500 de la page Bourse restait « au
 * 21 décembre » quand le Nasdaq était au 22. Une lecture plus vieille que
 * AGE_MAX_LECTURE_MS est donc écrite au journal avec son âge. Elle n'est pas
 * relue sans le cache : pendant la régénération d'une page, une lecture hors
 * cache ferait passer la page en rendu dynamique, et la régénération
 * échouerait. L'ancienne valeur reste affichée avec sa date : jamais un
 * chiffre inventé.
 */
export function valeurDeLecture<T>(nom: string, lecture: Lecture<T>, maintenant: number = Date.now()): T {
  const age = maintenant - lecture.lueLe;
  if (age > AGE_MAX_LECTURE_MS) {
    console.warn(`[${nom}] lecture en cache vieille de ${Math.round(age / 60_000)} min : la source ne répond plus`);
  }
  return lecture.valeur;
}

function seancesEnPoints(seances: SeanceBrvm[]): PointDeCours[] {
  return seances.map((s) => ({ date: s.date, valeur: s.cloture }));
}

// ─── Sources (une erreur n'est jamais mise en cache) ─────────────────────────

async function lireJson<T>(url: string, entetes?: Record<string, string>): Promise<T> {
  const reponse = await fetch(url, {
    headers: entetes,
    signal: AbortSignal.timeout(DELAI_MS),
    cache: 'no-store',
  });
  if (!reponse.ok) throw new Error(`${new URL(url).host} : réponse ${reponse.status}`);
  return (await reponse.json()) as T;
}

/** Les clôtures définitives d'un contrat de New York (or, Brent), avec l'heure de leur lecture. */
function serieYahoo(symbole: string) {
  // v2 : la valeur gardée porte l'heure de sa lecture, et plus la séance ouverte.
  const enCache = unstable_cache(
    async (): Promise<Lecture<PointDeCours[]>> => {
      const json = await lireJson<ReponseYahoo>(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbole)}?range=1mo&interval=1d`,
        { 'User-Agent': 'Mozilla/5.0' },
      );
      const serie = cloturesDefinitives(json, Date.now());
      if (serie.length < 2) throw new Error(`Yahoo ${symbole} : série trop courte`);
      return { valeur: serie, lueLe: Date.now() };
    },
    [`cours-yahoo-${symbole}-v2`],
    { revalidate: 3600, tags: ['cours-du-jour'] },
  );
  return async (): Promise<PointDeCours[]> => valeurDeLecture(`cours-du-jour, Yahoo ${symbole}`, await enCache());
}
const serieOrUsd = serieYahoo('GC=F');
const serieBrent = serieYahoo('BZ=F');

const seancesBrvm = unstable_cache(
  async (): Promise<SeanceBrvm[]> => {
    const seances = await lireSeancesBrvm('composite');
    if (seances.length < 2) throw new Error('BRVM : historique vide');
    return seances;
  },
  ['cours-brvm-seances-v1'],
  { revalidate: 3600, tags: ['cours-du-jour', 'brvm-seances'] },
);

const seancesBoaNiger = unstable_cache(
  async (): Promise<SeanceBrvm[]> => {
    const seances = await lireSeancesBrvm('boan');
    if (seances.length < 2) throw new Error('BOA Niger : historique vide');
    return seances;
  },
  ['cours-boan-seances-v1'],
  { revalidate: 3600, tags: ['cours-du-jour', 'brvm-seances'] },
);

async function essayer<T>(source: () => Promise<T>): Promise<T | null> {
  try {
    return await source();
  } catch (erreur) {
    console.error('[cours-du-jour]', erreur instanceof Error ? erreur.message : erreur);
    return null;
  }
}

// ─── Assemblage ──────────────────────────────────────────────────────────────

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

const NB = '\u00a0';

/** Les textes du bouton « Sources », un par cours (l'insécable garde ensemble ce qui ne doit pas se couper). */
export const SOURCES = {
  euro: `Parité fixe : 1 euro vaut 655,957${NB}FCFA.`,
  dollarBceao: 'Cours de référence publié chaque jour par la BCEAO.',
  dollarBce: 'Cours de référence de la Banque centrale européenne, converti en FCFA par la parité fixe.',
  naira: 'Cours officiel publié chaque jour par la Banque centrale du Nigeria.',
  // « de chaque séance. » restait seul en dernière ligne à 360 px et sur ordinateur (mesuré le 25/11/2026).
  brvm: `Cours de clôture publié par la BRVM à${NB}la${NB}fin${NB}de${NB}chaque${NB}séance.`,
  // Le nom de la banque ne se coupe jamais : « Bank of » seul en fin de ligne.
  boan: `Cours de clôture de Bank${NB}of${NB}Africa${NB}Niger, la seule société nigérienne cotée à la BRVM, publié chaque soir de séance.`,
  or: 'Cours de clôture de l’or à New York (COMEX), converti en FCFA le gramme avec le dollar du jour.',
  brent: 'Cours de clôture du Brent à New York (NYMEX), en dollars le baril.',
  taux: (depuis: string) => `Principal taux directeur de la BCEAO, en vigueur depuis le ${dateLongueFr(depuis)}.`,
} as const;

const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 2026-03-16 » en « 16 mars 2026 » (le 1er du mois s'écrit « 1er »). */
export function dateLongueFr(iso: string): string {
  const [annee, mois, jour] = iso.split('-').map(Number);
  return `${jour === 1 ? '1er' : jour}${NB}${MOIS_FR[mois! - 1]}${NB}${annee}`;
}

/** « 2026-03-16 » en « mars 2026 ». */
function moisFr(iso: string): string {
  const [annee, mois] = iso.split('-').map(Number);
  return `${MOIS_FR[mois! - 1]}${NB}${annee}`;
}

function tuile(
  base: Pick<Cours, 'cle' | 'libelle' | 'unite' | 'decimales' | 'source'>,
  serie: PointDeCours[] | null,
  aujourdhui: Date,
  variation?: number | null,
): Cours | null {
  const dernier = serie?.at(-1);
  if (!serie || !dernier || ageEnJours(dernier.date, aujourdhui) > AGE_MAX_JOURS) return null;
  const courbe = dernierMois(serie);
  const premier = courbe[0]!;
  return {
    ...base,
    valeur: dernier.valeur,
    date: dernier.date,
    variation: variation !== undefined ? variation : variationPourcent(serie),
    serie: courbe,
    descriptionCourbe: `${base.libelle} sur un mois : de ${nombre(premier.valeur, base.decimales)} à ${nombre(dernier.valeur, base.decimales)} ${base.unite}`,
  };
}

/**
 * Toutes les sources, lues une seule fois par affichage de page : la tuile du
 * dollar et le volet « Le franc CFA face aux devises » de Finance lisaient la
 * BCE chacun de leur côté, et une lecture qui dépassait le délai les faisait
 * diverger sur la même page (le 04/12/2026 en local : 601 FCFA « au 1er
 * décembre » dans la tuile, 605,85 FCFA du 3 décembre dans le volet). `cache`
 * de React partage le même résultat entre les composants d'une page, puis
 * l'oublie ; hors d'une page (route d'API, tests), chaque appel relit.
 */
const lireSources = cache(async (jour: string) => {
  const aujourdhui = new Date(`${jour}T00:00:00.000Z`);
  const [joursBceao, joursBce, naira, brvm, boan, orUsd, brent, encadre] = await Promise.all([
    essayer(() => coursBceaoSurPeriode(aujourdhui, PROFONDEUR_JOURS + 3)),
    essayer(coursBce),
    essayer(serieNairaCbn),
    essayer(seancesBrvm),
    essayer(seancesBoaNiger),
    essayer(serieOrUsd),
    essayer(serieBrent),
    essayer(encadreBceao),
  ]);
  return { joursBceao, joursBce, naira, brvm, boan, orUsd, brent, encadre };
});

const jourDe = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Le cours le plus récent des deux banques centrales (la BCEAO à date égale) :
 * celui de la tuile du dollar, que le volet des devises de Finance reprend.
 */
export async function getDevisesDuJour(aujourdhui = new Date()): Promise<{ jours: CoursBceao[]; source: SourceDevises } | null> {
  const { joursBceao, joursBce } = await lireSources(jourDe(aujourdhui));
  return coursLesPlusRecents(joursBceao ?? [], joursBce ?? []);
}

/**
 * Toutes les séances relevées de la BRVM Composite, de la plus ancienne à la
 * plus récente (relevé du site depuis le 26/08/2026) : le graphique de la page
 * Bourse. Vide si l'historique est illisible.
 */
export async function getHistoriqueBrvm(aujourdhui = new Date()): Promise<PointDeCours[]> {
  const { brvm } = await lireSources(jourDe(aujourdhui));
  return brvm ? seancesEnPoints(brvm) : [];
}

export async function getCoursDuJour(aujourdhui = new Date()): Promise<Cours[]> {
  const { naira, brvm, boan, orUsd, brent, encadre } = await lireSources(jourDe(aujourdhui));
  const devises = await getDevisesDuJour(aujourdhui);
  const dollar = devises ? serieDevise(devises.jours, 'Dollar us') : null;
  const taux = encadre?.taux ?? null;

  // Trois libellés en mots de tous les jours, validés par le propriétaire le 04/12/2026
  // (« ok ») après l'audit : « Pétrole, le baril » (le mot « Brent » ne parlait
  // qu'aux spécialistes ; la liste « Sources » garde « Cours du Brent »),
  // « BOA Niger, l’action » et « Taux directeur ».
  const tuiles: Array<Cours | null> = [
    tuile(
      {
        cle: 'dollar',
        libelle: 'Dollar',
        unite: 'FCFA',
        decimales: 0,
        source: devises?.source === 'bce' ? SOURCES.dollarBce : SOURCES.dollarBceao,
      },
      dollar,
      aujourdhui,
    ),
    tuile({ cle: 'naira', libelle: '100 nairas', unite: 'FCFA', decimales: 2, source: SOURCES.naira }, naira, aujourdhui),
    tuile(
      { cle: 'brvm', libelle: 'BRVM Composite', unite: 'points', decimales: 2, source: SOURCES.brvm },
      brvm ? seancesEnPoints(brvm) : null,
      aujourdhui,
      // La variation publiée par la BRVM, plutôt qu'un calcul sur un historique
      // qui peut avoir des trous.
      brvm?.at(-1)?.variation ?? null,
    ),
    tuile(
      { cle: 'boan', libelle: 'BOA Niger, l’action', unite: 'FCFA', decimales: 0, source: SOURCES.boan },
      boan ? seancesEnPoints(boan) : null,
      aujourdhui,
      boan?.at(-1)?.variation ?? null,
    ),
    tuile(
      { cle: 'or', libelle: 'Or, le gramme', unite: 'FCFA', decimales: 0, source: SOURCES.or },
      orUsd && dollar ? orEnFcfaLeGramme(orUsd, dollar) : null,
      aujourdhui,
    ),
    tuile({ cle: 'brent', libelle: 'Pétrole, le baril', unite: 'dollars', decimales: 2, source: SOURCES.brent }, brent, aujourdhui),
    // L'euro et le taux directeur ferment la rangée : ils ne bougent pas chaque
    // jour, ils n'ont ni courbe ni variation.
    {
      cle: 'euro',
      libelle: 'Euro',
      valeur: PARITE_EURO_FCFA,
      unite: 'FCFA',
      decimales: 3,
      date: null,
      variation: null,
      serie: [],
      mention: 'parité fixe',
      source: SOURCES.euro,
    },
    taux
      ? {
          cle: 'taux',
          libelle: 'Taux directeur',
          valeur: taux.principal,
          unite: '%',
          decimales: 2,
          date: null,
          variation: null,
          serie: [],
          mention: `depuis ${moisFr(taux.depuis)}`,
          source: SOURCES.taux(taux.depuis),
        }
      : null,
  ];
  return tuiles.filter((t): t is Cours => t !== null);
}
