import type { PointDeCours } from '@/lib/cours-du-jour';

/**
 * Calculs de la page Bourse (maquette « S1 · Tableau de bord », choisie par
 * le propriétaire le 04/12/2026) : les périodes du graphique de la BRVM, ses graduations,
 * et le convertisseur du franc CFA. Fonctions pures, testées.
 */

/**
 * Le vert et le rouge des courbes (version « C · en couleur », choisie par
 * le propriétaire le 04/12/2026) : les mêmes que les variations du site (emerald-700 et
 * red-700 de Tailwind). La couleur dit seulement le sens, jamais un fond.
 */
export const COULEUR_HAUSSE = '#007a55';
export const COULEUR_BAISSE = '#c10007';

/** Les périodes du graphique de la BRVM Composite, dans l'ordre des boutons. */
export const PERIODES = [
  { cle: 'mois', libelle: '1 mois', texte: 'sur un mois', jours: 31 },
  { cle: 'trimestre', libelle: '3 mois', texte: 'sur trois mois', jours: 92 },
  { cle: 'an', libelle: '1 an', texte: 'sur un an', jours: 366 },
] as const;

export type Periode = (typeof PERIODES)[number];
export type ClePeriode = Periode['cle'];

const JOUR_MS = 86_400_000;

/**
 * L'historique peut commencer un peu après le début exact d'une période : un
 * week-end, un jour férié, une séance que le relevé n'a pas pu lire.
 */
const TOLERANCE_JOURS = 7;

const debutDePeriode = (serie: PointDeCours[], jours: number) =>
  new Date(Date.parse(serie.at(-1)!.date) - jours * JOUR_MS).toISOString().slice(0, 10);

/** Les points d'une période, jusqu'au dernier point de la série. */
export function pointsDeLaPeriode(serie: PointDeCours[], jours: number): PointDeCours[] {
  if (serie.length === 0) return [];
  const debut = debutDePeriode(serie, jours);
  return serie.filter((p) => p.date >= debut);
}

/**
 * L'historique couvre-t-il toute la période ? Sinon, son bouton reste grisé.
 * C'est le premier point de la période qui compte, pas celui de tout
 * l'historique : un relevé qui commence assez tôt mais s'interrompt juste
 * avant la période la fait partir plus tard. Le 23/12/2026, « 3 mois » partait
 * du 20 octobre, après un trou du 15 septembre au 20 octobre, et affichait sur
 * deux mois une baisse donnée « sur trois mois ».
 */
export function periodeCouverte(serie: PointDeCours[], jours: number): boolean {
  if (serie.length < 2) return false;
  const premier = pointsDeLaPeriode(serie, jours)[0];
  return premier !== undefined && Date.parse(premier.date) <= Date.parse(debutDePeriode(serie, jours)) + TOLERANCE_JOURS * JOUR_MS;
}

/** Variation en % du premier au dernier point ; null sans deux points. */
export function variationSurLaPeriode(points: PointDeCours[]): number | null {
  if (points.length < 2) return null;
  const premier = points[0]!.valeur;
  return premier ? ((points.at(-1)!.valeur - premier) / premier) * 100 : null;
}

/** Un pas rond (1, 2, 2,5, 5 ou 10 fois une puissance de dix), au moins égal au pas brut. */
export function pasRond(brut: number): number {
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const r = brut / puissance;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * puissance;
}

/**
 * Les graduations de l'axe des valeurs, de la plus basse à la plus haute : le
 * pas rond (1, 2, 2,5 ou 5 fois une puissance de dix) qui encadre tous les
 * points en trois à cinq intervalles avec le moins de vide possible. Avec un
 * pas choisi pour quatre intervalles « environ », l'axe montait à 600 pour des
 * clôtures plafonnant à 556 : près d'un tiers du graphique restait vide
 * (audit du 04/12/2026).
 */
export function graduations(min: number, max: number): number[] {
  if (!(max > min)) return [min];
  const etendue = max - min;
  const base = 10 ** Math.floor(Math.log10(etendue));
  let choix: { pas: number; bas: number; haut: number; perte: number } | null = null;
  for (const m of [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10]) {
    const pas = Number((m * base).toPrecision(6));
    const bas = Math.floor(min / pas) * pas;
    const haut = Math.ceil(max / pas) * pas;
    const intervalles = Math.round((haut - bas) / pas);
    if (intervalles < 3 || intervalles > 5) continue;
    const perte = (haut - bas) / etendue;
    if (!choix || perte < choix.perte - 1e-9) choix = { pas, bas, haut, perte };
  }
  const pas = choix?.pas ?? pasRond(etendue / 4);
  const bas = choix?.bas ?? Math.floor(min / pas) * pas;
  const haut = choix?.haut ?? Math.ceil(max / pas) * pas;
  const valeurs: number[] = [];
  for (let v = bas; v <= haut + pas / 2; v += pas) valeurs.push(Number(v.toFixed(10)));
  return valeurs;
}

/** Les décimales qu'il faut pour écrire les graduations : 0 pour un pas de 25, 1 pour 2,5, 2 pour 0,25. */
export function decimalesDesGraduations(echelle: number[]): number {
  if (echelle.length < 2) return 0;
  const pas = Number((echelle[1]! - echelle[0]!).toFixed(10));
  const texte = String(pas);
  return texte.includes('.') ? texte.length - texte.indexOf('.') - 1 : 0;
}

