import { describe, it, expect, vi } from 'vitest';

// Le cache de Next n'existe pas hors du serveur : la lecture passe tout droit.
vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));

import { INDICES_MONDE, lignesBourses, serieIndice } from '@/lib/bourses-monde';

/**
 * « LES BOURSES DU MONDE » (volet de Finance, 03/12/2026)
 *
 * Les cinq indices choisis par le propriétaire, dans son ordre ; une série absente ou de
 * plus de dix jours retire sa ligne ; la variation compare les deux dernières
 * séances.
 */

const AUJOURDHUI = new Date('2026-12-03T15:00:00Z');
const serie = (...points: Array<[string, number]>) => points.map(([date, valeur]) => ({ date, valeur }));

describe('Les Bourses du monde', () => {
  it('les cinq indices choisis, dans l’ordre : S&P 500, Nasdaq, Euro Stoxx 50, Shanghai, Nikkei 225', () => {
    expect(INDICES_MONDE.map((i) => i.libelle)).toEqual(['S&P 500', 'Nasdaq', 'Euro Stoxx 50', 'Shanghai', 'Nikkei 225']);
    expect(INDICES_MONDE.map((i) => i.symbole)).toEqual(['^GSPC', '^IXIC', '^STOXX50E', '000001.SS', '^N225']);
  });

  it('une ligne par indice, avec la dernière valeur et la variation depuis la séance précédente', () => {
    const lignes = lignesBourses(
      [
        serie(['2026-12-01', 7404.22], ['2026-12-02', 7401.26]),
        serie(['2026-12-01', 24800], ['2026-12-02', 24689.01]),
        serie(['2026-12-02', 6210.5], ['2026-12-03', 6183.42]),
        serie(['2026-12-02', 3667.7], ['2026-12-03', 3664.02]),
        serie(['2026-12-02', 60640], ['2026-12-03', 61609.9]),
      ],
      AUJOURDHUI,
    );
    expect(lignes.map((l) => l.libelle)).toEqual(['S&P 500', 'Nasdaq', 'Euro Stoxx 50', 'Shanghai', 'Nikkei 225']);
    expect(lignes[0]).toMatchObject({ lieu: 'New York', valeur: 7401.26, date: '2026-12-02' });
    expect(lignes[0]!.variation).toBeCloseTo(((7401.26 - 7404.22) / 7404.22) * 100, 6);
  });

  it('Shanghai, séance finie mais clôture du jour vide chez Yahoo : on prend son dernier cours publié, à sa date', () => {
    // Réponse réelle du 03/12/2026 vers 17 h (UTC) : clôture du 3 décembre à null, cours de 15 h à 3 664,021.
    const heure = (iso: string) => Date.parse(iso) / 1000;
    const json = {
      chart: {
        result: [
          {
            meta: { gmtoffset: 28800, regularMarketPrice: 3664.021, regularMarketTime: heure('2026-12-03T07:00:00Z') },
            timestamp: [heure('2026-12-01T01:30:00Z'), heure('2026-12-02T01:30:00Z'), heure('2026-12-03T01:30:00Z')],
            indicators: { quote: [{ close: [3653.22, 3667.75, null] }] },
          },
        ],
      },
    };
    expect(serieIndice(json).slice(-2)).toEqual([
      { date: '2026-12-02', valeur: 3667.75 },
      { date: '2026-12-03', valeur: 3664.021 },
    ]);
    // Sans cours publié, la série reste celle des clôtures.
    expect(serieIndice({ chart: { result: [{ ...json.chart.result[0]!, meta: { gmtoffset: 28800 } }] } }).at(-1)).toEqual({ date: '2026-12-02', valeur: 3667.75 });
  });

  it('une source en panne ou un cours de plus de dix jours retire la ligne, jamais un chiffre inventé', () => {
    const lignes = lignesBourses(
      [null, serie(['2026-11-20', 24000], ['2026-11-21', 24100]), serie(['2026-12-02', 6210.5], ['2026-12-03', 6183.42]), null, null],
      AUJOURDHUI,
    );
    expect(lignes.map((l) => l.libelle)).toEqual(['Euro Stoxx 50']);
    expect(lignesBourses([null, null, null, null, null], AUJOURDHUI)).toEqual([]);
  });
});
