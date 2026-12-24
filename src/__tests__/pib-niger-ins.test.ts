import { describe, expect, it } from 'vitest';
import { pibAvecChiffreIns, pibParHabitantAvecChiffreIns } from '@/lib/pib-niger-ins';

/**
 * Indices économiques : le PIB 2025 est celui de l'INS (12 354 milliards de
 * francs CFA), pas l'estimation de la Banque mondiale (12 597 milliards).
 * Choix du propriétaire du 05/12/2026 : le site affiche le même PIB partout.
 */
const MILLIARD = 1_000_000_000;

/** Valeur d'une année, en milliards arrondis ; null si l'année manque. */
function milliards(serie: { year: number; value: number | null }[], annee: number): number | null {
  const point = serie.find((p) => p.year === annee);
  return point?.value == null ? null : Math.round(point.value / MILLIARD);
}

const serieBanqueMondiale = [
  { year: 2023, value: 10_281.2 * MILLIARD },
  { year: 2024, value: 11_963.1 * MILLIARD },
  { year: 2025, value: 12_596.5 * MILLIARD },
];

describe('PIB du Niger dans Indices économiques', () => {
  it('remplace 2025 par le chiffre de l’INS et garde les autres années', () => {
    const serie = pibAvecChiffreIns(serieBanqueMondiale);
    expect(serie.map((p) => p.year)).toEqual([2023, 2024, 2025]);
    expect(milliards(serie, 2025)).toBe(12_354);
    expect(milliards(serie, 2023)).toBe(10_281);
    expect(milliards(serie, 2024)).toBe(11_963);
  });

  it('ajoute 2025 quand la Banque mondiale ne l’a pas encore', () => {
    const serie = pibAvecChiffreIns(serieBanqueMondiale.slice(0, 2));
    expect(serie.map((p) => p.year)).toEqual([2023, 2024, 2025]);
    expect(milliards(serie, 2025)).toBe(12_354);
  });

  it('n’invente pas de série quand la Banque mondiale ne répond pas', () => {
    expect(pibAvecChiffreIns([])).toEqual([]);
  });

  it('ne modifie pas la série reçue', () => {
    const copie = serieBanqueMondiale.map((p) => ({ ...p }));
    pibAvecChiffreIns(serieBanqueMondiale);
    expect(serieBanqueMondiale).toEqual(copie);
  });
});

/** Valeur d'une année, arrondie au franc ; null si l'année manque. */
function francs(serie: { year: number; value: number | null }[], annee: number): number | null {
  const point = serie.find((p) => p.year === annee);
  return point?.value == null ? null : Math.round(point.value);
}

// Banque mondiale, lue le 05/12/2026 (NY.GDP.PCAP.CN et SP.POP.TOTL).
const parHabitantBanqueMondiale = [
  { year: 2023, value: 393_014.8 },
  { year: 2024, value: 442_545.16 },
  { year: 2025, value: 451_200.36 },
];
const population = [
  { year: 2024, value: 27_032_412 },
  { year: 2025, value: 27_917_831 },
];

describe('PIB par habitant du Niger dans Indices économiques', () => {
  it('prend en 2025 le PIB de l’INS divisé par la population, et garde les autres années', () => {
    const serie = pibParHabitantAvecChiffreIns(parHabitantBanqueMondiale, population);
    expect(serie.map((p) => p.year)).toEqual([2023, 2024, 2025]);
    expect(francs(serie, 2025)).toBe(442_517);
    expect(francs(serie, 2024)).toBe(442_545);
    expect(francs(serie, 2023)).toBe(393_015);
  });

  it('ajoute 2025 quand la Banque mondiale ne l’a pas encore', () => {
    const serie = pibParHabitantAvecChiffreIns(parHabitantBanqueMondiale.slice(0, 2), population);
    expect(serie.map((p) => p.year)).toEqual([2023, 2024, 2025]);
    expect(francs(serie, 2025)).toBe(442_517);
  });

  it('garde la série de la Banque mondiale sans population pour 2025', () => {
    const serie = pibParHabitantAvecChiffreIns(parHabitantBanqueMondiale, population.slice(0, 1));
    expect(serie).toEqual(parHabitantBanqueMondiale);
  });

  it('n’invente pas de série quand la Banque mondiale ne répond pas', () => {
    expect(pibParHabitantAvecChiffreIns([], population)).toEqual([]);
  });

  it('ne modifie pas les séries reçues', () => {
    const copie = parHabitantBanqueMondiale.map((p) => ({ ...p }));
    pibParHabitantAvecChiffreIns(parHabitantBanqueMondiale, population);
    expect(parHabitantBanqueMondiale).toEqual(copie);
  });
});
