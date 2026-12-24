import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { getAllArticles, getArticleViewRanking } from '@/lib/articles';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 3600;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Tous les articles : actualités et analyses',
  // Les rubriques du menu, sous leurs noms d'aujourd'hui (Bourse et Apprendre
  // ont remplacé « marchés » et « éducation »), dans une phrase complète.
  description: 'Tous les articles de NFI REPORT, rubrique par rubrique : Économie, Finance, Bourse et Niger.',
  chemin: '/articles',
  descriptionPartage:
    'L’ensemble des analyses et actualités économiques et financières du Niger et de l’Afrique de l’Ouest.',
});

export default async function ArticlesPage() {
  const [{ articles, total }, viewRanking] = await Promise.all([
    getAllArticles(1, 500),
    getArticleViewRanking(),
  ]);

  return (
    <div className="min-h-screen bg-background">
      <CategoryHero
        title="Tous les articles"
        description="L’ensemble des analyses et actualités économiques et financières du Niger et de l’Afrique de l’Ouest."
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20">
        <SectionArticlesFiltered
          articles={articles}
          total={total}
          sectionLabel="Tous"
          sectionPath="/articles"
          viewRanking={viewRanking}
        />
      </div>
    </div>
  );
}
