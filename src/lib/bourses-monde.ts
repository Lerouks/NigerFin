import { unstable_cache } from 'next/cache';
import {
  ageEnJours,
  dernierMois,
  pointsYahoo,
  valeurDeLecture,
  variationPourcent,
  type Lecture,
  type PointDeCours,
} from '@/lib/cours-du-jour';

/**
 * « Les Bourses du monde », volet replié de la page Finance (03/12/2026). Les
 * cinq indices choisis par le propriétaire (« juste sp euro stoxk shangai et japon et
 * nasdaq ») : S&P 500, Nasdaq, Euro Stoxx 50, Shanghai et Nikkei 225. Ils sont
 * lus chez Yahoo Finance, comme l'or et le Brent des cours du jour. Le dernier
 * point est la clôture de la dernière séance, ou le dernier cours connu d'une
 * séance encore ouverte : Yahoo laisse vide la clôture du jour de Shanghai et
 * de Tokyo même séance finie, on prend alors son dernier cours publié
 * (regularMarketPrice), à sa date (vérifié le 03/12/2026). Un indice dont la source est en panne, ou dont le
 * cours a plus de dix jours, disparaît ; le volet disparaît s'il n'en reste
 * aucun. Jamais un chiffre inventé.
 */
export const INDICES_MONDE = [
  { symbole: '^GSPC', libelle: 'S&P 500', lieu: 'New York', place: 'New York' },
  // Sous « Nasdaq », ce qui le distingue du S&P 500, déjà à New York : la
  // technologie (« ok » du propriétaire, 05/12/2026). « New York, technologie » ne
  // tient pas sur une ligne à 360 px.
  { symbole: '^IXIC', libelle: 'Nasdaq', lieu: 'technologie', place: 'New York' },
  { symbole: '^STOXX50E', libelle: 'Euro Stoxx 50', lieu: 'zone euro', place: 'zone euro' },
  { symbole: '000001.SS', libelle: 'Shanghai', lieu: 'Chine', place: 'Shanghai' },
  { symbole: '^N225', libelle: 'Nikkei 225', lieu: 'Tokyo', place: 'Tokyo' },
] as const;

/** Au-delà, un cours n'est plus d'actualité : sa ligne disparaît. */
const AGE_MAX_JOURS = 10;
const DELAI_MS = 8000;

interface ReponseYahooIndice {
  chart?: {
    result?: Array<{
      meta?: {
        gmtoffset?: number;
        regularMarketPrice?: number;
        regularMarketTime?: number;
        /** La variation du dernier cours depuis la clôture de la séance précédente, en %. */
        regularMarketChangePercent?: number;
      };
      timestamp?: number[];
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }>;
  };
}

/** La date, à l'heure de la place, du dernier cours publié ; null sans cours publié. */
function dateDuDernierCours(json: ReponseYahooIndice): string | null {
  const meta = json.chart?.result?.[0]?.meta;
  const prix = meta?.regularMarketPrice;
  const temps = meta?.regularMarketTime;
  if (typeof prix !== 'number' || !Number.isFinite(prix) || prix <= 0 || typeof temps !== 'number') return null;
  return new Date((temps + (meta?.gmtoffset ?? 0)) * 1000).toISOString().slice(0, 10);
}

/** Les clôtures du mois, complétées par le dernier cours publié quand la clôture du jour manque. */
export function serieIndice(json: ReponseYahooIndice): PointDeCours[] {
  const serie = pointsYahoo(json);
  const date = dateDuDernierCours(json);
  const prix = json.chart?.result?.[0]?.meta?.regularMarketPrice;
  if (date === null || typeof prix !== 'number') return serie;
  const dernier = serie.at(-1);
  if (!dernier || date > dernier.date) return [...serie, { date, valeur: prix }];
  if (date === dernier.date) return [...serie.slice(0, -1), { date, valeur: prix }];
  return serie;
}

/** Une série d'indice et la variation de son dernier point depuis la séance précédente. */
export interface LectureIndice {
  points: PointDeCours[];
  variation: number | null;
}

/**
 * La variation du dernier point, celle que publie Yahoo quand ce point est son
 * dernier cours ; sinon, l'écart entre les deux derniers points. Yahoo laisse
 * parfois vide la clôture de la veille à Tokyo ou à Shanghai : les deux
 * derniers points couvraient alors deux séances. Le 23/12/2026, le Nikkei
 * affichait −1,96 % depuis le 21 décembre au lieu de −1,28 % depuis le 22.
 */
