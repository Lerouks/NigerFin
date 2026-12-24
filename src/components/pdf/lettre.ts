/**
 * Contenu de la « lettre » du PDF des simulateurs (maquette B choisie par le propriétaire
 * le 01/12/2026) : la phrase qui dit le résultat, trois chiffres, un graphique,
 * trois points à retenir, puis la méthode et les sources. Les phrases ont été
 * validées par le propriétaire (« oui ») sur des exemples réels : les tests les
 * verrouillent. Fonctions pures, sans React, appelées par chaque simulateur.
 *
 * Peaufinage du 05/12/2026 (choix du propriétaire « Peaufiner La lettre ») : un même
 * chiffre porte le même nom en page 1, en page 2 et sur le site ; le graphique
 * de l'emprunt montre la part des intérêts et celle du capital de chaque
 * mensualité ; l'échéancier de l'emprunt est complet, mois par mois ; la page 2
 * de chaque simulateur ajoute un tableau qui refait la simulation pour d'autres
 * réglages (durées et taux, charges de famille, salaires, objectifs d'épargne) ;
 * une durée en demi-années (2,5 ans) compte sa dernière demi-année.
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
      /** Points à intervalles de temps égaux, du début à la fin de la durée. */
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
    }
  | {
      type: 'colonnes';
      titre: string;
      /** Nom de chaque part, du bas vers le haut de la colonne. */
      parts: string[];
      /** Une colonne par mois ou par année : ses parts, du bas vers le haut. */
      colonnes: number[][];
      /** Étiquettes sous l'axe : rang de la colonne (à partir de 0) et texte. */
      axe: { colonne: number; texte: string }[];
    };

/** Tableau de la page 2, ou tableau long imprimé à part sur ses propres pages. */
export interface TableauPdf {
  head: string[];
  body: (string | number)[][];
  /** Largeur de chaque colonne, en pour cent. */
  largeurs?: string[];
  /** Titre propre au tableau : celui de l'échéancier, imprimé sur ses propres pages. */
  titre?: string;
  /** Phrase sous le tableau : l'unité des montants, la façon de le lire. */
  note?: string;
  /** Un filet plus marqué toutes les `separateur` lignes (fin de chaque année d'un échéancier). */
  separateur?: number;
}

/**
 * Tableau de la page 2 qui refait la simulation pour d'autres réglages. La case
 * (ou la ligne) de la simulation du document est en gras.
 */
export interface GrillePdf {
  titre: string;
  note: string;
  entetes: string[];
  lignes: string[][];
  /**
   * La simulation du document, en gras : une ligne, une colonne, ou la case où
   * elles se croisent quand le tableau croise deux réglages.
   */
  actuelle?: { ligne?: number; colonne?: number };
}

