import { describe, expect, it } from 'vitest';
import { compute } from '@/components/tools/SimulateurSalaire';
import { decidePorte } from '@/lib/pre-lancement';
import {
  axeHorizontal,
  lettreBudget,
  lettreEmprunt,
  lettreInteretsComposes,
  lettreInteretsSimples,
  lettreSalaire,
  PROTECTION,
  propre,
} from '@/components/pdf/lettre';

/**
 * Phrases du PDF des simulateurs (maquette B « La lettre »), validées par Raouf
 * le 01/12/2026 sur ces exemples exacts. Les nombres s'écrivent avec des fines
 * insécables ; on les compare ici avec des espaces ordinaires.
 */
const texte = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');
const tout = (l: { phrase: string; chiffres: { label: string; value: string }[]; retenir: string[] }) => ({
  phrase: texte(l.phrase),
  chiffres: l.chiffres.map((c) => `${c.label} : ${texte(c.value)}`),
  retenir: l.retenir.map(texte),
});

const REPERES = {
  alimentation: { min: 35, max: 50 },
  logement: { min: 15, max: 25 },
  transport: { min: 8, max: 15 },
  scolarite: { min: 5, max: 15 },
  sante: { min: 5, max: 10 },
  autres: { min: 5, max: 12 },
};

describe('PDF des simulateurs : phrases validées', () => {
  it('emprunt', () => {
    expect(tout(lettreEmprunt({ capital: 5_000_000, taux: 8, mois: 24 }))).toEqual({
      phrase: 'Emprunter 5 000 000 FCFA à 8 % sur 24 mois revient à rembourser 226 136 FCFA chaque mois.',
      chiffres: ['Mensualité : 226 136 FCFA', 'Coût total du crédit : 5 427 275 FCFA', 'Total des intérêts : 427 275 FCFA'],
      retenir: [
        'Les intérêts coûtent 427 275 FCFA, soit 8,5 % de la somme empruntée.',
        'Sur 48 mois, la mensualité baisserait à 122 065 FCFA, mais les intérêts monteraient à 859 101 FCFA.',
        'Le taux saisi reste sous le plafond de l’usure, fixé à 14 % pour les banques depuis le 1er juin 2026.',
      ],
    });
  });

  it('emprunt : variantes du taux de l’usure et des longs crédits', () => {
    expect(texte(lettreEmprunt({ capital: 1_000_000, taux: 18, mois: 12 }).retenir[2]!)).toBe(
      'Le taux saisi dépasse le plafond de 14 % fixé pour les banques ; il reste sous celui de 24 % des autres prêteurs, microfinance comprise.',
    );
    expect(texte(lettreEmprunt({ capital: 1_000_000, taux: 30, mois: 12 }).retenir[2]!)).toBe(
      'Le taux saisi dépasse le plafond de l’usure : 14 % pour les banques et 24 % pour les autres prêteurs depuis le 1er juin 2026.',
    );
    expect(texte(lettreEmprunt({ capital: 20_000_000, taux: 9, mois: 240 }).retenir[1]!)).toMatch(
      /^Sur 120 mois, la mensualité monterait à .+ FCFA, mais les intérêts baisseraient à .+ FCFA\.$/,
    );
  });

  it('intérêts simples', () => {
    expect(tout(lettreInteretsSimples({ capital: 1_000_000, taux: 5, annees: 3 }))).toEqual({
      phrase: 'Placer 1 000 000 FCFA à 5 % pendant 3 ans rapporte 150 000 FCFA d’intérêts, soit 1 150 000 FCFA au total.',
      chiffres: ['Intérêts gagnés : 150 000 FCFA', 'Montant total : 1 150 000 FCFA', 'Intérêt annuel : 50 000 FCFA'],
      retenir: [
        'Chaque année rapporte le même montant : 50 000 FCFA.',
        'En intérêts composés, avec un ajout des intérêts chaque année, le même placement rapporterait 157 625 FCFA.',
        'Avec une hausse des prix de 3 % par an, plafond que se fixent les pays de l’UEMOA, ce placement gagne environ 2 points de pouvoir d’achat par an.',
      ],
    });
    expect(texte(lettreInteretsSimples({ capital: 1_000_000, taux: 2, annees: 0.5 }).retenir[2]!)).toBe(
      'Avec une hausse des prix de 3 % par an, plafond que se fixent les pays de l’UEMOA, ce placement perd environ 1 point de pouvoir d’achat par an.',
    );
    expect(texte(lettreInteretsSimples({ capital: 1_000_000, taux: 2, annees: 0.5 }).phrase)).toBe(
      'Placer 1 000 000 FCFA à 2 % pendant 0,5 an rapporte 10 000 FCFA d’intérêts, soit 1 010 000 FCFA au total.',
    );
  });

  it('intérêts composés, sans versement', () => {
    expect(tout(lettreInteretsComposes({ capital: 1_000_000, taux: 7, annees: 5, parAn: 12 }))).toEqual({
      phrase: 'Placés à 7 % avec un ajout des intérêts chaque mois, 1 000 000 FCFA deviennent 1 417 625 FCFA en 5 ans.',
      chiffres: ['Montant final : 1 417 625 FCFA', 'Intérêts générés : 417 625 FCFA', 'Gain sur les intérêts simples : 67 625 FCFA'],
      retenir: [
        'Les intérêts composés rapportent 67 625 FCFA de plus que des intérêts simples au même taux.',
        'En 10 ans, la même épargne atteindrait 2 009 661 FCFA.',
        'Avec une hausse des prix de 3 % par an, le pouvoir d’achat de l’épargne progresse d’environ 4 % par an.',
      ],
    });
  });

  it('intérêts composés, avec versements', () => {
    expect(
      tout(lettreInteretsComposes({ capital: 100_000, taux: 7, annees: 20, parAn: 12, versement: 50_000, frequence: 12 })),
    ).toEqual({
      phrase: 'Avec 100 000 FCFA au départ et 50 000 FCFA par mois, l’épargne atteint 26 450 207 FCFA en 20 ans, à 7 %.',
      chiffres: ['Montant final : 26 450 207 FCFA', 'Total versé : 12 100 000 FCFA', 'Intérêts générés : 14 350 207 FCFA'],
      retenir: [
        'Les intérêts font 54,3 % de la somme finale.',
        'En 25 ans, la même épargne atteindrait 41 076 126 FCFA.',
        'Avec une hausse des prix de 3 % par an, le pouvoir d’achat de l’épargne progresse d’environ 4 % par an.',
      ],
    });
  });

  it('salaire, côté salarié et côté employeur', () => {
    const c = compute(300_000, 0);
    expect(tout(lettreSalaire(c, 'salarie', compute(300_000, 1).its))).toEqual({
      phrase: 'Sur un salaire brut de 300 000 FCFA, il reste 247 700 FCFA nets chaque mois.',
      chiffres: ['Salaire net perçu : 247 700 FCFA', 'ITS retenu : 34 000 FCFA', 'Taux effectif de retenue : 17,4 %'],
      retenir: [
        'L’ITS retient 34 000 FCFA, soit 11,3 % du salaire brut.',
        'Chaque taux ne s’applique qu’à sa tranche : la dernière tranche atteinte ici est taxée à 25 %.',
        'Avec une personne à charge, l’ITS baisserait de 2 380 FCFA par mois.',
      ],
    });
    expect(tout(lettreSalaire(c, 'employeur', 0))).toEqual({
      phrase: 'Un salaire brut de 300 000 FCFA coûte 371 700 FCFA par mois à l’employeur.',
      chiffres: ['Coût total employeur : 371 700 FCFA', 'Charges patronales : 71 700 FCFA', 'Surcoût sur le brut : 23,9 %'],
      retenir: [
        'Les charges patronales ajoutent 71 700 FCFA au salaire brut, soit 23,9 %.',
        'Sur un an, le poste coûte 4 460 400 FCFA.',
        'Le salarié touche 247 700 FCFA nets par mois.',
      ],
    });
    const deux = compute(300_000, 2);
    expect(texte(lettreSalaire(deux, 'salarie', 0).retenir[2]!)).toMatch(/^Les 2 personnes à charge réduisent l’ITS de .+ FCFA par mois\.$/);
  });

  it('budget familial, et ses variantes', () => {
    const parts = { alimentation: 32, logement: 20, transport: 10, scolarite: 12, sante: 6, autres: 8 };
    expect(tout(lettreBudget({ revenus: 250_000, depenses: 220_000, parts, reperes: REPERES, parPersonneParJour: 220_000 / 5 / 30 }))).toEqual({
      phrase: 'Avec 250 000 FCFA de revenu et 220 000 FCFA de dépenses, il reste 30 000 FCFA à épargner chaque mois.',
      chiffres: ['Reste à épargner : 30 000 FCFA', 'Taux d’épargne : 12 %', 'Dépense par personne et par jour : 1 467 FCFA'],
      retenir: [
        'Le premier poste est l’alimentation, avec 32 % du revenu.',
        'L’alimentation reste sous sa fourchette de repère, de 35 à 50 %.',
        'Le taux d’épargne de 12 % atteint l’objectif de 10 % que vise le simulateur.',
      ],
    });
    const deficit = lettreBudget({ revenus: 200_000, depenses: 230_000, parts: { ...parts, logement: 30 }, reperes: REPERES, parPersonneParJour: null });
    expect(texte(deficit.phrase)).toBe('Les dépenses dépassent le revenu de 30 000 FCFA chaque mois.');
    expect(texte(deficit.retenir[1]!)).toBe('Le logement dépasse sa fourchette de repère, de 15 à 25 %.');
    expect(texte(deficit.retenir[2]!)).toBe('Pour atteindre 10 % d’épargne, il faudrait mettre de côté 50 000 FCFA de plus par mois.');
    const sage = lettreBudget({
      revenus: 300_000,
      depenses: 240_000,
      parts: { alimentation: 40, logement: 20, transport: 10, scolarite: 0, sante: 6, autres: 4 },
      reperes: REPERES,
      parPersonneParJour: null,
    });
    expect(texte(sage.retenir[1]!)).toBe('Les autres dépenses restent sous leur fourchette de repère, de 5 à 12 %.');
  });

  it('aucune règle d’écriture enfreinte dans les phrases', () => {
    const toutes = [
      lettreEmprunt({ capital: 5_000_000, taux: 8, mois: 24 }),
      lettreInteretsSimples({ capital: 1_000_000, taux: 5, annees: 3 }),
      lettreInteretsComposes({ capital: 1_000_000, taux: 7, annees: 5, parAn: 12 }),
      lettreSalaire(compute(300_000, 0), 'salarie', compute(300_000, 1).its),
      lettreBudget({ revenus: 250_000, depenses: 220_000, parts: { alimentation: 32, logement: 20, transport: 10, scolarite: 12, sante: 6, autres: 8 }, reperes: REPERES, parPersonneParJour: 1467 }),
    ]
      .flatMap((l) => [l.phrase, ...l.retenir, l.methode, l.sources])
      .concat(PROTECTION)
      .join(' ');
    expect(toutes).not.toMatch(/\bselon\b|d’après|[\u2014\u2013]|'|\b(tu|toi|ton|ta|tes)\b/i);
  });

  it('les polices et QR codes du PDF passent la porte du pré-lancement, pour tout abonné', () => {
    for (const chemin of ['/fonts/pdf/Inter-Regular.otf', '/fonts/pdf/PlayfairDisplay-900.ttf', '/pdf/qr/emprunt.png']) {
      expect(decidePorte({ chemin, preLancement: true, admin: false, session: true })).toBe('passer');
    }
  });

  it('les intervalles des simulateurs s’écrivent en toutes lettres dans le PDF, avec leur vraie espace', () => {
    expect(propre('35-50\u202f%')).toBe('35 à 50\u202f%');
    expect(propre('35–50 %')).toBe('35 à 50 %');
    expect(propre('0 - 25\u202f000 F CFA')).toBe('0 à 25\u202f000 FCFA');
    expect(propre('300\u202f000 F\u00a0CFA')).toBe('300\u202f000 FCFA');
    expect(propre('Salaire NET perçu')).toBe('Salaire net perçu');
    expect(propre('Ordonnance 2025-22 et NFI-2026-0042')).toBe('Ordonnance 2025-22 et NFI-2026-0042');
    expect(propre('- 4\u202f082 F CFA')).toBe('- 4\u202f082 FCFA');
  });

  it('l’axe des courbes tombe sur des valeurs entières et rondes', () => {
    const axe = (n: number, u: 'mois' | 'année') => axeHorizontal(n, u).map(texte);
    expect(axe(24, 'mois')).toEqual(['mois 0', 'mois 6', 'mois 12', 'mois 18', 'mois 24']);
    expect(axe(12, 'mois')).toEqual(['mois 0', 'mois 3', 'mois 6', 'mois 9', 'mois 12']);
    expect(axe(36, 'mois')).toEqual(['mois 0', 'mois 12', 'mois 24', 'mois 36']);
    expect(axe(240, 'mois')).toEqual(['mois 0', 'mois 60', 'mois 120', 'mois 180', 'mois 240']);
    expect(axe(3, 'année')).toEqual(['année 0', 'année 1', 'année 2', 'année 3']);
    expect(axe(5, 'année')).toEqual(['année 0', 'année 1', 'année 2', 'année 3', 'année 4', 'année 5']);
    expect(axe(20, 'année')).toEqual(['année 0', 'année 5', 'année 10', 'année 15', 'année 20']);
    expect(axe(7, 'année')).toHaveLength(8);
    expect(axe(0.5, 'année')).toEqual(['année 0', 'année 0,5']);
  });
});