/**
 * Les morceaux d'une série séparés par un trou de plus de `ecartMaxJours`
 * jours. Un week-end ou un jour férié n'est pas un trou ; un relevé manquant
 * l'est (du 15 septembre au 20 octobre 2026, la BRVM n'a pas été relevée) : le
 * graphique ne trace pas une ligne droite à travers ce qu'il n'a pas vu.
 */
export function morceauxSansTrou(serie: PointDeCours[], ecartMaxJours = 5): PointDeCours[][] {
  const morceaux: PointDeCours[][] = [];
  for (const point of serie) {
    const courant = morceaux.at(-1);
    const precedent = courant?.at(-1);
    if (courant && precedent && (Date.parse(point.date) - Date.parse(precedent.date)) / JOUR_MS <= ecartMaxJours) courant.push(point);
    else morceaux.push([point]);
  }
  return morceaux;
}

/**
 * L'écart relatif le plus grand d'un groupe de séries (0,07 pour 7 %), au
 * moins `plancher` : les petites courbes d'un même tableau se tracent sur
 * cette échelle commune, pour qu'une livre presque immobile ne paraisse pas
 * bouger autant que le pétrole.
 */
export function amplitudeCommune(series: PointDeCours[][], plancher = 0.01): number {
  let amplitude = 0;
  for (const serie of series) {
    if (serie.length < 2) continue;
    const valeurs = serie.map((p) => p.valeur);
    const min = Math.min(...valeurs);
    const max = Math.max(...valeurs);
    const centre = (min + max) / 2;
    if (centre > 0) amplitude = Math.max(amplitude, (max - min) / centre);
  }
  return Math.max(amplitude, plancher);
}

/** Un montant saisi (« 100 000 », « 2500,5 ») ; null si ce n'est pas un montant positif. */
export function lireMontant(texte: string): number | null {
  const brut = texte.replace(/[\s  ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(brut)) return null;
  return Number(brut);
}

/**
 * Un montant en FCFA dans une autre monnaie : `fcfaParUnite` est ce que vaut
 * une unité de cette monnaie en FCFA (655,957 pour l'euro). Null sans cours.
 */
export function convertirFcfa(montant: number | null, fcfaParUnite: number | null): number | null {
  if (montant === null || !fcfaParUnite || !Number.isFinite(fcfaParUnite) || fcfaParUnite <= 0) return null;
  return montant / fcfaParUnite;
}

/**
 * Un nombre écrit à la française, comme Intl en fr-FR (espace fine insécable
 * entre les milliers, virgule décimale), mais identique sur le serveur et dans
 * tous les navigateurs : les composants interactifs l'affichent des deux côtés.
 */
export function ecrireNombre(valeur: number, decimales: number): string {
  const [entier, decimal] = Math.abs(valeur).toFixed(decimales).split('.');
  const groupes = entier!.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const negatif = valeur < 0 && Number(Math.abs(valeur).toFixed(decimales)) !== 0;
  return `${negatif ? '−' : ''}${groupes}${decimal ? `,${decimal}` : ''}`;
}

/**
 * Une somme en francs CFA : sans centimes à partir de mille francs, comme on
 * les compte (100 euros font 65 596 FCFA) ; avec, en dessous, où ils pèsent
 * (1 euro fait 655,96 FCFA, 100 nairas 43,93 FCFA).
 */
export function ecrireMontantFcfa(valeur: number): string {
  return ecrireNombre(valeur, Math.abs(valeur) < 1000 ? 2 : 0);
}

/**
 * Un montant en FCFA écrit en milliards, sans décimale à partir de cent
 * milliards : « 18 798 milliards de FCFA ». Sous deux, une fois arrondi, le mot
 * reste au singulier : « 1,9 milliard de FCFA », jamais « 1,9 milliards »
 * (séance du 22/12/2026, page Bourse).
 */
export function ecrireMilliardsFcfa(fcfa: number): string {
  const milliards = fcfa / 1e9;
  const decimales = Math.abs(milliards) >= 100 ? 0 : 1;
  const unite = Number(Math.abs(milliards).toFixed(decimales)) < 2 ? 'milliard' : 'milliards';
  return `${ecrireNombre(milliards, decimales)}\u00a0${unite} de\u00a0FCFA`;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 3 décembre », « 1er décembre » : le jour et le mois, insécables. */
export function jourMoisFr(iso: string): string {
  const [, mois, jour] = iso.split('-').map(Number);
  return `${jour === 1 ? '1er' : jour}\u00a0${MOIS[mois! - 1]}`;
}

/**
 * « au 3 décembre » : la date d'un cours plus ancien que ceux de sa carte,
 * insécable. Avec l'année, « au » restait seul en fin de ligne sur téléphone
 * (« 100 nairas, au » puis « 3 décembre 2026 », 04/12/2026).
 */
export function auJourFr(iso: string): string {
  return `au\u00a0${jourMoisFr(iso)}`;
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 2026-09-02 » en « 2 sept. » ; le premier du mois s'écrit « 1er ». */
export function dateCourteFr(iso: string): string {
  const [, mois, jour] = iso.split('-').map(Number);
  return `${jour === 1 ? '1er' : jour} ${MOIS_COURTS[mois! - 1]}`;
}
