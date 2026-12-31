import { SITE_URL } from '@/lib/config';

/**
 * Ce que le compteur retient : un lecteur, sur nfireport.com.
 *
 * L'hébergeur ouvre l'accueil de chaque nouvelle version, à son adresse
 * technique, pour en garder une image : deux fausses vues par mise en ligne
 * (31/12/2026). Et un robot de recherche lit les pages comme un navigateur,
 * sans être un lecteur.
 */
const HOTE_DU_SITE = new URL(SITE_URL).host;
// « Cubot » est une marque de téléphones.
const ROBOTS = /(?:^|[^u]|[^c]u)bot(?![a-z])|crawl|spider|slurp|headless|screenshot|lighthouse|externalhit|preview|google-|googleother/i;

export function estUneVisite(entetes: Headers): boolean {
  return entetes.get('host') === HOTE_DU_SITE && !ROBOTS.test(entetes.get('user-agent') ?? '');
}
