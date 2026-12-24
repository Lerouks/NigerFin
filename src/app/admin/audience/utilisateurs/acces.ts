/**
 * Les règles d'un accès NFI+ ouvert, prolongé ou raccourci depuis l'admin.
 * L'écran des utilisateurs et la route /api/admin/users les partagent : la
 * date annoncée avant le clic est celle que la base enregistre.
 *
 * Avant, l'écran comptait toujours depuis aujourd'hui alors que le serveur
 * prolongeait un accès en cours depuis sa fin : un mois offert le 23 décembre
 * à un accès qui finissait le 12 janvier s'annonçait jusqu'au 23 janvier et
 * courait jusqu'au 12 février. Et « -5 » jours offrait un mois entier
 * (constat du 23/12/2026).
 */

export const JOURS_MAX = 366;

/** Les durées en mois que l'admin peut offrir. */
export const DUREES_EN_MOIS = [1, 3, 6, 12] as const;

const UN_JOUR = 24 * 60 * 60 * 1000;

/** Un nombre de jours saisi : un entier de 1 à 366, sinon null. « -5 », « 2,5 » et « 0 » sont refusés. */
export function joursValides(saisie: unknown): number | null {
  const texte = typeof saisie === 'number' ? String(saisie) : typeof saisie === 'string' ? saisie.trim() : '';
  if (!/^\d{1,3}$/.test(texte)) return null;
  const jours = Number(texte);
  return jours >= 1 && jours <= JOURS_MAX ? jours : null;
}

/** Une durée en mois : 1, 3, 6 ou 12, sinon null. */
export function dureeValide(saisie: unknown): number | null {
  const texte = typeof saisie === 'number' ? String(saisie) : typeof saisie === 'string' ? saisie.trim() : '';
  if (!/^\d{1,2}$/.test(texte)) return null;
  const mois = Number(texte);
  return (DUREES_EN_MOIS as readonly number[]).includes(mois) ? mois : null;
}

/** Ce que le profil dit de l'accès NFI+. */
export interface AccesDuProfil {
  subscription_status?: string | null;
  subscription_end?: string | null;
}

/** La fin d'un accès qui court encore, ou null s'il est coupé, expiré ou sans date. */
export function finEnCours(acces: AccesDuProfil | null | undefined, maintenant: Date = new Date()): Date | null {
  if (acces?.subscription_status !== 'active' || !acces.subscription_end) return null;
  const fin = new Date(acces.subscription_end);
  return Number.isFinite(fin.getTime()) && fin.getTime() > maintenant.getTime() ? fin : null;
}

export type Ajout = { mois: number } | { jours: number };

/**
 * La période d'un accès ouvert ou prolongé par l'admin. Un accès qui court
 * encore se prolonge depuis sa fin, comme un paiement (periodePayee) : aucun
 * jour n'est perdu. Un accès coupé repart de maintenant.
 */
export function periodeOfferte(
  acces: AccesDuProfil | null | undefined,
  ajout: Ajout,
  maintenant: Date = new Date(),
): { debut: Date; fin: Date; prolonge: boolean } {
  const enCours = finEnCours(acces, maintenant);
  const fin = new Date((enCours ?? maintenant).getTime());
  if ('jours' in ajout) fin.setUTCDate(fin.getUTCDate() + ajout.jours);
  else fin.setUTCMonth(fin.getUTCMonth() + ajout.mois);
  return { debut: new Date(maintenant.getTime()), fin, prolonge: enCours !== null };
}

/**
 * La fin d'un accès après le retrait de jours (le remboursement de jours
 * offerts après une panne, que demande la carte des Paiements). Null quand
 * l'accès ne court pas, ou quand la nouvelle fin ne serait plus dans le futur :
 * un retrait ne coupe jamais un accès, la rétrogradation en Lecteur gratuit
 * est faite pour cela.
 */
export function finApresRetrait(
  acces: AccesDuProfil | null | undefined,
  jours: number,
  maintenant: Date = new Date(),
): Date | null {
  const enCours = finEnCours(acces, maintenant);
  if (!enCours) return null;
  const fin = new Date(enCours.getTime());
  fin.setUTCDate(fin.getUTCDate() - jours);
  return fin.getTime() > maintenant.getTime() ? fin : null;
}

/** Le nombre de jours entiers qu'on peut retirer à un accès en cours sans le couper (0 s'il ne court pas). */
export function joursRetirables(acces: AccesDuProfil | null | undefined, maintenant: Date = new Date()): number {
  const enCours = finEnCours(acces, maintenant);
  if (!enCours) return 0;
  const reste = enCours.getTime() - maintenant.getTime();
  // Exactement 3 jours restants : en retirer 3 finirait à l'instant même, donc 2.
  return Math.min(JOURS_MAX, Math.max(0, Math.ceil(reste / UN_JOUR) - 1));
}

/** « 23 janvier 2027 », à l'heure de Niamey. */
export function dateDeFin(date: Date | string): string {
  const texte = new Date(date).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Niamey',
  });
  return texte.replace(/^1 /, '1er ').replace(/ /g, '\u00a0');
}

/** « 1 utilisateur », « 57 utilisateurs » : le pluriel français commence à deux. */
export function compte(nombre: number, singulier: string, pluriel: string): string {
  const chiffre = new Intl.NumberFormat('fr-FR').format(nombre).replace(/[\u00a0 ]/g, '\u202f');
  return `${chiffre}\u00a0${nombre >= 2 ? pluriel : singulier}`;
}
