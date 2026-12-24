import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));

import { AGE_MAX_LECTURE_MS, cloturesDefinitives, valeurDeLecture } from '@/lib/cours-du-jour';

/**
 * L'or et le Brent : un même jour, un même cours sur toutes les pages
 * (23/12/2026). La barre du jour de Yahoo suit le marché jusqu'à la fin de la
 * séance : l'accueil et la page Bourse, préparés à quelques heures d'écart,
 * donnaient deux cours « du 22 décembre ». Seules les séances finies comptent.
 */

const sec = (iso: string) => Date.parse(iso) / 1000;
const ms = (iso: string) => Date.parse(iso);

/** Une réponse Yahoo du Brent (heure de New York, barres datées à minuit). */
function brent(closes: number[], seance?: { start: string; end: string }) {
  return {
    chart: {
      result: [
        {
          meta: {
            gmtoffset: -18000,
            ...(seance ? { currentTradingPeriod: { regular: { start: sec(seance.start), end: sec(seance.end) } } } : {}),
          },
          timestamp: [sec('2026-12-21T05:00:00Z'), sec('2026-12-22T05:00:00Z'), sec('2026-12-23T05:00:00Z')].slice(0, closes.length),
          indicators: { quote: [{ close: closes }] },
        },
      ],
    },
  };
}

describe('Les clôtures définitives de l’or et du Brent', () => {
  const SEANCE_DU_22 = { start: '2026-12-22T05:00:00Z', end: '2026-12-23T04:59:00Z' };
  const SEANCE_DU_23 = { start: '2026-12-23T05:00:00Z', end: '2026-12-24T04:59:00Z' };

  it('retire la barre de la séance encore ouverte', () => {
    const points = cloturesDefinitives(brent([90.61, 93.9, 90.54], SEANCE_DU_23), ms('2026-12-23T05:35:00Z'));
    expect(points).toEqual([
      { date: '2026-12-21', valeur: 90.61 },
      { date: '2026-12-22', valeur: 93.9 },
    ]);
  });

  it('deux lectures du même jour, à quelques heures d’écart, donnent le même cours pour la même date', () => {
    // 23 h puis 3 h (UTC) : la barre du 22 bouge encore (91,33 puis 90,71 dollars).
    const tot = cloturesDefinitives(brent([90.61, 91.33], SEANCE_DU_22), ms('2026-12-22T23:00:00Z'));
    const tard = cloturesDefinitives(brent([90.61, 90.71], SEANCE_DU_22), ms('2026-12-23T03:00:00Z'));
    expect(tot.at(-1)).toEqual({ date: '2026-12-21', valeur: 90.61 });
    expect(tard.at(-1)).toEqual(tot.at(-1));
  });

  it('garde la barre d’une séance finie', () => {
    const points = cloturesDefinitives(brent([90.61, 93.9, 88.63], SEANCE_DU_23), ms('2026-12-24T05:10:00Z'));
    expect(points.at(-1)).toEqual({ date: '2026-12-23', valeur: 88.63 });
  });

  it('sans la séance dans la réponse, une barre de moins de 24 heures est tenue pour ouverte', () => {
    expect(cloturesDefinitives(brent([90.61, 93.9, 90.54]), ms('2026-12-23T05:35:00Z')).at(-1)!.date).toBe('2026-12-22');
    expect(cloturesDefinitives(brent([90.61, 93.9, 90.54]), ms('2026-12-24T05:01:00Z')).at(-1)!.date).toBe('2026-12-23');
  });

  it('une réponse vide ne donne aucun point', () => {
    expect(cloturesDefinitives({}, ms('2026-12-23T05:35:00Z'))).toEqual([]);
  });
});

describe('Une lecture gardée en cache trop longtemps est signalée, jamais inventée', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rend la valeur gardée, et écrit son âge au journal au-delà de deux heures', () => {
    const journal = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const maintenant = ms('2026-12-23T05:25:00Z');
    expect(valeurDeLecture('essai', { valeur: [1, 2], lueLe: maintenant - 3 * 3_600_000 }, maintenant)).toEqual([1, 2]);
    expect(journal).toHaveBeenCalledTimes(1);
    expect(String(journal.mock.calls[0]![0])).toContain('180 min');
  });

  it('se tait pour une lecture récente', () => {
    const journal = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const maintenant = ms('2026-12-23T05:25:00Z');
    expect(valeurDeLecture('essai', { valeur: 'ok', lueLe: maintenant - AGE_MAX_LECTURE_MS }, maintenant)).toBe('ok');
    expect(journal).not.toHaveBeenCalled();
  });
});
