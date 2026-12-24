import { safeNextPath } from '@/lib/validation';

/**
 * La page à retrouver après un nouveau mot de passe (le paiement, un article).
 * Le lien du mail passe par /auth/confirm, qui ne la connaît pas : elle reste
 * dans le navigateur qui a fait la demande. Ouvert ailleurs (Gmail sur
 * iPhone), le lien mène à la page par défaut, « Mon compte » ou le cockpit.
 */
const CLE = 'nfi-suite-mot-de-passe';

export function garderSuiteMotDePasse(suite: string | null | undefined): void {
  try {
    if (suite && safeNextPath(suite) !== '/') localStorage.setItem(CLE, safeNextPath(suite));
    else localStorage.removeItem(CLE);
  } catch {
    // Stockage fermé (navigation privée) : la page par défaut.
  }
}

/** La page gardée, une seule fois : elle est effacée à la lecture. */
export function reprendreSuiteMotDePasse(): string | null {
  try {
    const suite = localStorage.getItem(CLE);
    localStorage.removeItem(CLE);
    return suite ? safeNextPath(suite) : null;
  } catch {
    return null;
  }
}
