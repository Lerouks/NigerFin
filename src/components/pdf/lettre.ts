/**
 * Contenu de la « lettre » du PDF des simulateurs (maquette B choisie par Raouf
 * le 01/12/2026) : la phrase qui dit le résultat, trois chiffres, un graphique,
 * trois points à retenir, puis la méthode et les sources. Les phrases ont été
 * validées par Raouf (« oui ») sur des exemples réels : les tests les
 * verrouillent. Fonctions pures, sans React, appelées par chaque simulateur.
 */

export interface LignePdf {
  label: string;
  value: string;
}

export type GraphiquePdf =
  | {
      type: 'courbe';
      titre: string;
      /** Étiquettes sous l'axe horizontal, réparties de gauche à droite. */
      axe: string[];
      max: number;
      series: { nom: string; points: number[]; style: 'plein' | 'tirets' }[];
    }
  | {
      type: 'repartition';
      titre: string;
      total: number;
      parts: { nom: string; valeur: number }[];
    }
  | {
      type: 'postes';
      titre: string;
      postes: { nom: string; part: number; min: number; max: number }[];
    };

export interface LettrePdf {
  phrase: string;
  chiffres: LignePdf[];
  graphique?: GraphiquePdf;
  retenir: string[];
  methode: string;
  sources: string;
}

/* ─── Écriture des nombres ─── */

const FINE = '\u202f';

/** « 5 000 000 » : milliers en fine insécable, sans décimale. */
export function montant(n: number): string {
  return Math.round(n).toLocaleString('fr-FR').replace(/[\u202f\u00a0 ]/g, FINE);
}

/** « 8,5 » : une décimale au plus, virgule française, rien après la virgule si entier. */
export function nombre(n: number, decimales = 1): string {
  const arrondi = Number(n.toFixed(decimales));
  return arrondi.toLocaleString('fr-FR', { maximumFractionDigits: decimales }).replace(/[\u202f\u00a0 ]/g, FINE);
}

/**
 * Avertissement qui protège NFI REPORT, demandé par Raouf le 01/12/2026 (« le
 * truc qui nous protège », très bien placé et élégant) : le même texte sous
 * chaque simulateur du site et en pied de chaque page du PDF.
 */
export const PROTECTION =
  'Simulation indicative, calculée à partir des données saisies. Elle ne constitue pas un conseil financier, fiscal ou juridique, et n’engage pas la responsabilité de NFI REPORT.';

/**
 * Écriture des simulateurs harmonisée dans le PDF : caractères de contrôle et
 * chevrons retirés, « F CFA » écrit « FCFA », tirets longs remplacés, et les
 * intervalles écrits en toutes lettres : « 0 - 25 000 » et « 35-50 % »
 * deviennent « 0 à 25 000 » et « 35 à 50 % », quelle que soit l'espace avant
 * le signe % (le budget met une fine insécable). « Salaire NET » devient
 * « Salaire net ».
 */
export function propre(s: string): string {
  return s
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>]/g, '')
    .replace(/F[ \u00a0\u202f]CFA/g, 'FCFA')
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/(\d) - (\d)/g, '$1 à $2')
    .replace(/(\d+)-(\d+)([ \u00a0\u202f]?%)/g, '$1 à $2$3')
    .replace(/Salaire NET/g, 'Salaire net');
}

/**
 * Étiquettes de l'axe horizontal d'une courbe, à intervalles égaux de 0 à n,
 * toujours sur des valeurs entières et rondes (mois 0, 6, 12… ; année 0, 5,
 * 10…), jamais « année 1,5 ». Le pas retenu est le plus petit pas rond qui
 * divise n en cinq intervalles au plus ; sinon chaque unité jusqu'à 8 ; sinon
 * le début et la fin seulement.
 */
export function axeHorizontal(n: number, unite: 'mois' | 'année'): string[] {
  if (!(n > 0)) return [`${unite} 0`];
  const pas = unite === 'mois' ? [1, 2, 3, 6, 12, 24, 36, 60, 120] : [1, 2, 5, 10, 20, 25, 50];
  let valeurs = [0, n];
  if (Number.isInteger(n)) {
    const p = pas.find((x) => n % x === 0 && n / x <= 5);
    if (p) valeurs = Array.from({ length: n / p + 1 }, (_, i) => i * p);
    else if (n <= 8) valeurs = Array.from({ length: n + 1 }, (_, i) => i);
  }
  return valeurs.map((v) => `${unite} ${nombre(v, 2)}`);
}

