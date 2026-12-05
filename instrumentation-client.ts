/**
 * Démarrage du site dans le navigateur.
 *
 * Sentry n'est plus importé ici : il se télécharge à part, seulement chez les
 * lecteurs qui ont accepté les cookies (src/lib/sentry-navigateur.ts, étape 9
 * du site, 05/12/2026). Les réglages et le nettoyage des données personnelles
 * y sont repris tels quels.
 */
import { demarrerSentry, transitionDeRoute } from './src/lib/sentry-navigateur';

void demarrerSentry();

export const onRouterTransitionStart = transitionDeRoute;
