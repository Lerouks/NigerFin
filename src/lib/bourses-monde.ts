import { unstable_cache } from 'next/cache';
import { ageEnJours, dernierMois, pointsYahoo, variationPourcent, type PointDeCours } from '@/lib/cours-du-jour';

/**
 * « Les Bourses du monde », volet replié de la page Finance (03/12/2026). Les
 * cinq indices choisis par Raouf (« juste sp euro stoxk shangai et japon et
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
  { symbole: '^GSPC', libelle: 'S&P 500', lieu: 'New York' },
  // Sous « Nasdaq », ce qui le distingue du S&P 500, déjà à New York : la
  // technologie (« ok » de Raouf, 05/12/2026). « New York, technologie » ne
  // tient pas sur une ligne à 360 px.
  { symbole: '^IXIC', libelle: 'Nasdaq', lieu: 'technologie' },
  { symbole: '^STOXX50E', libelle: 'Euro Stoxx 50', lieu: 'zone euro' },
  { symbole: '000001.SS', libelle: 'Shanghai', lieu: 'Chine' },
  { symbole: '^N225', libelle: 'Nikkei 225', lieu: 'Tokyo' },
] as const;

/** Au-delà, un cours n'est plus d'actualité : sa ligne disparaît. */
const AGE_MAX_JOURS = 10;
const DELAI_MS = 8000;

interface ReponseYahooIndice {
  chart?: {
    result?: Array<{
      meta?: { gmtoffset?: number; regularMarketPrice?: number; regularMarketTime?: number };
      timestamp?: number[];
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }>;
  };
}

/** Les clôtures du mois, complétées par le dernier cours publié quand la clôture du jour manque. */
export function serieIndice(json: ReponseYahooIndice): PointDeCours[] {
  const serie = pointsYahoo(json);
  const meta = json.chart?.result?.[0]?.meta;
  const prix = meta?.regularMarketPrice;
  const temps = meta?.regularMarketTime;
  if (typeof prix !== 'number' || !Number.isFinite(prix) || prix <= 0 || typeof temps !== 'number') return serie;
  const date = new Date((temps + (meta?.gmtoffset ?? 0)) * 1000).toISOString().slice(0, 10);
  const dernier = serie.at(-1);
  if (!dernier || date > dernier.date) return [...serie, { date, valeur: prix }];
  if (date === dernier.date) return [...serie.slice(0, -1), { date, valeur: prix }];
  return serie;
}

function serieYahooIndice(symbole: string) {
  return unstable_cache(
    async (): Promise<PointDeCours[]> => {
      const reponse = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbole)}?range=1mo&interval=1d`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(DELAI_MS),
        cache: 'no-store',
      });
      if (!reponse.ok) throw new Error(`Yahoo ${symbole} : réponse ${reponse.status}`);
      const serie = serieIndice((await reponse.json()) as ReponseYahooIndice);
      if (serie.length < 2) throw new Error(`Yahoo ${symbole} : série trop courte`);
      return serie;
    },
    [`bourses-monde-${symbole}-v1`],
    { revalidate: 3600, tags: ['cours-du-jour'] },
  );
}

export interface LigneIndice {
  libelle: string;
  lieu: string;
  valeur: number;
  /** Variation en % depuis la séance précédente. */
  variation: number | null;
  date: string;
  /** Le dernier mois de l'indice, pour sa petite courbe (page Bourse, 04/12/2026). */
  serie: PointDeCours[];
}

/** Les lignes du volet, dans l'ordre choisi ; une série absente ou trop ancienne retire sa ligne. */
export function lignesBourses(series: ReadonlyArray<PointDeCours[] | null>, aujourdhui: Date): LigneIndice[] {
  const lignes: LigneIndice[] = [];
  INDICES_MONDE.forEach((indice, index) => {
    const serie = series[index];
    const dernier = serie?.at(-1);
    if (!serie || !dernier || ageEnJours(dernier.date, aujourdhui) > AGE_MAX_JOURS) return;
    lignes.push({
      libelle: indice.libelle,
      lieu: indice.lieu,
      valeur: dernier.valeur,
      variation: variationPourcent(serie),
      date: dernier.date,
      serie: dernierMois(serie),
    });
  });
  return lignes;
}

const SERIES = INDICES_MONDE.map((indice) => serieYahooIndice(indice.symbole));

export async function lireBoursesMonde(aujourdhui = new Date()): Promise<LigneIndice[]> {
  const series = await Promise.all(
    SERIES.map((lire) =>
      lire().catch((erreur: unknown) => {
        console.error('[bourses-monde]', erreur instanceof Error ? erreur.message : erreur);
        return null;
      }),
    ),
  );
  return lignesBourses(series, aujourdhui);
}
