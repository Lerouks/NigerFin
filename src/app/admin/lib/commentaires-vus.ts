'use client';

/**
 * La cloche du cockpit : les commentaires des lecteurs arrivés depuis la
 * dernière visite de la page Commentaires. Choix du propriétaire le 04/12/2026 : une
 * notification dans le cockpit seulement, jamais de mail. La date de la
 * dernière visite reste dans ce navigateur (rien n'est écrit en base) : chaque
 * appareil a donc sa propre cloche.
 */
const CLE = 'nfi_cockpit_commentaires_vus';
export const EVENEMENT_VUS = 'nfi-commentaires-vus';

/** La date de la dernière visite ; à la toute première, maintenant (rien d'ancien ne sonne). */
export function lireDerniereVisite(): string {
  try {
    const valeur = localStorage.getItem(CLE);
    if (valeur && !Number.isNaN(Date.parse(valeur))) return valeur;
    const maintenant = new Date().toISOString();
    localStorage.setItem(CLE, maintenant);
    return maintenant;
  } catch {
    return new Date().toISOString();
  }
}

/** À l'ouverture de la page Commentaires : tout est vu, la cloche se tait. */
export function marquerCommentairesVus(): void {
  try {
    localStorage.setItem(CLE, new Date().toISOString());
    window.dispatchEvent(new Event(EVENEMENT_VUS));
  } catch {
    // Navigation privée sans stockage : la cloche se remettra à zéro au prochain chargement.
  }
}
