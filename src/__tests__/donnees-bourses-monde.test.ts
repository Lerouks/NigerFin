import { describe, it, expect, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));

import { lectureIndice, lignesBourses, sansLigneEnRetard, type LigneIndice } from '@/lib/bourses-monde';

/**
 * Bourses du monde, relevé du 23/12/2026 : le S&P 500 « au 21 décembre » à côté
 * du Nasdaq au 22, et un Nikkei à −1,96 % calculé sur deux séances quand Yahoo
 * laissait vide la clôture de la veille.
 */

const sec = (iso: string) => Date.parse(iso) / 1000;

describe('La variation d’un indice sur une séance', () => {
  // Réponse du Nikkei 225 le 23/12/2026 vers 5 h 30 (UTC) : la clôture du 22 est vide.
  const nikkei = {
    chart: {
      result: [
        {
          meta: { gmtoffset: 32400, regularMarketPrice: 60234.57, regularMarketTime: sec('2026-12-23T05:30:30Z'), regularMarketChangePercent: -1.277 },
          timestamp: [sec('2026-12-21T00:00:00Z'), sec('2026-12-22T00:00:00Z'), sec('2026-12-23T00:00:00Z')],
          indicators: { quote: [{ close: [61438.76, null, 60234.57] }] },
        },
      ],
    },
  };

  it('prend la variation publiée depuis la séance précédente, pas l’écart sur deux séances', () => {
    const lecture = lectureIndice(nikkei);
    expect(lecture.points.at(-1)).toEqual({ date: '2026-12-23', valeur: 60234.57 });
    expect(lecture.variation).toBe(-1.277);
  });

  it('sans variation publiée, compare les deux derniers points', () => {
    const { regularMarketChangePercent: _ignoree, ...meta } = nikkei.chart.result[0]!.meta;
    const lecture = lectureIndice({ chart: { result: [{ ...nikkei.chart.result[0]!, meta }] } });
    expect(lecture.variation).toBeCloseTo(((60234.57 - 61438.76) / 61438.76) * 100, 6);
  });

  it('chaque ligne garde sa place, et la variation donnée l’emporte sur le calcul', () => {
    const serie = [
      { date: '2026-12-21', valeur: 61438.76 },
      { date: '2026-12-23', valeur: 60234.57 },
    ];
    const lignes = lignesBourses([null, null, null, null, serie], new Date('2026-12-23T06:00:00Z'), [null, null, null, null, -1.277]);
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ libelle: 'Nikkei 225', place: 'Tokyo', variation: -1.277 });
  });
});

describe('Deux indices d’une même place montrent la même séance', () => {
  const ligne = (libelle: string, place: string, date: string): LigneIndice => ({
    libelle,
    lieu: place,
    place,
    valeur: 100,
    variation: 0.5,
    date,
    serie: [],
  });

  it('retire le S&P 500 resté au 21 décembre quand le Nasdaq est au 22', () => {
    const lignes = sansLigneEnRetard([
      ligne('S&P 500', 'New York', '2026-12-21'),
      ligne('Nasdaq', 'New York', '2026-12-22'),
      ligne('Euro Stoxx 50', 'zone euro', '2026-12-22'),
      ligne('Shanghai', 'Shanghai', '2026-12-23'),
      ligne('Nikkei 225', 'Tokyo', '2026-12-23'),
    ]);
    expect(lignes.map((l) => l.libelle)).toEqual(['Nasdaq', 'Euro Stoxx 50', 'Shanghai', 'Nikkei 225']);
  });

  it('garde les deux indices de New York à la même date, et des places différentes à leurs propres dates', () => {
    const lignes = sansLigneEnRetard([
      ligne('S&P 500', 'New York', '2026-12-22'),
      ligne('Nasdaq', 'New York', '2026-12-22'),
      ligne('Euro Stoxx 50', 'zone euro', '2026-12-19'),
    ]);
    expect(lignes).toHaveLength(3);
  });
});
