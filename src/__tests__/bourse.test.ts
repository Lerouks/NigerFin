import { describe, it, expect } from 'vitest';
import {
  PERIODES,
  convertirFcfa,
  auJourFr,
  amplitudeCommune,
  dateCourteFr,
  decimalesDesGraduations,
  ecrireMontantFcfa,
  ecrireNombre,
  graduations,
  jourMoisFr,
  lireMontant,
  morceauxSansTrou,
  pasRond,
  periodeCouverte,
  pointsDeLaPeriode,
  variationSurLaPeriode,
} from '@/lib/bourse';

// Les séances relevées par le site depuis le 26/08/2026 (extrait).
const SEANCES = [
  { date: '2026-08-26', valeur: 540.1 },
  { date: '2026-09-04', valeur: 537.74 },
  { date: '2026-09-14', valeur: 555.9 },
  { date: '2026-11-03', valeur: 520.4 },
  { date: '2026-11-27', valeur: 453.34 },
  { date: '2026-12-03', valeur: 485.62 },
];

describe('Le graphique de la BRVM Composite (page Bourse, 04/12/2026)', () => {
  it('trois périodes, dans l’ordre des boutons', () => {
    expect(PERIODES.map((p) => p.libelle)).toEqual(['1 mois', '3 mois', '1 an']);
  });

  it('une période garde les points depuis son début jusqu’à la dernière séance', () => {
    expect(pointsDeLaPeriode(SEANCES, 31).map((p) => p.date)).toEqual(['2026-11-03', '2026-11-27', '2026-12-03']);
    expect(pointsDeLaPeriode(SEANCES, 92).map((p) => p.date)).toEqual(['2026-09-04', '2026-09-14', '2026-11-03', '2026-11-27', '2026-12-03']);
    expect(pointsDeLaPeriode([], 31)).toEqual([]);
  });

  it('un bouton reste grisé tant que l’historique ne couvre pas sa période : « 1 an » jusqu’à fin août 2027', () => {
    expect(periodeCouverte(SEANCES, 31)).toBe(true);
    expect(periodeCouverte(SEANCES, 92)).toBe(true);
    expect(periodeCouverte(SEANCES, 366)).toBe(false);
    // Une semaine de jeu : un historique qui commence le lundi d'après suffit.
    expect(periodeCouverte(SEANCES.slice(1), 92)).toBe(true);
    expect(periodeCouverte(SEANCES.slice(2), 92)).toBe(false);
    expect(periodeCouverte(SEANCES.slice(-1), 31)).toBe(false);
  });

  it('la variation va du premier au dernier point de la période', () => {
    expect(variationSurLaPeriode(pointsDeLaPeriode(SEANCES, 92))).toBeCloseTo(((485.62 - 537.74) / 537.74) * 100, 6);
    expect(variationSurLaPeriode(SEANCES.slice(-1))).toBeNull();
  });

  it('des graduations rondes qui encadrent tous les points', () => {
    expect(pasRond(25.64)).toBe(50);
    expect(pasRond(15)).toBe(20);
    expect(pasRond(0.3)).toBeCloseTo(0.5, 10);
    // Le pas qui laisse le moins de vide, en trois à cinq intervalles (audit du 04/12/2026 : l'axe montait à 600 pour 556).
    expect(graduations(453.34, 555.9)).toEqual([450, 475, 500, 525, 550, 575]);
    expect(graduations(453.34, 520.4)).toEqual([450, 475, 500, 525]);
    expect(graduations(0.42, 1.9)).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(decimalesDesGraduations([0, 0.5, 1])).toBe(1);
    expect(decimalesDesGraduations([450, 475])).toBe(0);
    expect(decimalesDesGraduations([1.25, 1.5])).toBe(2);
    expect(graduations(100, 100)).toEqual([100]);
  });
});

