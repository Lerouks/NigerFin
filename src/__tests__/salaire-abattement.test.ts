import { describe, expect, it } from 'vitest';
import { compute } from '@/components/tools/SimulateurSalaire';

/**
 * Abattement pour frais professionnels de 13 % (article 143 d) du Code général
 * des impôts 2026). Le simulateur appliquait 20 % jusqu'au 01/12/2026 et sous-estimait
 * l'ITS. Ces trois salaires verrouillent le calcul, sans charge de famille.
 */
describe('simulateur de salaire : abattement de 13 % pour frais professionnels', () => {
  it.each([
    [100_000, 2_652, 91_248],
    [300_000, 34_020, 247_680],
    [1_000_000, 218_830, 738_170],
  ])('%i F CFA brut : ITS %i, net %i', (brut, its, net) => {
    const c = compute(brut, 0);
    expect(Math.round(c.abattement)).toBe(Math.round(c.netRetenues * 0.13));
    expect(Math.round(c.its)).toBe(its);
    expect(Math.round(c.salaireNet)).toBe(net);
  });
});
