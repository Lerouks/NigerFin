/**
 * Quel rappel de fin d'accès NFI+ envoyer aujourd'hui (décision du propriétaire du
 * 07/12/2026) : 7 jours avant pour les formules de 3 mois et d'un an, 3 jours avant,
 * le jour de la fin, et 3 jours après si l'accès n'a pas été prolongé. Les
 * jours se comptent sur le calendrier de Niamey, comme les dates des mails.
 */

export type Rappel = 'j-7' | 'j-3' | 'j0' | 'j+3';

const JOUR = 24 * 60 * 60 * 1000;

/** « 2027-03-07 » : la date du jour à Niamey. */
export function jourANiamey(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'Africa/Niamey' });
}

/** Nombre de jours de calendrier de a à b (positif si b est après a). */
export function ecartEnJours(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / JOUR);
}

export function rappelDuJour(
  acces: { subscription_status: string; subscription_start: string | null; subscription_end: string | null },
  maintenant: Date,
  formule?: string | null,
): Rappel | null {
  if (!acces.subscription_end) return null;
  const fin = new Date(acces.subscription_end);
  const jours = ecartEnJours(jourANiamey(maintenant), jourANiamey(fin));
  const actif = acces.subscription_status === 'active';

  if (jours === 7 && actif) {
    // Un mois payé n'a pas de rappel à 7 jours : il tomberait au premier quart
    // de l'accès. Sans formule (accès offert par l'admin), la durée décide.
    if (formule === 'quarterly' || formule === 'yearly') return 'j-7';
    if (formule === 'monthly') return null;
    const debut = acces.subscription_start ? new Date(acces.subscription_start).getTime() : NaN;
    return Number.isFinite(debut) && fin.getTime() - debut >= 60 * JOUR ? 'j-7' : null;
  }
  if (jours === 3 && actif) return 'j-3';
  if (jours === 0 && (actif || acces.subscription_status === 'expired')) return 'j0';
  if (jours === -3 && acces.subscription_status === 'expired') return 'j+3';
  return null;
}
