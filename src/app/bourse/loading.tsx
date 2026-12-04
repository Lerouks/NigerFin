import { CategoryHero } from '@/components/CategoryHero';
import { PHRASE_BOURSE } from './textes';

/**
 * Ce qui s'affiche pendant que le serveur rassemble les cours et les articles
 * (audit du 04/12/2026) : le menu, le titre et sa phrase partent tout de suite,
 * avec la feuille de style, au lieu d'un écran blanc de deux à trois secondes
 * en 4G lente. Pas de squelette gris ni d'animation : les cartes arrivent à
 * leur place, et le bloc vide d'un écran évite que le pied de page remonte.
 */
export default function ChargementBourse() {
  return (
    <div className="min-h-screen bg-background">
      <CategoryHero title="Bourse" description={PHRASE_BOURSE} />
      <div className="min-h-[100svh]" aria-busy="true" />
    </div>
  );
}
