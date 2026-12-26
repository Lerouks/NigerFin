import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { HubFooter } from '@/components/HubFooter';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { getArticlesByCategory, getArticleViewRanking } from '@/lib/articles';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 3600;
export const metadata: Metadata = metadonneesDePage({
  titre: 'Économie du Niger : actualités et analyses',
  description:
    'Actualités, analyses et indicateurs économiques du Niger et de l’Afrique de l’Ouest : croissance, inflation, secteurs clés, politiques publiques.',
  chemin: '/economie',
});

export default async function EconomiePage() {
  const [{ articles, total }, viewRanking] = await Promise.all([
    getArticlesByCategory('economie', 1, 500),
    getArticleViewRanking(),
  ]);
  return (
    <div className="min-h-screen bg-background">
      <CategoryHero title="Économie" description="Analyses et actualités économiques du Niger et de l'Afrique de l'Ouest." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20">
        <SectionArticlesFiltered articles={articles} total={total} sectionLabel="Économie" sectionPath="/economie" viewRanking={viewRanking} />
      </div>
      {/* Textes validés par le propriétaire le 01/12/2026 (« ok »). Le 26/12/2026, même sens,
          un seul « et » par phrase, plus de mot répété (« touche », « change ») ni de ligne
          à moitié vide sur téléphone : phrases essayées aux six largeurs de contrôle. */}
      <HubFooter
        paragraphs={[
          'La rubrique Économie explique ce qui pèse sur le revenu des ménages et la marche des entreprises au Niger. Elle suit la croissance, les prix, les impôts, les échanges avec l’extérieur, ainsi que les grands secteurs du pays.',
          'Les articles partent des chiffres publiés par l’Institut national de la statistique (INS), la BCEAO, le FMI ou la Banque mondiale, et disent ce qu’ils changent concrètement.',
          'Les pays voisins et le reste de l’UEMOA y entrent quand leur économie influe sur celle du Niger.',
        ]}
        highlights={[
          { title: 'Les grands chiffres', body: 'La croissance, les prix, la dette, les échanges : chaque chiffre du Niger est donné avec sa date et sa source.' },
          { title: 'Les impôts', body: 'Chaque loi de finances est expliquée à travers ses effets sur les ménages et les entreprises.' },
          { title: 'Les secteurs', body: 'L’agriculture, l’élevage, les mines et le pétrole sont suivis à travers leurs entreprises, chiffres à l’appui.' },
          { title: 'La région', body: 'Les décisions de l’UEMOA et l’économie des voisins comptent dès qu’elles touchent le Niger.' },
        ]}
      />
    </div>
  );
}