describe('Le convertisseur du franc CFA', () => {
  it('lit un montant tapé avec ou sans espaces', () => {
    expect(lireMontant('100 000')).toBe(100000);
    expect(lireMontant('2 500,5')).toBe(2500.5);
    expect(lireMontant('')).toBeNull();
    expect(lireMontant('abc')).toBeNull();
  });

  it('convertit aux cours de la page, et rien sans cours', () => {
    expect(convertirFcfa(100000, 655.957)).toBeCloseTo(152.45, 2);
    expect(convertirFcfa(100000, 605.85)).toBeCloseTo(165.06, 2);
    expect(convertirFcfa(100000, 43.93 / 100)).toBeCloseTo(227634.87, 2);
    expect(convertirFcfa(100000, null)).toBeNull();
    expect(convertirFcfa(100000, 0)).toBeNull();
    expect(convertirFcfa(null, 605.85)).toBeNull();
  });
});

describe('Les nombres et les dates, les mêmes sur le serveur et dans le navigateur', () => {
  it('écrit les nombres comme Intl en français', () => {
    for (const [valeur, decimales] of [[485.62, 2], [100000, 0], [227635.4, 0], [59944.73, 2], [0.4, 2], [1099.02, 2]] as const) {
      expect(ecrireNombre(valeur, decimales)).toBe(
        new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur),
      );
    }
    expect(ecrireNombre(-9.68, 2)).toBe('−9,68');
    expect(ecrireNombre(-0.001, 2)).toBe('0,00');
  });

  it('écrit les dates courtes à la française, le premier du mois en « 1er »', () => {
    expect(dateCourteFr('2026-09-02')).toBe('2 sept.');
    expect(dateCourteFr('2026-12-01')).toBe('1er déc.');
    expect(dateCourteFr('2026-08-26')).toBe('26 août');
  });

  it('date un cours plus ancien que les autres en un bloc insécable, sans l’année', () => {
    expect(auJourFr('2026-12-03')).toBe('au\u00a03\u00a0décembre');
    expect(auJourFr('2026-12-01')).toBe('au\u00a01er\u00a0décembre');
    expect(auJourFr('2027-02-14')).toBe('au\u00a014\u00a0février');
  });
});

describe('Ce que le graphique et les courbes ne doivent pas faire croire (audit du 04/12/2026)', () => {
  const p = (date: string, valeur: number) => ({ date, valeur });

  it('coupe le tracé là où le relevé manque plus de cinq jours, jamais sur un week-end', () => {
    const serie = [p('2026-09-11', 540), p('2026-09-14', 538), p('2026-09-15', 536), p('2026-10-20', 470), p('2026-10-21', 472), p('2026-11-02', 480)];
    expect(morceauxSansTrou(serie).map((m) => m.map((x) => x.date))).toEqual([
      ['2026-09-11', '2026-09-14', '2026-09-15'],
      ['2026-10-20', '2026-10-21'],
      ['2026-11-02'],
    ]);
    expect(morceauxSansTrou([])).toEqual([]);
  });

  it('donne aux petites courbes d’un tableau une échelle commune, d’au moins 1 %', () => {
    const livre = [p('2026-11-04', 786.92), p('2026-12-04', 786.4)];
    const brent = [p('2026-11-04', 94.62), p('2026-12-04', 87.85)];
    expect(amplitudeCommune([livre, brent])).toBeCloseTo((94.62 - 87.85) / ((94.62 + 87.85) / 2), 6);
    expect(amplitudeCommune([livre])).toBe(0.01);
    expect(amplitudeCommune([[], [p('2026-12-04', 1)]])).toBe(0.01);
  });

  it('écrit le jour et le mois en entier pour la description lue à voix haute', () => {
    expect(jourMoisFr('2026-09-02')).toBe('2\u00a0septembre');
    expect(jourMoisFr('2026-12-01')).toBe('1er\u00a0décembre');
  });
});

describe('Le convertisseur dans les deux sens (04/12/2026)', () => {
  it('écrit une somme en francs CFA sans centimes à partir de mille francs', () => {
    expect(ecrireMontantFcfa(100 * 655.957)).toBe(ecrireNombre(65596, 0));
    expect(ecrireMontantFcfa(655.957)).toBe('655,96');
    expect(ecrireMontantFcfa(100 * 0.4393)).toBe('43,93');
    expect(ecrireMontantFcfa(0)).toBe('0,00');
  });
});
