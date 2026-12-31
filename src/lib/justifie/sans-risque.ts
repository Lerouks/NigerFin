/**
 * Un réglage qui échoue ne coûte que son bloc : le texte d'origine revient et
 * le navigateur coupe seul les lignes. L'erreur est signalée, jamais relancée :
 * dans un effet de React, elle remplaçait l'article entier par « Page
 * indisponible » (reproduit le 31/12/2026 avec un texte collé dont toutes les
 * espaces étaient insécables).
 */
import { signalerErreur } from '@/lib/sentry-navigateur';

export function reglerSansRisque<B extends Element>(bloc: B, regler: (bloc: B) => void, annuler: (bloc: B) => void) {
  try {
    regler(bloc);
  } catch (erreur) {
    try {
      annuler(bloc);
    } finally {
      bloc.setAttribute('data-reglage', 'repli : erreur');
      signalerErreur(erreur, { tags: { context: 'reglage-lignes' } });
    }
  }
}
