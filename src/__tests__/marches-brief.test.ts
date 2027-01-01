import { describe, it, expect, vi } from 'vitest';

// Le cache de Next n'existe pas hors du serveur : la lecture passe tout droit.
vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));

import { calculerMarches, clotureAu, jourDesClotures, noteDesMarches, type SeriesDuBrief } from '@/lib/newsletter/marches-brief';

/**
 * LES MARCHÉS DU BRIEF NFI (14/12/2026)
 *
 * Le bouton de l'éditeur remplit les cases avec les cours du site : la clôture de la veille
 * du départ (vendredi pour un lundi) et la variation sur une semaine. Jamais un chiffre trop ancien,
 * jamais une case remplie sans source. Six cases depuis le 19/12/2026 : l'or et le
 * pétrole rejoignent la BRVM, BOA Niger, le S&P 500 et le dollar.
 */

const serie = (...points: Array<[string, number]>) => points.map(([date, valeur]) => ({ date, valeur }));
const LUNDI = new Date('2026-12-14T07:00:00Z');
const SEMAINE: SeriesDuBrief = {
  brvm: serie(['2026-12-03', 489.1], ['2026-12-04', 488.53], ['2026-12-07', 487.2], ['2026-12-10', 484.0], ['2026-12-11', 483.06]),
  boan: serie(['2026-12-04', 4400], ['2026-12-09', 4450], ['2026-12-11', 4480]),
  sp500: serie(['2026-12-04', 7297.07], ['2026-12-10', 7101.4], ['2026-12-11', 7066.17]),
  dollar: serie(['2026-12-04', 607.31], ['2026-12-11', 606.24]),
  or: serie(['2026-12-04', 73871], ['2026-12-11', 72969]),
  brent: serie(['2026-12-04', 91.63], ['2026-12-09', 89.1], ['2026-12-11', 84.77]),
  sourceDollar: 'BCE',
};

describe('Le jour des clôtures', () => {
  const vendredi = { date: '2026-12-11', attendue: null };

  it('est vendredi pour le numéro du lundi, préparé le samedi, le dimanche ou le matin même', () => {
    for (const jour of ['2026-12-12T10:00:00Z', '2026-12-13T23:00:00Z', '2026-12-14T06:00:00Z']) {
      expect(jourDesClotures(new Date(jour), '2026-12-14'), jour).toEqual(vendredi);
    }
    expect(jourDesClotures(LUNDI)).toEqual(vendredi);
  });

  it('est la veille pour un numéro d’un autre jour, jamais le vendredi d’avant', () => {
    expect(jourDesClotures(new Date('2026-12-17T06:00:00Z'), '2026-12-17')).toEqual({ date: '2026-12-16', attendue: null });
    expect(calculerMarches(SEMAINE, new Date('2026-12-11T06:00:00Z'), '2026-12-11').note).toMatch(/^Clôtures du jeudi 10 décembre /);
  });

  it('dit le jour qui manque encore quand le numéro est préparé trop tôt', () => {
    expect(jourDesClotures(new Date('2026-12-11T20:00:00Z'), '2026-12-14')).toEqual({ date: '2026-12-10', attendue: '2026-12-11' });
    const m = calculerMarches(SEMAINE, new Date('2026-12-11T20:00:00Z'), '2026-12-14');
    expect([m.date, m.jour, m.attendue]).toEqual(['2026-12-10', 'jeudi 10 décembre', 'vendredi 11 décembre']);
    expect(calculerMarches(SEMAINE, LUNDI, '2026-12-14').attendue).toBeNull();
  });

  it('reste celui du départ quand on rouvre un ancien numéro', () => {
    expect(jourDesClotures(new Date('2026-12-30T10:00:00Z'), '2026-12-14')).toEqual(vendredi);
  });

  it('se contente de la veille quand le vendredi n’a pas eu de séance, jamais d’un cours plus vieux', () => {
    const s = serie(['2026-12-21', 10], ['2026-12-24', 12]);
    expect(clotureAu(s, '2026-12-25')).toEqual({ date: '2026-12-24', valeur: 12 });
    expect(clotureAu(serie(['2026-12-07', 10]), '2026-12-11')).toBeNull();
  });
});