const pct = (n: number, decimales = 1) => `${nombre(n, decimales)} %`;
const fcfa = (n: number) => `${montant(n)} FCFA`;

const INFLATION_UEMOA = 3;
const METHODE_INFLATION =
  'Hausse des prix de 3 % par an : plafond d’inflation que se fixent les pays de l’UEMOA dans leurs critères de convergence.';

/* ─── Emprunt ─── */

function mensualiteEmprunt(capital: number, taux: number, mois: number) {
  const r = taux / 100 / 12;
  const mensualite = r > 0 ? (capital * r) / (1 - Math.pow(1 + r, -mois)) : capital / mois;
  return { mensualite, interets: mensualite * mois - capital };
}

export function lettreEmprunt({ capital, taux, mois }: { capital: number; taux: number; mois: number }): LettrePdf {
  const { mensualite, interets } = mensualiteEmprunt(capital, taux, mois);
  const autre = mois > 60 ? Math.max(1, Math.round(mois / 2)) : mois * 2;
  const comparaison = mensualiteEmprunt(capital, taux, autre);
  const plusLong = autre > mois;

  const r = taux / 100 / 12;
  const restant: number[] = [];
  const cumules: number[] = [];
  let reste = capital;
  let cumul = 0;
  for (let m = 0; m <= mois; m += 1) {
    restant.push(Math.max(0, reste));
    cumules.push(cumul);
    const i = reste * r;
    reste -= mensualite - i;
    cumul += i;
  }

  let usure: string;
  if (taux <= 14) {
    usure = 'Le taux saisi reste sous le plafond de l’usure, fixé à 14 % pour les banques depuis le 1er juin 2026.';
  } else if (taux <= 24) {
    usure = 'Le taux saisi dépasse le plafond de 14 % fixé pour les banques ; il reste sous celui de 24 % des autres prêteurs, microfinance comprise.';
  } else {
    usure = 'Le taux saisi dépasse le plafond de l’usure : 14 % pour les banques et 24 % pour les autres prêteurs depuis le 1er juin 2026.';
  }

  return {
    phrase: `Emprunter ${fcfa(capital)} à ${pct(taux, 2)} sur ${mois} mois revient à rembourser ${fcfa(mensualite)} chaque mois.`,
    chiffres: [
      { label: 'Mensualité', value: fcfa(mensualite) },
      { label: 'Coût total du crédit', value: fcfa(capital + interets) },
      { label: 'Total des intérêts', value: fcfa(interets) },
    ],
    graphique: {
      type: 'courbe',
      titre: 'Le capital restant dû, mois après mois',
      axe: axeHorizontal(mois, 'mois'),
      max: capital,
      series: [
        { nom: 'Capital restant dû', points: restant, style: 'plein' },
        { nom: 'Intérêts payés, cumulés', points: cumules, style: 'tirets' },
      ],
    },
    retenir: [
      `Les intérêts coûtent ${fcfa(interets)}, soit ${pct((interets / capital) * 100)} de la somme empruntée.`,
      plusLong
        ? `Sur ${autre} mois, la mensualité baisserait à ${fcfa(comparaison.mensualite)}, mais les intérêts monteraient à ${fcfa(comparaison.interets)}.`
        : `Sur ${autre} mois, la mensualité monterait à ${fcfa(comparaison.mensualite)}, mais les intérêts baisseraient à ${fcfa(comparaison.interets)}.`,
      usure,
    ],
    methode:
      'Crédit à mensualités constantes : la mensualité se calcule à partir de la somme empruntée, du taux mensuel (le taux annuel divisé par 12) et du nombre de mois.',
    sources:
      'Taux de l’usure : décision n°19 du 29 décembre 2025 du Conseil des ministres de l’UMOA, en vigueur le 1er juin 2026, 14 % pour les banques et 24 % pour les autres prêteurs.',
  };
}

/* ─── Pouvoir d'achat ─── */