export function lectureIndice(json: ReponseYahooIndice): LectureIndice {
  const points = serieIndice(json);
  const meta = json.chart?.result?.[0]?.meta;
  const publiee = meta?.regularMarketChangePercent;
  const dernier = points.at(-1);
  const finitSurLeDernierCours = dernier !== undefined && dernier.date === dateDuDernierCours(json) && dernier.valeur === meta?.regularMarketPrice;
  return {
    points,
    variation: finitSurLeDernierCours && typeof publiee === 'number' && Number.isFinite(publiee) ? publiee : variationPourcent(points),
  };
}

/** Un indice et l'heure de sa lecture, gardés en cache une heure. */
function serieYahooIndice(symbole: string) {
  // v2 : la valeur gardée porte l'heure de sa lecture et la variation publiée.
  const enCache = unstable_cache(
    async (): Promise<Lecture<LectureIndice>> => {
      const reponse = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbole)}?range=1mo&interval=1d`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(DELAI_MS),
        cache: 'no-store',
      });
      if (!reponse.ok) throw new Error(`Yahoo ${symbole} : réponse ${reponse.status}`);
      const lecture = lectureIndice((await reponse.json()) as ReponseYahooIndice);
      if (lecture.points.length < 2) throw new Error(`Yahoo ${symbole} : série trop courte`);
      return { valeur: lecture, lueLe: Date.now() };
    },
    [`bourses-monde-${symbole}-v2`],
    { revalidate: 3600, tags: ['cours-du-jour'] },
  );
  return async (): Promise<LectureIndice> => valeurDeLecture(`bourses-monde, Yahoo ${symbole}`, await enCache());
}

export interface LigneIndice {
  libelle: string;
  lieu: string;
  /** La Bourse où se fixe l'indice : le S&P 500 et le Nasdaq ont les mêmes séances. */
  place: string;
  valeur: number;
  /** Variation en % depuis la séance précédente. */
  variation: number | null;
  date: string;
  /** Le dernier mois de l'indice, pour sa petite courbe (page Bourse, 04/12/2026). */
  serie: PointDeCours[];
}

/**
 * Les lignes du volet, dans l'ordre choisi ; une série absente ou trop ancienne
 * retire sa ligne. `variations` : la variation de chaque dernier point quand la
 * source la donne ; sinon, l'écart entre les deux derniers points.
 */
export function lignesBourses(
  series: ReadonlyArray<PointDeCours[] | null>,
  aujourdhui: Date,
  variations: ReadonlyArray<number | null> = [],
): LigneIndice[] {
  const lignes: LigneIndice[] = [];
  INDICES_MONDE.forEach((indice, index) => {
    const serie = series[index];
    const dernier = serie?.at(-1);
    if (!serie || !dernier || ageEnJours(dernier.date, aujourdhui) > AGE_MAX_JOURS) return;
    lignes.push({
      libelle: indice.libelle,
      lieu: indice.lieu,
      place: indice.place,
      valeur: dernier.valeur,
      variation: variations[index] ?? variationPourcent(serie),
      date: dernier.date,
      serie: dernierMois(serie),
    });
  });
  return lignes;
}

/**
 * Deux indices d'une même place ont les mêmes séances : celui qui s'arrête à
 * une séance plus ancienne que l'autre n'a pas pu être relu. Le volet retire
 * sa ligne plutôt que de mettre côte à côte deux jours d'une même Bourse (le
 * 23/12/2026, le S&P 500 « au 21 décembre » à côté du Nasdaq au 22).
 */
export function sansLigneEnRetard(lignes: LigneIndice[]): LigneIndice[] {
  const derniereSeance = new Map<string, string>();
  for (const ligne of lignes) {
    const connue = derniereSeance.get(ligne.place);
    if (!connue || ligne.date > connue) derniereSeance.set(ligne.place, ligne.date);
  }
  return lignes.filter((ligne) => ligne.date >= derniereSeance.get(ligne.place)!);
}

const SERIES = INDICES_MONDE.map((indice) => serieYahooIndice(indice.symbole));

export async function lireBoursesMonde(aujourdhui = new Date()): Promise<LigneIndice[]> {
  const lectures = await Promise.all(
    SERIES.map((lire) =>
      lire().catch((erreur: unknown) => {
        console.error('[bourses-monde]', erreur instanceof Error ? erreur.message : erreur);
        return null;
      }),
    ),
  );
  return lignesBourses(
    lectures.map((l) => l?.points ?? null),
    aujourdhui,
    lectures.map((l) => l?.variation ?? null),
  );
}
