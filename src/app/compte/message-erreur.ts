import { SESSION_EXPIREE } from '@/lib/api/messages';

/**
 * Ce que « Mon compte » montre quand une route refuse une action. Une route
 * répond souvent une phrase écrite pour le lecteur (« Le mot de passe actuel
 * est incorrect. »), parfois encore un message technique (« Corps de requête
 * invalide », « Requête invalide. », « Erreur lors de la mise à jour.
 * Veuillez réessayer. »), que la page affichait tel quel avant le
 * 23/12/2026. Seule une phrase lisible passe ; sinon, la phrase prévue par la
 * page pour cette action.
 */

/** Mots d'un message technique, jamais d'une phrase écrite pour le lecteur. */
const TECHNIQUE = /\b(?:requête|request|json|uuid|null|undefined|not configured|unauthorized|forbidden)\b|non authentifié|non autorisé/i;

/** Une phrase écrite pour le lecteur : majuscule, point final, sans « Veuillez » ni vocabulaire technique, jamais « Erreur … ». */
export function estUnePhraseLisible(texte: string): boolean {
  const t = texte.trim();
  return (
    /^\p{Lu}/u.test(t) &&
    /[.!?…][»”)]?$/.test(t) &&
    !/^erreur\b/i.test(t) &&
    !/veuillez/i.test(t) &&
    !TECHNIQUE.test(t)
  );
}

export function messageDuServeur(statut: number, corps: unknown, defaut: string): string {
  if (statut === 401) return SESSION_EXPIREE;
  const texte = corps && typeof corps === 'object' ? (corps as { error?: unknown }).error : undefined;
  return typeof texte === 'string' && estUnePhraseLisible(texte) ? texte.trim() : defaut;
}