function phraseInflationSimple(taux: number): string {
  const ecart = taux - INFLATION_UEMOA;
  const debut = 'Avec une hausse des prix de 3 % par an, plafond que se fixent les pays de l’UEMOA, ce placement';
  if (Math.abs(ecart) < 0.05) return `${debut} garde à peu près son pouvoir d’achat.`;
  const points = Math.abs(ecart);
  const mot = points >= 2 ? 'points' : 'point';
  return `${debut} ${ecart > 0 ? 'gagne' : 'perd'} environ ${nombre(points)} ${mot} de pouvoir d’achat par an.`;
}

function phraseInflationEpargne(taux: number): string {
  const ecart = taux - INFLATION_UEMOA;
  const debut = 'Avec une hausse des prix de 3 % par an, le pouvoir d’achat de l’épargne';
  if (Math.abs(ecart) < 0.05) return `${debut} reste à peu près le même.`;
  return `${debut} ${ecart > 0 ? 'progresse' : 'recule'} d’environ ${pct(Math.abs(ecart))} par an.`;
}

const ans = (n: number) => `${nombre(n, 2)} ${n >= 2 ? 'ans' : 'an'}`;

/* ─── Intérêts simples ─── */

export function lettreInteretsSimples({ capital, taux, annees }: { capital: number; taux: number; annees: number }): LettrePdf {
  const annuel = capital * (taux / 100);
  const interets = annuel * annees;
  const composes = capital * (Math.pow(1 + taux / 100, annees) - 1);
  const pas = Math.max(1, Math.ceil(annees / 30));
  const simples: number[] = [];
  const enComposes: number[] = [];
  for (let a = 0; a <= annees + 1e-9; a += pas) {
    simples.push(annuel * a);
    enComposes.push(capital * (Math.pow(1 + taux / 100, a) - 1));
  }
  if (simples.length < 2) {
    simples.push(interets);
    enComposes.push(composes);
  }
  return {
    phrase: `Placer ${fcfa(capital)} à ${pct(taux, 2)} pendant ${ans(annees)} rapporte ${fcfa(interets)} d’intérêts, soit ${fcfa(capital + interets)} au total.`,
    chiffres: [
      { label: 'Intérêts gagnés', value: fcfa(interets) },
      { label: 'Montant total', value: fcfa(capital + interets) },
      { label: 'Intérêt annuel', value: fcfa(annuel) },
    ],
    graphique: {
      type: 'courbe',
      titre: 'Les intérêts gagnés, année après année',
      axe: axeHorizontal(annees, 'année'),
      max: Math.max(composes, interets),
      series: [
        { nom: 'Intérêts simples', points: simples, style: 'plein' },
        { nom: 'Intérêts composés, pour comparer', points: enComposes, style: 'tirets' },
      ],
    },
    retenir: [
      `Chaque année rapporte le même montant : ${fcfa(annuel)}.`,
      `En intérêts composés, avec un ajout des intérêts chaque année, le même placement rapporterait ${fcfa(composes)}.`,
      phraseInflationSimple(taux),
    ],
    methode:
      'Intérêts simples : le capital est multiplié par le taux annuel, puis par la durée en années. Les intérêts ne s’ajoutent pas au capital.',
    sources: METHODE_INFLATION,
  };
}

/* ─── Intérêts composés ─── */

const RYTHMES: Record<number, string> = { 1: 'chaque année', 4: 'chaque trimestre', 12: 'chaque mois', 365: 'chaque jour' };
const FREQUENCES: Record<number, string> = { 1: 'par an', 4: 'par trimestre', 12: 'par mois' };

/** Même calcul que le simulateur d'intérêts composés (mois par mois). */
export function epargneComposee(capital: number, taux: number, annees: number, parAn: number, versement = 0, frequence = 0) {
  const mensuel = Math.pow(1 + taux / 100 / parAn, parAn / 12) - 1;
  const tous = versement > 0 && frequence > 0 ? 12 / frequence : 0;
  let solde = capital;
  let verse = 0;
  const parAnnee = [capital];
  const investiParAnnee = [capital];
  for (let m = 1; m <= Math.round(annees * 12); m += 1) {
    solde *= 1 + mensuel;
    if (tous && m % tous === 0) {
      solde += versement;
      verse += versement;
    }
    if (m % 12 === 0) {
      parAnnee.push(solde);
      investiParAnnee.push(capital + verse);
    }
  }
  return { final: solde, verse, investi: capital + verse, interets: solde - capital - verse, parAnnee, investiParAnnee };
}

