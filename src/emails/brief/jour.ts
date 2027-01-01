/**
 * Le jour d'un numéro du Relevé NFI, lu dans la date écrite en haut du mail.
 *
 * Choix du propriétaire du 01/01/2027 : le numéro du lundi s'ouvre sur la citation ; une
 * newsletter envoyée un autre jour n'a pas de citation et s'ouvre sur la semaine en chiffres.
 * La date de l'en-tête décide, parce que c'est celle que l'abonné lit ; l'éditeur la remplit
 * quand on choisit le jour du départ, et un numéro programmé dont la date ne correspond pas
 * à ce jour est refusé.
 */

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const RE_DATE = new RegExp(`(\\d{1,2})(?:er)?[\\s\\u00a0]+(${MOIS.join('|')})[\\s\\u00a0]+(\\d{4})`, 'i');
const RE_JOUR = new RegExp(`(${JOURS.join('|')})`, 'i');

const midi = (date: string) => new Date(`${date}T12:00:00Z`);

/** « vendredi 11 décembre », « vendredi 1er janvier », à partir de « 2027-01-01 ». */
export function jourEnLettres(date: string): string {
  const d = midi(date);
  const n = d.getUTCDate();
  return `${JOURS[d.getUTCDay()]} ${n === 1 ? '1er' : n} ${MOIS[d.getUTCMonth()]}`;
}

/** La date telle qu'elle s'écrit en haut du mail : « Lundi 4 janvier 2027 ». */
export const dateDuMail = (date: string): string =>
  `${jourEnLettres(date).replace(/^./, (c) => c.toUpperCase())} ${midi(date).getUTCFullYear()}`;

/** « Lundi 4 janvier 2027 » donne « 2027-01-04 » ; null quand aucune vraie date ne s'y lit. */
export function lireDate(libelle: string): string | null {
  const m = RE_DATE.exec(libelle);
  if (!m) return null;
  const date = `${m[3]}-${String(MOIS.indexOf(m[2]!.toLowerCase()) + 1).padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  const d = midi(date);
  // « 31 février » se lit, mais ce jour n'existe pas.
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date) ? date : null;
}

/** Vrai pour le numéro du lundi, le seul qui porte la citation. */
export function estUnLundi(libelle: string): boolean {
  const date = lireDate(libelle);
  return date ? midi(date).getUTCDay() === 1 : /^\s*lundi(?![\p{L}])/iu.test(libelle);
}

/** Le dernier jour de Bourse (du lundi au vendredi) avant une date AAAA-MM-JJ : vendredi pour un lundi, mercredi pour un jeudi. */
export function veilleDeBourse(date: string): string {
  const d = midi(date);
  do d.setUTCDate(d.getUTCDate() - 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

/**
 * La date à écrire en haut du mail quand celle qui s'y trouve est fausse : un autre jour que
 * celui du départ, ou un jour de la semaine qui ne va pas avec la date. Sinon, null.
 */
export function dateACorriger(libelle: string, depart?: string | null): string | null {
  const ecrite = lireDate(libelle);
  if (!ecrite) return null;
  const voulue = depart?.slice(0, 10) || ecrite;
  const jour = RE_JOUR.exec(libelle)?.[1]?.toLowerCase();
  const juste = dateDuMail(voulue);
  return ecrite === voulue && (!jour || juste.toLowerCase().startsWith(jour)) ? null : juste;
}
