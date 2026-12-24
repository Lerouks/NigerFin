import { describe, expect, it } from 'vitest';
import { compute } from '@/components/tools/SimulateurSalaire';

/**
 * Calcul du salaire verrouillé sur des valeurs refaites à la main (CGI 2026).
 * - art. 143 a) : seule la retenue pour la retraite (CNSS) se déduit, 6 % du brut au plus ;
 *   l'INAM ne réduit pas la base (le simulateur la déduisait jusqu'au 01/12/2026).
 * - art. 143 d) : abattement de 13 % pour frais professionnels.
 * - art. 148 et 149 : l'abattement pour charges de famille réduit le revenu, pas l'impôt.
 * - art. 145 : base arrondie au millier inférieur ; art. 624, 5) : impôt à la dizaine.
 * - CNSS réglée d'office à 5,25 % (salarié) et 16,40 % (employeur), modifiable (accord du propriétaire, 01/12/2026).
 */
describe('simulateur de salaire', () => {
  it.each([
    // brut, CNSS, INAM, base arrondie, ITS, net
    [100_000, 5_250, 2_500, 82_000, 2_670, 89_580],
    [300_000, 15_750, 7_500, 247_000, 34_500, 242_250],
    [1_000_000, 26_250, 25_000, 847_000, 223_730, 725_020],
  ])('%i FCFA brut, sans charge de famille', (brut, cnss, inam, base, its, net) => {
    const c = compute(brut, 0);
    expect([c.cnssSal, c.inamSal, c.baseITS, c.its, c.salaireNet]).toEqual([cnss, inam, base, its, net]);
    expect(c.salaireNet + c.cnssSal + c.inamSal + c.its).toBe(brut);
  });

  it('la première tranche compte 25 000 FCFA, et les tranches refont la base', () => {
    const c = compute(300_000, 0);
    const actives = c.itsDetails.filter((t) => t.active);
    expect(actives.map((t) => t.taxable)).toEqual([25_000, 25_000, 50_000, 50_000, 97_000]);
    expect(actives.reduce((s, t) => s + t.taxable, 0)).toBe(c.baseITS);
  });

  it('charges de famille : abattement sur le revenu, gain mesuré sur l’ITS', () => {
    expect([1, 2, 7].map((n) => compute(300_000, n).its)).toEqual([30_000, 27_000, 16_000]);
    const deux = compute(300_000, 2);
    expect([deux.baseITS, deux.economieCharges, deux.salaireNet]).toEqual([217_000, 7_500, 249_750]);
    const c = compute(123_457, 1);
    expect([c.cnssSal, c.inamSal, c.retenueRetraite, c.baseITS, c.its, c.itsSansCharges]).toEqual([6_481, 3_086, 6_481, 94_000, 3_390, 3_880]);
    expect(c.salaireNet).toBe(123_457 - 6_481 - 3_086 - 3_390);
  });

  it('taux de la CNSS saisis par l’abonné, et plafond de 6 % de la retenue déductible', () => {
    const ancien = compute(300_000, 0, { salarie: 0.036, employeur: 0.164 });
    expect([ancien.cnssSal, ancien.its, ancien.salaireNet]).toEqual([10_800, 35_500, 246_200]);
    const haut = compute(300_000, 0, { salarie: 0.08, employeur: 0.164 });
    expect([haut.cnssSal, haut.retenueRetraite, haut.baseITS, haut.its, haut.salaireNet]).toEqual([24_000, 18_000, 245_000, 34_000, 234_500]);
  });

  it('employeur : CNSS à 16,40 % d’office, charges au franc', () => {
    const c = compute(300_000, 0);
    expect([c.cnssPat, c.inamPat, c.chargesPat, c.coutTotal]).toEqual([49_200, 22_500, 71_700, 371_700]);
    expect(compute(300_000, 0, { salarie: 0.0525, employeur: 0.159 }).cnssPat).toBe(47_700);
  });
});