export function lettreInteretsComposes({
  capital,
  taux,
  annees,
  parAn,
  versement = 0,
  frequence = 0,
}: {
  capital: number;
  taux: number;
  annees: number;
  parAn: number;
  versement?: number;
  frequence?: number;
}): LettrePdf {
  const avecVersements = versement > 0 && frequence > 0;
  const e = epargneComposee(capital, taux, annees, parAn, versement, frequence);
  const plusTard = epargneComposee(capital, taux, annees + 5, parAn, versement, frequence);
  const simples = capital * (taux / 100) * annees;
  const valeurs = e.parAnnee.length > 1 ? e.parAnnee : [capital, e.final];
  const investis = e.investiParAnnee.length > 1 ? e.investiParAnnee : [capital, e.investi];
  const interetsComposes = valeurs.map((v, a) => v - (investis[a] ?? capital));
  const interetsSimples = valeurs.map((_, a) => capital * (taux / 100) * (valeurs.length > 1 ? (a * annees) / (valeurs.length - 1) : 0));
  const graphique: GraphiquePdf = avecVersements
    ? {
        type: 'courbe',
        titre: 'La valeur de l’épargne, année après année',
        axe: axeHorizontal(annees, 'année'),
        max: Math.max(...valeurs),
        series: [
          { nom: 'Valeur de l’épargne', points: valeurs, style: 'plein' },
          { nom: 'Sommes versées', points: investis, style: 'tirets' },
        ],
      }
    : {
        type: 'courbe',
        titre: 'Les intérêts accumulés, année après année',
        axe: axeHorizontal(annees, 'année'),
        max: Math.max(...interetsComposes, ...interetsSimples),
        series: [
          { nom: 'Intérêts composés', points: interetsComposes, style: 'plein' },
          { nom: 'Intérêts simples, pour comparer', points: interetsSimples, style: 'tirets' },
        ],
      };
  return {
    phrase: avecVersements
      ? `Avec ${fcfa(capital)} au départ et ${fcfa(versement)} ${FREQUENCES[frequence] ?? 'par période'}, l’épargne atteint ${fcfa(e.final)} en ${ans(annees)}, à ${pct(taux, 2)}.`
      : `Placés à ${pct(taux, 2)} avec un ajout des intérêts ${RYTHMES[parAn] ?? 'à chaque période'}, ${fcfa(capital)} deviennent ${fcfa(e.final)} en ${ans(annees)}.`,
    chiffres: avecVersements
      ? [
          { label: 'Montant final', value: fcfa(e.final) },
          { label: 'Total versé', value: fcfa(e.investi) },
          { label: 'Intérêts générés', value: fcfa(e.interets) },
        ]
      : [
          { label: 'Montant final', value: fcfa(e.final) },
          { label: 'Intérêts générés', value: fcfa(e.interets) },
          { label: 'Gain sur les intérêts simples', value: fcfa(e.interets - simples) },
        ],
    graphique,
    retenir: [
      avecVersements
        ? `Les intérêts font ${pct((e.interets / e.final) * 100)} de la somme finale.`
        : `Les intérêts composés rapportent ${fcfa(e.interets - simples)} de plus que des intérêts simples au même taux.`,
      `En ${ans(annees + 5)}, la même épargne atteindrait ${fcfa(plusTard.final)}.`,
      phraseInflationEpargne(taux),
    ],
    methode: avecVersements
      ? 'Intérêts composés : à chaque période, les intérêts s’ajoutent au capital et rapportent à leur tour ; chaque versement s’ajoute en fin de période.'
      : 'Intérêts composés : à chaque période, les intérêts s’ajoutent au capital et rapportent à leur tour.',
    sources: METHODE_INFLATION,
  };
}

/* ─── Salaire ─── */

export interface CalculSalaire {
  brut: number;
  salaireNet: number;
  its: number;
  cnssSal: number;
  inamSal: number;
  tauxEffectif: number;
  /** Ce que les charges de famille font gagner sur l'ITS, par rapport à zéro charge. */
  economieCharges: number;
  charges: number;
  tauxCnssSal: number;
  tauxCnssPat: number;
  itsDetails: { rate: number; active: boolean }[];
  coutTotal: number;
  chargesPat: number;
  cnssPat: number;
  inamPat: number;
  surcout: number;
}

