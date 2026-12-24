import { SESSION_EXPIREE } from '@/lib/api/messages';

/**
 * La phrase montrée quand la demande de paiement (/api/ipaymoney/checkout)
 * est refusée. La route écrit pour le lecteur ses refus 400 (case à cocher,
 * durée inconnue), 401 (session expirée), 429 (trop de tentatives) et 503
 * (paiement indisponible) : ces phrases sont relayées. Toute autre réponse
 * (erreur interne, page d'erreur de l'hébergeur, corps illisible) donne la
 * phrase générale : avant le 23/12/2026, la page affichait tel quel ce que
 * la réponse contenait, « Erreur serveur » compris.
 */

export const PAIEMENT_NON_DEMARRE = 'Le paiement n’a pas pu démarrer. Réessayez dans un instant.';

const RELAYES = new Set([400, 401, 429, 503]);

export function messageEchecDemarrage(statut: number, corps: unknown): string {
  const texte = corps && typeof corps === 'object' ? (corps as { error?: unknown }).error : undefined;
  if (RELAYES.has(statut) && typeof texte === 'string' && texte.trim()) return texte.trim();
  if (statut === 401) return SESSION_EXPIREE;
  return PAIEMENT_NON_DEMARRE;
}
