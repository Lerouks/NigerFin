/**
 * Les deux erreurs communes des routes du site, telles que le lecteur les lit
 * (« Mon compte », commentaires, « j'aime », paiement, factures). Avant le
 * 23/12/2026, certaines routes répondaient « Non authentifié » ou « Not
 * authenticated », affichés tels quels.
 */
export const SESSION_EXPIREE = 'Votre session a expiré. Reconnectez-vous.';
export const SERVICE_INDISPONIBLE = 'Le service est momentanément indisponible. Réessayez dans un instant.';

/** Panne imprévue d'une route : une phrase lisible, jamais « Erreur serveur ». */
export const ERREUR_SERVEUR = 'Le serveur a rencontré une erreur. Réessayez dans un instant.';

/** Corps de demande illisible (JSON cassé), jamais « JSON invalide ». */
export const DEMANDE_ILLISIBLE = 'Demande illisible. Rechargez la page, puis recommencez.';

/** Champs refusés par la validation, quand la route ne sait pas dire lequel. */
export const CHAMPS_INVALIDES = 'Une information est manquante ou mal remplie. Vérifiez le formulaire, puis recommencez.';
