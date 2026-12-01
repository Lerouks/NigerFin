import { describe, expect, it } from 'vitest';
import { compute } from '@/components/tools/SimulateurSalaire';

/**
 * Calcul du salaire verrouillé sur des valeurs faites à la main.
 * - Abattement pour frais professionnels de 13 % (CGI 2026, art. 143 d) ; 20 % jusqu'au 01/12/2026.
 * - Depuis le 01/12/2026, avec l'accord de Raouf : base de l'ITS arrondie au millier de francs
 *   inférieur (art. 145), impôt arrondi à la dizaine la plus proche (art. 624, 5), retenues au
 *   franc, et chaque tranche du barème (art. 150) comptée de son minimum à son maximum.
 */
describe('simulateur de salaire', () => {
  it.each([
    // brut, CNSS, INAM, base arrondie, ITS, net
    [100_000, 3_600, 2_500, 81_000, 2_610, 91_290],
    [300_000, 10_800, 7_500, 245_000, 34_000, 247_700],
    [1_000_000, 18_000, 25_000, 832_000, 218_630, 738_370],
  ])('%i FCFA brut, sans charge de famille', (brut, cnss, inam, base, its, net) => {
    const c = compute(brut, 0);
    expect(c.abattement).toBeCloseTo(c.netRetenues * 0.13, 6);
    expect([c.cnssSal, c.inamSal, c.baseITS, c.its, c.salaireNet]).toEqual([cnss, inam, base, its, net]);
    expect(c.salaireNet + c.cnssSal + c.inamSal + c.its).toBe(brut);
  });

  it('la première tranche compte 25 000 FCFA, et les tranches refont la base', () => {
    const c = compute(300_000, 0);
    const actives = c.itsDetails.filter((t) => t.active);
    expect(actives.map((t) => t.taxable)).toEqual([25_000, 25_000, 50_000, 50_000, 95_000]);
    expect(actives.reduce((s, t) => s + t.taxable, 0)).toBe(c.baseITS);
  });

  it('charges de famille : impôt à la dizaine, abattement égal à la différence affichée', () => {
    expect([1, 2, 7].map((n) => compute(300_000, n).its)).toEqual([31_620, 29_920, 23_800]);
    const c = compute(123_457, 1);
    expect([c.cnssSal, c.inamSal, c.baseITS, c.itsBrut, c.its]).toEqual([4_444, 3_086, 100_000, 3_750, 3_490]);
    expect(c.itsBrut - c.abattementCharges).toBe(c.its);
    expect(c.salaireNet).toBe(123_457 - 4_444 - 3_086 - 3_490);
  });

  it('employeur : charges au franc', () => {
    const c = compute(300_000, 0);
    expect([c.cnssPat, c.inamPat, c.chargesPat, c.coutTotal]).toEqual([49_200, 22_500, 71_700, 371_700]);
  });
});
