import type { PointDeCours } from '@/lib/cours-du-jour';

/**
 * Calculs de la page Bourse (maquette « S1 · Tableau de bord », choisie par
 * Raouf le 04/12/2026) : les périodes du graphique de la BRVM, ses graduations,
 * et le convertisseur du franc CFA. Fonctions pures, testées.
 */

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

/** L'historique couvre-t-il toute la période ? Sinon, son bouton reste grisé. */
export function periodeCouverte(serie: PointDeCours[], jours: number): boolean {
  if (serie.length < 2) return false;
  return Date.parse(serie[0]!.date) <= Date.parse(debutDePeriode(serie, jours)) + TOLERANCE_JOURS * JOUR_MS;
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
 * Les graduations de l'axe des valeurs, de la plus basse à la plus haute :
 * environ quatre intervalles ronds qui encadrent tous les points.
 */
export function graduations(min: number, max: number): number[] {
  if (!(max > min)) return [min];
  const pas = pasRond((max - min) / 4);
  const bas = Math.floor(min / pas) * pas;
  const haut = Math.ceil(max / pas) * pas;
  const valeurs: number[] = [];
  for (let v = bas; v <= haut + pas / 2; v += pas) valeurs.push(Number(v.toFixed(10)));
  return valeurs;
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

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/**
 * « au 3 décembre » : la date d'un cours plus ancien que ceux de sa carte,
 * insécable. Avec l'année, « au » restait seul en fin de ligne sur téléphone
 * (« 100 nairas, au » puis « 3 décembre 2026 », 04/12/2026).
 */
export function auJourFr(iso: string): string {
  const [, mois, jour] = iso.split('-').map(Number);
  return `au\u00a0${jour === 1 ? '1er' : jour}\u00a0${MOIS[mois! - 1]}`;
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 2026-09-02 » en « 2 sept. » ; le premier du mois s'écrit « 1er ». */
export function dateCourteFr(iso: string): string {
  const [, mois, jour] = iso.split('-').map(Number);
  return `${jour === 1 ? '1er' : jour} ${MOIS_COURTS[mois! - 1]}`;
}