describe('Les six cases', () => {
  it('donnent la clôture du vendredi et la variation sur une semaine, écrites à la française', () => {
    const m = calculerMarches(SEMAINE, LUNDI);
    expect(m.date).toBe('2026-12-11');
    expect(m.tuiles.map((t) => [t.nom, t.valeur, t.variation])).toEqual([
      ['BRVM Composite', '483,06', -1.12],
      ['BOA Niger', '4 480', 1.82],
      ['S&P 500', '7 066,17', -3.16],
      ['Dollar', '606,24', -0.18],
      ['Or', '72 969', -1.22],
      ['Pétrole', '84,77', -7.49],
    ]);
    expect(m.tuiles[0]!.sous).toBe('Bourse d’Abidjan');
    expect(m.tuiles[4]!.sous).toBe('le gramme, en FCFA');
    expect(m.tuiles[5]!.sous).toBe('le baril, en dollars');
    expect(m.note).toBe('Clôtures du vendredi 11 décembre et variation sur une semaine. Sources : BRVM, S&P Dow Jones Indices, BCE, COMEX et NYMEX.');
    expect(m.manquants).toEqual([]);
  });

  it('laissent vide une case sans cours fiable, et ne citent pas sa source', () => {
    const m = calculerMarches({ ...SEMAINE, sp500: null, dollar: serie(['2026-11-20', 600]), or: null, brent: null }, LUNDI);
    expect(m.tuiles[2]).toMatchObject({ nom: 'S&P 500', valeur: '', variation: null });
    expect(m.tuiles[3]).toMatchObject({ nom: 'Dollar', valeur: '', variation: null });
    expect(m.manquants).toEqual(['S&P 500', 'Dollar', 'Or', 'Pétrole']);
    expect(m.note).toBe('Clôtures du vendredi 11 décembre et variation sur une semaine. Sources : BRVM.');
  });

  it('montrent le chiffre sans pastille quand la semaine d’avant manque', () => {
    const m = calculerMarches({ ...SEMAINE, boan: serie(['2026-12-11', 4480]) }, LUNDI);
    expect(m.tuiles[1]).toMatchObject({ valeur: '4 480', variation: null });
    expect(m.sansVariation).toEqual(['BOA Niger']);
  });

  it('disent la date réelle quand une place était fermée le vendredi', () => {
    const m = calculerMarches({ ...SEMAINE, sp500: serie(['2026-12-04', 7297.07], ['2026-12-10', 7101.4]) }, LUNDI);
    expect(m.tuiles[2]!.valeur).toBe('7 101,40');
    expect(m.note).toBe('Clôtures du vendredi 11 décembre (jeudi 10 décembre pour le S&P 500) et variation sur une semaine. Sources : BRVM, S&P Dow Jones Indices, BCE, COMEX et NYMEX.');
  });

  it('prennent la veille de Noël pour le numéro du 28 décembre', () => {
    expect(noteDesMarches([{ date: '2026-12-24', dit: 'la BRVM' }, { date: '2026-12-24', dit: 'le dollar' }], ['BRVM', 'BCEAO']))
      .toBe('Clôtures du jeudi 24 décembre et variation sur une semaine. Sources : BRVM et BCEAO.');
  });

  it('ne disent rien quand aucun cours n’est trouvé', () => {
    const m = calculerMarches({ brvm: null, boan: null, sp500: null, dollar: null, or: null, brent: null, sourceDollar: null }, LUNDI);
    expect(m.note).toBe('');
    expect(m.tuiles.every((t) => t.valeur === '')).toBe(true);
  });
});