/** Méthode du salaire, avec les taux de la CNSS retenus (réglés d'office ou saisis par l'abonné). */
function methodeSalaire(c: CalculSalaire): string {
  return `La retenue pour la retraite (CNSS) se déduit du brut, puis un abattement de 13 % pour frais professionnels et, s’il y a lieu, l’abattement pour charges de famille, de 7 à 30 %. L’ITS se calcule par tranches sur cette base arrondie au millier de francs inférieur, puis il est arrondi à la dizaine la plus proche. L’INAM est retenue sur le salaire sans réduire la base de l’ITS. Taux de la CNSS retenus : ${pct(c.tauxCnssSal * 100, 2)} pour le salarié et ${pct(c.tauxCnssPat * 100, 2)} pour l’employeur.`;
}
const SOURCES_SALAIRE =
  'Code général des impôts 2026 (Ordonnance 2025-22, à jour de la loi de finances 2026), articles 143, 145, 148, 149, 150 et 624.';

export function lettreSalaire(c: CalculSalaire, mode: 'salarie' | 'employeur', itsAvecUneCharge: number): LettrePdf {
  if (mode === 'employeur') {
    return {
      phrase: `Un salaire brut de ${fcfa(c.brut)} coûte ${fcfa(c.coutTotal)} par mois à l’employeur.`,
      chiffres: [
        { label: 'Coût total employeur', value: fcfa(c.coutTotal) },
        { label: 'Charges patronales', value: fcfa(c.chargesPat) },
        { label: 'Surcoût sur le brut', value: pct(c.surcout) },
      ],
      graphique: {
        type: 'repartition',
        titre: 'Ce que paie l’employeur',
        total: c.coutTotal,
        parts: [
          { nom: 'Salaire brut', valeur: c.brut },
          { nom: 'CNSS patronale', valeur: c.cnssPat },
          { nom: 'INAM patronale', valeur: c.inamPat },
        ],
      },
      retenir: [
        `Les charges patronales ajoutent ${fcfa(c.chargesPat)} au salaire brut, soit ${pct(c.surcout)}.`,
        `Sur un an, le poste coûte ${fcfa(c.coutTotal * 12)}.`,
        `Le salarié touche ${fcfa(c.salaireNet)} nets par mois.`,
      ],
      methode: methodeSalaire(c),
      sources: SOURCES_SALAIRE,
    };
  }
  const tranches = c.itsDetails.filter((t) => t.active);
  const derniere = tranches[tranches.length - 1];
  let charges: string;
  if (c.charges === 0) {
    charges = `Avec une personne à charge, l’ITS baisserait de ${fcfa(c.its - itsAvecUneCharge)} par mois.`;
  } else if (c.charges === 1) {
    charges = `La personne à charge réduit l’ITS de ${fcfa(c.economieCharges)} par mois.`;
  } else {
    charges = `Les ${c.charges} personnes à charge réduisent l’ITS de ${fcfa(c.economieCharges)} par mois.`;
  }
  return {
    phrase: `Sur un salaire brut de ${fcfa(c.brut)}, il reste ${fcfa(c.salaireNet)} nets chaque mois.`,
    chiffres: [
      { label: 'Salaire net perçu', value: fcfa(c.salaireNet) },
      { label: 'ITS retenu', value: fcfa(c.its) },
      { label: 'Taux effectif de retenue', value: pct(c.tauxEffectif) },
    ],
    graphique: {
      type: 'repartition',
      titre: 'Ce que devient le salaire brut',
      total: c.brut,
      parts: [
        { nom: 'Net perçu', valeur: c.salaireNet },
        { nom: 'ITS', valeur: c.its },
        { nom: 'CNSS', valeur: c.cnssSal },
        { nom: 'INAM', valeur: c.inamSal },
      ],
    },
    retenir: [
      `L’ITS retient ${fcfa(c.its)}, soit ${pct((c.its / c.brut) * 100)} du salaire brut.`,
      derniere
        ? `Chaque taux ne s’applique qu’à sa tranche : la dernière tranche atteinte ici est taxée à ${pct(derniere.rate * 100, 0)}.`
        : 'Chaque taux ne s’applique qu’à sa tranche du salaire imposable.',
      charges,
    ],
    methode: methodeSalaire(c),
    sources: SOURCES_SALAIRE,
  };
}

/* ─── Budget familial ─── */

