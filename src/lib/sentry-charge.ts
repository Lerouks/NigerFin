/**
 * Les seules fonctions de Sentry dont le navigateur se sert, regroupées pour
 * être chargées à part par src/lib/sentry-navigateur.ts (import dynamique).
 *
 * Importer tout `@sentry/nextjs` dynamiquement empêchait le tri du code
 * inutile : mesuré le 05/12/2026, la page passait de 324 à 427 Ko de
 * JavaScript chez ceux qui acceptent les cookies. En nommant ici ce qui sert,
 * le fichier chargé à part ne contient que cela.
 *
 * Ne jamais importer ce fichier autrement que par `import('./sentry-charge')`
 * (garde-fou : src/__tests__/sentry-navigateur.test.ts).
 */
export { captureException, captureRouterTransitionStart, init } from '@sentry/nextjs';
