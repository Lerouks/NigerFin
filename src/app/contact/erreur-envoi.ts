/**
 * La phrase montrée quand le formulaire de contact n'est pas parti. La route
 * explique elle-même ses refus 400 (le champ à corriger, le contrôle
 * anti-robots) et 503 (message non transmis) : ces phrases sont relayées.
 * Toute autre réponse (« Erreur serveur », page d'erreur sans corps) garde une
 * phrase claire, jamais un message technique.
 */

export const ECHEC_ENVOI = 'Le message n’a pas pu être envoyé. Réessayez dans un instant.';
export const TROP_DE_MESSAGES = 'Vous avez envoyé trop de messages. Réessayez dans une heure.';

const RELAYES = new Set([400, 503]);

export function messageDErreurEnvoi(statut: number, corps: unknown): string {
  // 429 : la limite de dix messages par heure ; la phrase de la route disait « Veuillez ».
  if (statut === 429) return TROP_DE_MESSAGES;
  const texte = corps && typeof corps === 'object' ? (corps as { error?: unknown }).error : undefined;
  if (RELAYES.has(statut) && typeof texte === 'string' && texte.trim()) return texte.trim();
  return ECHEC_ENVOI;
}
