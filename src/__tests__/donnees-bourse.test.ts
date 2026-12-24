import { describe, it, expect } from 'vitest';
import { PERIODES, ecrireMilliardsFcfa, ecrireNombre, periodeCouverte, pointsDeLaPeriode, variationSurLaPeriode } from '@/lib/bourse';
import type { PointDeCours } from '@/lib/cours-du-jour';

/**
 * Page Bourse, relevé du 23/12/2026 : le bouton « 3 mois » partait du
 * 20 octobre, après un trou du 15 septembre au 20 octobre, et donnait sur deux
 * mois une baisse « sur trois mois » ; la séance écrivait « 1,9 milliards ».
 */

const jours = (debut: string, fin: string, valeur: number): PointDeCours[] => {
  const points: PointDeCours[] = [];
  for (let t = Date.parse(debut); t <= Date.parse(fin); t += 86_400_000) {
    points.push({ date: new Date(t).toISOString().slice(0, 10), valeur });
  }
  return points;
};

// L'historique troué de la BRVM Composite, tel que le site le lisait.
const HISTORIQUE: PointDeCours[] = [
  ...jours('2026-08-26', '2026-09-15', 530),
  { date: '2026-10-20', valeur: 524.52 },
  { date: '2026-10-21', valeur: 522.1 },
  { date: '2026-11-02', valeur: 520.4 },
  { date: '2026-11-05', valeur: 515.3 },
  ...jours('2026-11-12', '2026-11-20', 490),
  { date: '2026-11-23', valeur: 476.54 },
  { date: '2026-12-22', valeur: 479.35 },
];

const periode = (cle: string) => PERIODES.find((p) => p.cle === cle)!.jours;

describe('Une période n’est couverte que si son premier point est près de son début', () => {
  it('« 3 mois » reste grisé quand la période ne commence qu’un mois plus tard', () => {
    // Le début de la période tombe le 21 septembre ; son premier point est le 20 octobre.
    expect(pointsDeLaPeriode(HISTORIQUE, periode('trimestre'))[0]!.date).toBe('2026-10-20');
    expect(periodeCouverte(HISTORIQUE, periode('trimestre'))).toBe(false);
  });

  it('« 1 mois » reste juste : du 23 novembre au 22 décembre, +0,59 %', () => {
    expect(periodeCouverte(HISTORIQUE, periode('mois'))).toBe(true);
    const points = pointsDeLaPeriode(HISTORIQUE, periode('mois'));
    expect(points[0]!.date).toBe('2026-11-23');
    expect(variationSurLaPeriode(points)).toBeCloseTo(((479.35 - 476.54) / 476.54) * 100, 6);
  });

  it('« 1 an » reste grisé quand l’historique commence trop tard', () => {
    expect(periodeCouverte(HISTORIQUE, periode('an'))).toBe(false);
  });

  it('un historique continu couvre toujours ses périodes', () => {
    const continu = jours('2026-08-01', '2026-12-22', 500);
    expect(periodeCouverte(continu, periode('mois'))).toBe(true);
    expect(periodeCouverte(continu, periode('trimestre'))).toBe(true);
  });
});

describe('Les milliards de FCFA, au singulier sous deux', () => {
  it('« 1,9 milliard de FCFA », jamais « 1,9 milliards »', () => {
    expect(ecrireMilliardsFcfa(1.9e9)).toBe('1,9\u00a0milliard de\u00a0FCFA');
    expect(ecrireMilliardsFcfa(0.5e9)).toBe('0,5\u00a0milliard de\u00a0FCFA');
  });

  it('au pluriel à partir de deux, une fois arrondi', () => {
    expect(ecrireMilliardsFcfa(2.04e9)).toBe('2,0\u00a0milliards de\u00a0FCFA');
    expect(ecrireMilliardsFcfa(42.3e9)).toBe('42,3\u00a0milliards de\u00a0FCFA');
  });

  it('sans décimale à partir de cent milliards', () => {
    expect(ecrireMilliardsFcfa(18_798e9)).toBe(`${ecrireNombre(18_798, 0)}\u00a0milliards de\u00a0FCFA`);
    expect(ecrireMilliardsFcfa(150e9)).toBe('150\u00a0milliards de\u00a0FCFA');
  });
});
