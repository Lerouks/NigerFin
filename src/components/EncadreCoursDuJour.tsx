import { Suspense } from 'react';
import { MarketDataWidget, MarketDataWidgetAttente } from '@/components/MarketDataWidget';
import { getCoursDuJour } from '@/lib/cours-du-jour';

async function CoursLusParLeServeur() {
  const cours = await getCoursDuJour();
  return <MarketDataWidget cours={cours} />;
}

/**
 * L'encadré des cours, rempli sur le serveur par la fonction de la carte de la
 * page Finance (même source, mêmes chiffres, choix du propriétaire le 02/12/2026). Le
 * reste de la page s'affiche sans attendre : si une source tarde, seul
 * l'encadré montre ses barres d'attente.
 */
export function EncadreCoursDuJour() {
  return (
    <Suspense fallback={<MarketDataWidgetAttente />}>
      <CoursLusParLeServeur />
    </Suspense>
  );
}