const POSTES: Record<string, { nom: string; article: string; pluriel?: boolean }> = {
  alimentation: { nom: 'alimentation', article: 'l’' },
  logement: { nom: 'logement', article: 'le ' },
  transport: { nom: 'transport', article: 'le ' },
  scolarite: { nom: 'scolarité', article: 'la ' },
  sante: { nom: 'santé', article: 'la ' },
  autres: { nom: 'autres dépenses', article: 'les ', pluriel: true },
};

const avecArticle = (cle: string) => `${POSTES[cle]!.article}${POSTES[cle]!.nom}`;
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function lettreBudget({
  revenus,
  depenses,
  parts,
  reperes,
  parPersonneParJour,
}: {
  revenus: number;
  depenses: number;
  /** Part de chaque poste dans le revenu, en pour cent, dans l'ordre du simulateur. */
  parts: Record<string, number>;
  reperes: Record<string, { min: number; max: number }>;
  parPersonneParJour: number | null;
}): LettrePdf {
  const reste = revenus - depenses;
  const taux = revenus > 0 ? (reste / revenus) * 100 : 0;
  const cles = Object.keys(POSTES).filter((k) => k in parts);
  const premier = [...cles].sort((a, b) => (parts[b] ?? 0) - (parts[a] ?? 0))[0]!;
  const auDessus = cles.find((k) => (parts[k] ?? 0) > reperes[k]!.max);
  const enDessous = cles.find((k) => (parts[k] ?? 0) > 0 && (parts[k] ?? 0) < reperes[k]!.min);

  let fourchette: string;
  if (auDessus) {
    const r = reperes[auDessus]!;
    fourchette = `${majuscule(avecArticle(auDessus))} ${POSTES[auDessus]!.pluriel ? 'dépassent leur' : 'dépasse sa'} fourchette de repère, de ${r.min} à ${r.max} %.`;
  } else if (enDessous) {
    const r = reperes[enDessous]!;
    fourchette = `${majuscule(avecArticle(enDessous))} ${POSTES[enDessous]!.pluriel ? 'restent sous leur' : 'reste sous sa'} fourchette de repère, de ${r.min} à ${r.max} %.`;
  } else {
    fourchette = 'Tous les postes restent dans leur fourchette de repère.';
  }

  const epargne =
    taux >= 10
      ? `Le taux d’épargne de ${pct(taux)} atteint l’objectif de 10 % que vise le simulateur.`
      : `Pour atteindre 10 % d’épargne, il faudrait mettre de côté ${fcfa(revenus * 0.1 - reste)} de plus par mois.`;

  const chiffres: LignePdf[] =
    reste >= 0
      ? [
          { label: 'Reste à épargner', value: fcfa(reste) },
          { label: 'Taux d’épargne', value: pct(taux) },
          parPersonneParJour !== null
            ? { label: 'Dépense par personne et par jour', value: fcfa(parPersonneParJour) }
            : { label: 'Total des dépenses', value: fcfa(depenses) },
        ]
      : [
          { label: 'Déficit mensuel', value: fcfa(-reste) },
          { label: 'Total des dépenses', value: fcfa(depenses) },
          { label: 'Revenu mensuel', value: fcfa(revenus) },
        ];

  return {
    phrase:
      reste >= 0
        ? `Avec ${fcfa(revenus)} de revenu et ${fcfa(depenses)} de dépenses, il reste ${fcfa(reste)} à épargner chaque mois.`
        : `Les dépenses dépassent le revenu de ${fcfa(-reste)} chaque mois.`,
    chiffres,
    graphique: {
      type: 'postes',
      titre: 'La part de chaque poste dans le revenu, face à sa fourchette de repère',
      postes: cles.map((k) => ({ nom: majuscule(POSTES[k]!.nom), part: parts[k] ?? 0, min: reperes[k]!.min, max: reperes[k]!.max })),
    },
    retenir: [`Le premier poste est ${avecArticle(premier)}, avec ${pct(parts[premier] ?? 0, 0)} du revenu.`, fourchette, epargne],
    methode:
      'Chaque poste est rapporté au revenu mensuel et comparé à une fourchette de repère. Le taux d’épargne est la part du revenu qui reste une fois les dépenses payées.',
    sources: 'Fourchettes de repère du simulateur NFI REPORT : elles servent de repères, et chaque foyer les adapte à sa situation.',
  };
}
