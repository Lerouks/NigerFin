/**
 * Les statuts d'iPay Money, lus à l'identique par le serveur (rappel et
 * tâche de nuit) et par la page de paiement (message de la fenêtre iPay).
 * Module sans dépendance, pour ne rien ajouter au code envoyé au navigateur.
 */

/** Statuts iPay considérés comme un paiement réussi. */
export function isIPaySucceeded(status: string | undefined | null): boolean {
  return status === 'succeeded' || status === 'success' || status === 'completed';
}

/** Statuts iPay considérés comme un échec définitif. */
export function isIPayFailed(status: string | undefined | null): boolean {
  return (
    status === 'failed' ||
    status === 'cancelled' ||
    status === 'canceled' ||
    status === 'declined' ||
    status === 'error'
  );
}
