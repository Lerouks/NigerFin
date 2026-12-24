import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/config';

/**
 * Consignes aux robots d'indexation. On bloque les chemins techniques et les
 * liens de désabonnement, qui ne doivent jamais être parcourus.
 *
 * Les pages de compte, de connexion, d'inscription et de paiement ne sont pas
 * bloquées ici (23/12/2026) : elles portent « noindex », et un robot bloqué
 * ne télécharge pas la page, donc ne lit jamais ce noindex ; Google peut
 * alors afficher l'adresse sans description si d'autres pages la citent.
 * Plus de ligne Host : Google l'ignore, et Yandex, le seul moteur qui la
 * lisait, attendait un nom de domaine sans protocole.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api', '/auth/', '/newsletter/desabonnement'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