export interface LettrePdf {
  phrase: string;
  chiffres: LignePdf[];
  graphique?: GraphiquePdf;
  retenir: string[];
  methode: string;
  sources: string;
  /** Tableaux de la page 2 qui refont la simulation pour d'autres réglages. */
  grilles?: GrillePdf[];
  /** Tableau long imprimé sur ses propres pages, après la page 2 : l'échéancier de l'emprunt. */
  annexe?: TableauPdf;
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

/** « 500 000 », « 1 million », « 2,5 millions », « 1,2 milliard » : jamais « M » ni « Md ». */
export function montantLisible(n: number): string {
  if (n >= 1e9) {
    const v = n / 1e9;
    return `${nombre(v, 2)}\u00a0milliard${v >= 2 ? 's' : ''}`;
  }
  if (n >= 1e6) {
    const v = n / 1e6;
    return `${nombre(v, 2)}\u00a0million${v >= 2 ? 's' : ''}`;
  }
  return montant(n);
}

/**
 * Avertissement qui protège NFI REPORT, demandé par le propriétaire le 01/12/2026 (« le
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

/**
 * Étiquettes sous des colonnes numérotées de 1 à n (mois 1, 6, 12… ; année 1,
 * 5, 10…) : la première colonne, puis un pas rond, six étiquettes au plus.
 */
export function axeColonnes(n: number, unite: 'mois' | 'année'): { colonne: number; texte: string }[] {
  if (!(n >= 1)) return [];
  const pas = (unite === 'mois' ? [1, 2, 3, 6, 12, 24, 60] : [1, 2, 5, 10, 20]).find((p) => n / p <= 6) ?? Math.ceil(n / 6);
  const valeurs = [1];
  for (let v = pas; v <= n; v += pas) if (v > 1) valeurs.push(v);
  return valeurs.map((v) => ({ colonne: v - 1, texte: `${unite} ${v}` }));
}

const pct = (n: number, decimales = 1) => `${nombre(n, decimales)} %`;
/**
 * « 12,0 % », « 19,20 % » : autant de chiffres après la virgule que le site
 * (pourcentFr), pour qu'un chiffre du PDF soit écrit comme sur la page du
 * simulateur. Les phrases gardent `pct`, plus naturel (« 12 % »).
 */
const pctFixe = (n: number, decimales: number) =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).replace(/[\u202f\u00a0 ]/g, FINE)} %`;
const fcfa = (n: number) => `${montant(n)} FCFA`;

const INFLATION_UEMOA = 3;
const METHODE_INFLATION =
  'Hausse des prix de 3 % par an : plafond d’inflation que se fixent les pays de l’UEMOA dans leurs critères de convergence.';

/* ─── Tableaux qui refont la simulation pour d'autres réglages ─── */

/** Les valeurs usuelles les plus proches de la valeur saisie, elle comprise, dans l'ordre. */
function autour(usuelles: number[], actuelle: number, combien = 5): number[] {
  const toutes = [...new Set([...usuelles, actuelle])].sort((a, b) => a - b);
  const i = toutes.indexOf(actuelle);
  const debut = Math.max(0, Math.min(i - Math.floor(combien / 2), toutes.length - combien));
  return toutes.slice(debut, debut + combien);
}

/** Le taux saisi entre deux taux plus bas et deux plus hauts, de point en point, jamais sous 0,5 %. */
function tauxAutour(taux: number): number[] {
  const t = Math.round(taux * 100) / 100;
  const liste = [-2, -1, 0, 1, 2].map((d) => Math.round((t + d) * 100) / 100).filter((v) => v >= 0.5);
  for (let d = 3; liste.length < 5; d += 1) liste.push(Math.round((t + d) * 100) / 100);
  return liste;
}

function grilleDureeTaux({
  titre,
  note,
  durees,
  libelleDuree,
  valeur,
  duree,
  taux,
}: {
  titre: string;
  note: string;
  durees: number[];
  libelleDuree: (d: number) => string;
  valeur: (duree: number, taux: number) => number;
  duree: number;
  taux: number;
}): GrillePdf {
  const colonnes = tauxAutour(taux);
  const ligne = durees.findIndex((d) => Math.abs(d - duree) < 1e-9);
  const colonne = colonnes.findIndex((t) => Math.abs(t - taux) < 0.005);
  return {
    titre,
    note,
    entetes: ['Durée', ...colonnes.map((t) => pct(t, 2))],
    lignes: durees.map((d) => [libelleDuree(d), ...colonnes.map((t) => montant(valeur(d, t)))]),
    actuelle: ligne >= 0 && colonne >= 0 ? { ligne, colonne: colonne + 1 } : undefined,
  };
}

const NOTE_GRILLE = 'En gras, la simulation de ce document.';

/* ─── Emprunt ─── */

function mensualiteEmprunt(capital: number, taux: number, mois: number) {
  const r = taux / 100 / 12;
  const mensualite = r > 0 ? (capital * r) / (1 - Math.pow(1 + r, -mois)) : capital / mois;
  return { mensualite, interets: mensualite * mois - capital };
}

/** Tableau d'amortissement d'un crédit à mensualités constantes, mois par mois. */
export function amortissement(capital: number, taux: number, mois: number) {
  const { mensualite } = mensualiteEmprunt(capital, taux, mois);
  const r = taux / 100 / 12;
  const lignes: { mois: number; interets: number; capital: number; restant: number }[] = [];
  let reste = capital;
  for (let m = 1; m <= Math.round(mois); m += 1) {
    const interets = reste * r;
    const rembourse = mensualite - interets;
    reste -= rembourse;
    lignes.push({ mois: m, interets, capital: rembourse, restant: reste });
  }
  return { mensualite, lignes };
}

/** Un montant de l'échéancier : jamais négatif, jamais « -0 » sur la dernière ligne. */
const positif = (v: number) => montant(v < 0.5 ? 0 : v);

/**
 * L'échéancier imprimé après la page 2 : chaque mensualité, sa part
 * d'intérêts, sa part de capital et le capital restant dû. Une ligne par mois
 * jusqu'à 30 ans (la molette s'arrête là) ; au-delà, une durée tapée à la main,
 * une ligne par année.
 */
export function echeancierEmprunt(capital: number, taux: number, mois: number): TableauPdf {
  const { mensualite, lignes } = amortissement(capital, taux, mois);
  if (lignes.length <= 360) {
    return {
      head: ['Mois', 'Mensualité', 'Intérêts', 'Capital remboursé', 'Capital restant dû'],
      body: lignes.map((l) => [String(l.mois), montant(mensualite), positif(l.interets), positif(l.capital), positif(l.restant)]),
      largeurs: ['12%', '22%', '22%', '22%', '22%'],
      titre: 'L’échéancier, mois par mois',
      note: 'Chaque mensualité paie d’abord les intérêts du mois, puis rembourse une part du capital. Un filet plus marqué sépare les années. Les montants sont en FCFA.',
      separateur: lignes.length > 12 ? 12 : undefined,
    };
  }
  const annees: { paye: number; interets: number; capital: number; restant: number }[] = [];
  lignes.forEach((l, i) => {
    const a = Math.floor(i / 12);
    const annee = annees[a] ?? (annees[a] = { paye: 0, interets: 0, capital: 0, restant: 0 });
    annee.paye += mensualite;
    annee.interets += l.interets;
    annee.capital += l.capital;
    annee.restant = l.restant;
  });
  return {
    head: ['Année', 'Mensualités payées', 'Intérêts', 'Capital remboursé', 'Capital restant dû'],
    body: annees.map((a, i) => [String(i + 1), montant(a.paye), positif(a.interets), positif(a.capital), positif(a.restant)]),
    largeurs: ['12%', '22%', '22%', '22%', '22%'],
    titre: 'L’échéancier, année par année',
    note: 'Chaque ligne additionne les douze mensualités de l’année : leur part d’intérêts, leur part de capital, puis le capital restant dû en fin d’année. Les montants sont en FCFA.',
  };
}

/** Le graphique de l'emprunt : chaque mensualité (chaque année au-delà de 5 ans), entre capital et intérêts. */
function graphiqueEmprunt(capital: number, taux: number, mois: number): GraphiquePdf {
  const { lignes } = amortissement(capital, taux, mois);
  const parAn = lignes.length > 60;
  let colonnes: number[][];
  if (!parAn) {
    colonnes = lignes.map((l) => [Math.max(0, l.capital), Math.max(0, l.interets)]);
  } else {
    colonnes = [];
    lignes.forEach((l, i) => {
      const a = Math.floor(i / 12);
      const c = colonnes[a] ?? (colonnes[a] = [0, 0]);
      c[0]! += Math.max(0, l.capital);
      c[1]! += Math.max(0, l.interets);
    });
  }
  return {
    type: 'colonnes',
    titre: parAn ? 'Chaque année de remboursement : la part des intérêts et celle du capital' : 'Chaque mensualité : la part des intérêts et celle du capital',
    parts: ['Capital remboursé', 'Intérêts'],
    colonnes,
    axe: axeColonnes(colonnes.length, parAn ? 'année' : 'mois'),
  };
}

export function lettreEmprunt({ capital, taux, mois }: { capital: number; taux: number; mois: number }): LettrePdf {
  const { mensualite, interets } = mensualiteEmprunt(capital, taux, mois);
  const autre = mois > 60 ? Math.max(1, Math.round(mois / 2)) : mois * 2;
  const comparaison = mensualiteEmprunt(capital, taux, autre);
  const plusLong = autre > mois;
  const durees = autour([6, 12, 18, 24, 36, 48, 60, 84, 120, 180, 240, 300, 360], mois);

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
    graphique: graphiqueEmprunt(capital, taux, mois),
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
    grilles: [
      grilleDureeTaux({
        titre: 'La mensualité pour d’autres durées et d’autres taux',
        note: `Mensualité en FCFA pour la durée de la ligne et le taux de la colonne. ${NOTE_GRILLE}`,
        durees,
        libelleDuree: (d) => `${nombre(d, 2)} mois`,
        valeur: (d, t) => mensualiteEmprunt(capital, t, d).mensualite,
        duree: mois,
        taux,
      }),
      grilleDureeTaux({
        titre: 'Le total des intérêts pour d’autres durées et d’autres taux',
        note: `Total des intérêts en FCFA pour la durée de la ligne et le taux de la colonne. ${NOTE_GRILLE}`,
        durees,
        libelleDuree: (d) => `${nombre(d, 2)} mois`,
        valeur: (d, t) => mensualiteEmprunt(capital, t, d).interets,
        duree: mois,
        taux,
      }),
    ],
    annexe: echeancierEmprunt(capital, taux, mois),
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

/**
 * Instants des points d'une courbe : de 0 à la durée, à intervalles égaux, la
 * fin comprise (2,5 ans compte sa dernière demi-année). Une demi-année entre
 * deux points jusqu'à 15 ans, trente intervalles au-delà.
 */
function instants(annees: number): number[] {
  const k = Math.max(2, Math.min(30, Math.round(annees * 2)));
  return Array.from({ length: k + 1 }, (_, i) => (annees * i) / k);
}

/**
 * Fins de période des tableaux année par année : chaque fin d'année, puis la fin
 * de la durée si elle tombe en cours d'année (2,5 ans). Au-delà de 20 ans, une
 * ligne tous les deux ans (au-delà de 40 ans, tous les quelques ans) : vingt
 * lignes au plus, en deux colonnes, pour que le tableau tienne sur la page 2.
 */
export function pasDesAnnees(annees: number): number {
  return annees > 40 ? Math.ceil(annees / 20) : annees > 20 ? 2 : 1;
}

function finsDePeriode(annees: number): number[] {
  const pas = pasDesAnnees(annees);
  const fins: number[] = [];
  for (let a = pas; a <= annees + 1e-9; a += pas) fins.push(a);
  if (!fins.length || Math.abs(fins[fins.length - 1]! - annees) > 1e-9) fins.push(annees);
  return fins;
}

/* ─── Intérêts simples ─── */

export function lettreInteretsSimples({ capital, taux, annees }: { capital: number; taux: number; annees: number }): LettrePdf {
  const annuel = capital * (taux / 100);
  const interets = annuel * annees;
  const composes = capital * (Math.pow(1 + taux / 100, annees) - 1);
  const temps = instants(annees);
  const simples = temps.map((a) => annuel * a);
  const enComposes = temps.map((a) => capital * (Math.pow(1 + taux / 100, a) - 1));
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
    grilles: [
      grilleDureeTaux({
        titre: 'Les intérêts gagnés pour d’autres durées et d’autres taux',
        note: `Intérêts gagnés en FCFA pour la durée de la ligne et le taux de la colonne. ${NOTE_GRILLE}`,
        durees: autour([1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40], annees),
        libelleDuree: ans,
        valeur: (d, t) => capital * (t / 100) * d,
        duree: annees,
        taux,
      }),
    ],
  };
}

/** Titre du tableau de la page 2 quand il saute des années. */
const titreDesAnnees = (annees: number) => {
  const pas = pasDesAnnees(annees);
  return pas === 1 ? undefined : `Tous les ${pas} ans`.replace('Tous les 2 ans', 'Tous les deux ans');
};

/** Le tableau de la page 2 : intérêts de chaque année, intérêts cumulés et montant total. */
export function tableauInteretsSimples(capital: number, taux: number, annees: number): TableauPdf {
  const annuel = capital * (taux / 100);
  const fins = finsDePeriode(annees);
  return {
    titre: titreDesAnnees(annees),
    head: ['Durée', 'Intérêts gagnés', 'Intérêts cumulés', 'Montant total'],
    body: fins.map((a, i) => [ans(a), montant(annuel * (a - (i ? fins[i - 1]! : 0))), montant(annuel * a), montant(capital + annuel * a)]),
    largeurs: ['16%', '28%', '28%', '28%'],
    note: 'Intérêts gagnés pendant la période, leur cumul et le montant total à la fin, en FCFA.',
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
  /** Valeur et sommes investies (capital et versements) à la fin de chaque mois, mois 0 compris. */
  const parMois = [{ valeur: capital, investi: capital }];
  for (let m = 1; m <= Math.round(annees * 12); m += 1) {
    solde *= 1 + mensuel;
    if (tous && m % tous === 0) {
      solde += versement;
      verse += versement;
    }
    parMois.push({ valeur: solde, investi: capital + verse });
  }
  const finsDAnnee = parMois.filter((_, m) => m % 12 === 0);
  return {
    final: solde,
    verse,
    investi: capital + verse,
    interets: solde - capital - verse,
    parAnnee: finsDAnnee.map((p) => p.valeur),
    investiParAnnee: finsDAnnee.map((p) => p.investi),
    parMois,
  };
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
  const dernier = e.parMois.length - 1;
  // Points à intervalles égaux jusqu'au dernier mois, sa dernière demi-année comprise.
  const points = instants(annees).map((a) => e.parMois[Math.min(dernier, Math.round(a * 12))]!);
  const valeurs = points.map((p) => p.valeur);
  const investis = points.map((p) => p.investi);
  const interetsComposes = points.map((p) => p.valeur - p.investi);
  const interetsSimples = instants(annees).map((a) => capital * (taux / 100) * a);
  const graphique: GraphiquePdf = avecVersements
    ? {
        type: 'courbe',
        titre: 'La valeur de l’épargne, année après année',
        axe: axeHorizontal(annees, 'année'),
        max: Math.max(...valeurs),
        series: [
          { nom: 'Valeur de l’épargne', points: valeurs, style: 'plein' },
          { nom: 'Capital et versements', points: investis, style: 'tirets' },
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
          { label: 'Total investi', value: fcfa(e.investi) },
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
    grilles: [
      grilleDureeTaux({
        titre: 'Le montant final pour d’autres durées et d’autres taux',
        note: `Montant final en FCFA${avecVersements ? ' avec les mêmes versements,' : ''} pour la durée de la ligne et le taux de la colonne. ${NOTE_GRILLE}`,
        durees: autour([1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40], annees),
        libelleDuree: ans,
        valeur: (d, t) => epargneComposee(capital, t, d, parAn, versement, frequence).final,
        duree: annees,
        taux,
      }),
    ],
  };
}

/** Le tableau de la page 2 : chaque année (et la dernière demi-année), versements, intérêts et valeur. */
export function tableauInteretsComposes(
  capital: number,
  taux: number,
  annees: number,
  parAn: number,
  versement = 0,
  frequence = 0,
): TableauPdf {
  const e = epargneComposee(capital, taux, annees, parAn, versement, frequence);
  const dernier = e.parMois.length - 1;
  const avec = versement > 0 && frequence > 0;
  const mois = finsDePeriode(annees).map((a) => Math.min(dernier, Math.round(a * 12)));
  const body = mois.map((m, i) => {
    const avant = e.parMois[i ? mois[i - 1]! : 0]!;
    const p = e.parMois[m]!;
    const cumules = p.valeur - p.investi;
    const periode = cumules - (avant.valeur - avant.investi);
    return avec
      ? [ans(m / 12), montant(p.investi - avant.investi), montant(periode), montant(p.valeur)]
      : [ans(m / 12), montant(periode), montant(cumules), montant(p.valeur)];
  });
  return {
    titre: titreDesAnnees(annees),
    head: avec ? ['Durée', 'Versements', 'Intérêts gagnés', 'Valeur atteinte'] : ['Durée', 'Intérêts gagnés', 'Intérêts cumulés', 'Valeur atteinte'],
    body,
    largeurs: ['16%', '28%', '28%', '28%'],
    note: avec
      ? 'Versements et intérêts gagnés pendant la période, puis la valeur atteinte à la fin, en FCFA.'
      : 'Intérêts gagnés pendant la période, leur cumul et la valeur atteinte à la fin, en FCFA.',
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
  /** Abattement pour charges de famille, de 0 à 0,30. */
  tauxCharges: number;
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

/**
 * Le même salaire calculé pour d'autres réglages, par le simulateur lui-même :
 * de 0 à 7 personnes à charge (côté salarié), pour d'autres salaires bruts (côté
 * employeur).
 */
/** Les salaires bruts du tableau de l'employeur : le brut saisi entre ses voisins usuels. */
export function brutsVoisins(brut: number): number[] {
  return autour([50_000, 75_000, 100_000, 150_000, 200_000, 250_000, 300_000, 400_000, 500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000], brut);
}

export interface AutresSalaires {
  parCharges?: CalculSalaire[];
  parBrut?: CalculSalaire[];
}

export function lettreSalaire(c: CalculSalaire, mode: 'salarie' | 'employeur', itsAvecUneCharge: number, autres: AutresSalaires = {}): LettrePdf {
  if (mode === 'employeur') {
    const bruts = autres.parBrut ?? [];
    return {
      phrase: `Un salaire brut de ${fcfa(c.brut)} coûte ${fcfa(c.coutTotal)} par mois à l’employeur.`,
      chiffres: [
        { label: 'Coût total employeur', value: fcfa(c.coutTotal) },
        { label: 'Charges patronales', value: fcfa(c.chargesPat) },
        { label: 'Surcoût par rapport au brut', value: pctFixe(c.surcout, 2) },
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
        `Les charges patronales ajoutent ${fcfa(c.chargesPat)} au salaire brut, soit ${pctFixe(c.surcout, 2)}.`,
        `Sur un an, le poste coûte ${fcfa(c.coutTotal * 12)}.`,
        `Le salarié touche ${fcfa(c.salaireNet)} nets par mois.`,
      ],
      methode: methodeSalaire(c),
      sources: SOURCES_SALAIRE,
      grilles:
        bruts.length > 1
          ? [
              {
                titre: 'Le coût pour d’autres salaires bruts',
                note: 'Mêmes taux de la CNSS et mêmes charges de famille. Montants en FCFA ; en gras, la simulation de ce document.',
                entetes: ['Salaire brut', ...bruts.map((x) => montant(x.brut))],
                lignes: [
                  ['Charges patronales', ...bruts.map((x) => montant(x.chargesPat))],
                  ['Coût total employeur', ...bruts.map((x) => montant(x.coutTotal))],
                  ['Salaire net perçu', ...bruts.map((x) => montant(x.salaireNet))],
                ],
                actuelle: bruts.some((x) => x.brut === c.brut) ? { colonne: bruts.findIndex((x) => x.brut === c.brut) + 1 } : undefined,
              },
            ]
          : undefined,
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
  const parCharges = autres.parCharges ?? [];
  return {
    phrase: `Sur un salaire brut de ${fcfa(c.brut)}, il reste ${fcfa(c.salaireNet)} nets chaque mois.`,
    chiffres: [
      { label: 'Salaire net perçu', value: fcfa(c.salaireNet) },
      { label: 'ITS retenu', value: fcfa(c.its) },
      { label: 'Taux effectif de prélèvement', value: pctFixe(c.tauxEffectif, 2) },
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
    grilles:
      parCharges.length > 1
        ? [
            {
              titre: 'Le salaire net pour chaque nombre de charges de famille',
              note: 'Même salaire brut et mêmes taux de la CNSS, seul l’abattement change. Montants en FCFA ; en gras, la simulation de ce document.',
              entetes: ['Charges de famille', ...parCharges.map((x) => String(x.charges))],
              lignes: [
                ['Abattement', ...parCharges.map((x) => pct(x.tauxCharges * 100, 0))],
                ['ITS retenu', ...parCharges.map((x) => montant(x.its))],
                ['Salaire net perçu', ...parCharges.map((x) => montant(x.salaireNet))],
              ],
              actuelle: parCharges.some((x) => x.charges === c.charges) ? { colonne: parCharges.findIndex((x) => x.charges === c.charges) + 1 } : undefined,
            },
          ]
        : undefined,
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

/** L'épargne d'aujourd'hui, puis ce que demanderaient 10, 15 et 20 % du revenu. */
function grilleObjectifs(revenus: number, reste: number, taux: number): GrillePdf | undefined {
  if (!(revenus > 0)) return undefined;
  const effort = (cible: number) => (cible - reste <= 0 ? 'Déjà atteint' : montant(cible - reste));
  const aujourdhui =
    reste >= 0
      ? [`Aujourd’hui, ${pctFixe(taux, 1)}`, montant(reste), montant(reste * 12), '0']
      : ['Aujourd’hui, en déficit', `−${montant(-reste)}`, `−${montant(-reste * 12)}`, '0'];
  return {
    titre: 'L’épargne pour d’autres objectifs',
    note: 'L’objectif est la part du revenu mise de côté chaque mois ; la dernière colonne donne l’effort mensuel en plus pour l’atteindre. Montants en FCFA ; en gras, la situation de ce document.',
    entetes: ['Objectif', 'Épargne par mois', 'Épargne sur un an', 'À épargner en plus'],
    lignes: [
      aujourdhui,
      ...[10, 15, 20].map((p) => {
        const cible = (revenus * p) / 100;
        return [pct(p, 0), montant(cible), montant(cible * 12), effort(cible)];
      }),
    ],
    actuelle: { ligne: 0 },
  };
}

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
      ? `Le taux d’épargne de ${pctFixe(taux, 1)} atteint l’objectif de 10 % que vise le simulateur.`
      : `Pour atteindre 10 % d’épargne, il faudrait mettre de côté ${fcfa(revenus * 0.1 - reste)} de plus par mois.`;

  const chiffres: LignePdf[] =
    reste >= 0
      ? [
          { label: 'Reste à épargner', value: fcfa(reste) },
          { label: 'Taux d’épargne', value: pctFixe(taux, 1) },
          parPersonneParJour !== null
            ? { label: 'Dépense par personne et par jour', value: fcfa(parPersonneParJour) }
            : { label: 'Total des dépenses', value: fcfa(depenses) },
        ]
      : [
          { label: 'Déficit mensuel', value: fcfa(-reste) },
          { label: 'Total des dépenses', value: fcfa(depenses) },
          { label: 'Revenu mensuel', value: fcfa(revenus) },
        ];

  const objectifs = grilleObjectifs(revenus, reste, taux);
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
    grilles: objectifs ? [objectifs] : undefined,
  };
}
