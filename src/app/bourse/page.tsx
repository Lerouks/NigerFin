import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { HubFooter } from '@/components/HubFooter';
import { BoursesMonde } from '@/components/finance/BoursesMonde';
import { Convertir } from '@/components/finance/Convertir';
import { CoursDuJour } from '@/components/finance/CoursDuJour';
import { DevisesBceao } from '@/components/finance/DevisesBceao';
import { MatieresPremieres } from '@/components/finance/MatieresPremieres';
import { SeanceBrvm } from '@/components/finance/SeanceBrvm';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { getArticlesByCategory, getArticleViewRanking } from '@/lib/articles';
import { PHRASE_BOURSE } from './textes';

export const revalidate = 3600;
export const metadata: Metadata = {
  // Sans « | NFI REPORT » : avec, le titre dépassait 60 signes et Google le
  // coupait. Google affiche déjà le nom du site au-dessus du titre.
  title: { absolute: 'Bourse : la BRVM, le franc CFA et les marchés du monde' },
  description:
    'Les cours du jour au Niger : la séance de la BRVM, le franc CFA face aux grandes monnaies, l’or, le Brent et les grandes Bourses du monde.',
  alternates: { canonical: '/bourse' },
};

/**
 * La rubrique Bourse (choix de Raouf, 04/12/2026 : « Bourse », sous-titre « Les
 * marchés », adresse /bourse), maquette « S1 · Tableau de bord » : tout se lit
 * sans toucher. En haut, le bandeau des cours du jour ; dessous, la BRVM avec
 * son graphique et sa séance, et à côté, le franc CFA, le convertisseur, les
 * matières premières et les Bourses du monde, chacun avec sa courbe du mois.
 * Puis les articles de la rubrique (clé « marches » en base).
 *
 * Sur téléphone, tout se suit dans l'ordre de la maquette : la BRVM, le franc
 * CFA, le convertisseur, les matières premières, les Bourses du monde. Dès
 * 768 px, deux colonnes : la BRVM et les matières premières à gauche, le reste
 * à droite (deux tiers et un tiers dès 1 280 px). Le bloc des quatre indices
 * retiré de la BRVM (04/12/2026), la colonne de gauche s'arrêtait 450 px plus
 * haut que celle de droite sur ordinateur : les matières premières y comblent
 * ce vide. Sur téléphone, les colonnes s'effacent (contents) et chaque carte
 * prend sa place dans la file par son ordre.
 */
export default async function BoursePage() {
  const [{ articles, total }, viewRanking] = await Promise.all([
    getArticlesByCategory('marches', 1, 500),
    getArticleViewRanking(),
  ]);
  return (
    <div className="min-h-screen bg-background">
      <CategoryHero
        title="Bourse"
        description={PHRASE_BOURSE}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 md:pt-12 pb-14 md:pb-20">
        <div className="mb-12 md:mb-16 space-y-3">
          <CoursDuJour />
          <div className="grid gap-3 md:grid-cols-2 md:items-start xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="contents md:block md:min-w-0 md:space-y-3">
              <SeanceBrvm className="order-1" />
              <MatieresPremieres className="order-4" />
            </div>
            <div className="contents md:block md:min-w-0 md:space-y-3">
              <DevisesBceao className="order-2" />
              <Convertir className="order-3" />
              <BoursesMonde className="order-5" />
            </div>
          </div>
        </div>
        <SectionArticlesFiltered
          articles={articles}
          total={total}
          sectionLabel="Bourse"
          sectionPath="/bourse"
          viewRanking={viewRanking}
        />
      </div>
      {/* Textes validés par Raouf le 04/12/2026 (« ok »), avec la phrase sous le titre et le titre de la page. */}
      <HubFooter
        paragraphs={[
          'La rubrique Bourse suit les marchés qui comptent pour le Niger : la BRVM, le franc CFA face aux grandes monnaies, l’or, le pétrole et les grandes Bourses du monde.',
          'Pour un épargnant ou une entreprise, ces cours disent ce que vaut une action, ce que coûte un achat payé en dollars et ce que rapporte un transfert venu du Nigeria.',
        ]}
        highlights={[
          { title: 'La BRVM', body: 'La Bourse commune aux huit pays de l’UEMOA, installée à Abidjan. Une seule société nigérienne y est cotée : BOA Niger.' },
          { title: 'Le franc CFA', body: 'Un euro vaut toujours 655,957 FCFA, une parité fixe. Face au dollar, au yuan ou au naira, sa valeur change chaque jour.' },
          {
            title: 'Le pétrole et l’or',
            // Premier produit d'exportation : 89 % des exportations au 4e trimestre 2025 (bulletin de l'INS).
            body: 'Le pétrole brut est le premier produit d’exportation du Niger : son cours mondial pèse sur ce que le pays gagne. L’or, valeur refuge, se suit en FCFA le gramme.',
          },
          { title: 'Les Bourses du monde', body: 'Cinq indices, de New York à Tokyo, disent chaque jour si les grands marchés montent ou baissent.' },
        ]}
      />
    </div>
  );
}
