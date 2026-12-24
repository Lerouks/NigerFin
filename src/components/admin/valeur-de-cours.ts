/**
 * Valeurs des cours saisies dans l'admin (Site, Marchés), lues de la même
 * façon par l'écran et par la route /api/admin/market-data.
 *
 * Avant le 23/12/2026, une saisie vide valait 0 : vider la valeur d'un cours
 * puis enregistrer mettait 0 en base, et la variation recalculée (-100 %)
 * partait sur le site public. Une valeur absente se dit désormais null, et
 * elle n'est jamais enregistrée à la place d'un chiffre.
 */

export const VALEUR_MANQUANTE = 'Indiquez la valeur du cours.';
export const VALEUR_ILLISIBLE = 'Valeur illisible. Écrivez un nombre, par exemple 655,96.';

/**
 * Une valeur tapée : virgule ou point pour les décimales, espaces de milliers
 * permises (« 1 234,56 »). null si elle est vide, réduite à « - », ou illisible.
 */
export function lireValeurDeCours(saisie: unknown): number | null {
  if (typeof saisie === 'number') return Number.isFinite(saisie) ? saisie : null;
  if (typeof saisie !== 'string') return null;
  const nettoyee = saisie.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(nettoyee)) return null;
  const n = Number(nettoyee);
  return Number.isFinite(n) ? n : null;
}

/** La saisie est vide (ou réduite à un signe) : rien n'a été tapé. */
function saisieVide(saisie: string): boolean {
  const t = saisie.trim();
  return t === '' || t === '-';
}

/**
 * Ce que l'écran envoie pour la valeur : un nombre, rien du tout (undefined,
 * la valeur en base ne change pas), ou un refus expliqué. Une ligne déjà
 * « indisponible » (valeur nulle en base, faute de source fiable) peut être
 * modifiée sans inventer de valeur : le champ vide la laisse indisponible.
 */
export function valeurAEnvoyer(
  saisie: string,
  valeurActuelle: number | null | undefined,
  creation: boolean,
): { ok: true; valeur: number | undefined } | { ok: false; message: string } {
  const lue = lireValeurDeCours(saisie);
  if (lue !== null) return { ok: true, valeur: lue };
  if (!saisieVide(saisie)) return { ok: false, message: VALEUR_ILLISIBLE };
  if (!creation && (valeurActuelle === null || valeurActuelle === undefined)) return { ok: true, valeur: undefined };
  return { ok: false, message: VALEUR_MANQUANTE };
}

export interface VariationAffichee {
  /** Par exemple « +1,25 % », « -0,40 % » ou « 0,00 % ». */
  texte: string;
  sens: 'hausse' | 'baisse' | 'stable';
}

/**
 * La variation telle que l'écran l'affiche, au format français, ou null si
 * elle n'a pas été mesurée : rien ne s'affiche alors, au lieu d'un « +0.00% »
 * vert qui affirmait une stabilité que personne n'avait mesurée.
 */
export function variationAffichee(changePercent: unknown): VariationAffichee | null {
  if (changePercent === null || changePercent === undefined || changePercent === '') return null;
  const n = Number(changePercent);
  if (!Number.isFinite(n)) return null;
  const arrondi = Math.round(n * 100) / 100;
  const sens = arrondi > 0 ? 'hausse' : arrondi < 0 ? 'baisse' : 'stable';
  const chiffres = Math.abs(arrondi).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signe = sens === 'hausse' ? '+' : sens === 'baisse' ? '-' : '';
  return { texte: `${signe}${chiffres}\u00a0%`, sens };
}
