import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { HubFooter } from '@/components/HubFooter';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { getArticlesByCategory, getArticleViewRanking } from '@/lib/articles';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 3600;
export const metadata: Metadata = metadonneesDePage({
  // Titre et description validés par le propriétaire le 04/12/2026 (« ok ») :
  // « marchés » et « BRVM » sont partis avec la rubrique Bourse. « Mobile
  // Money » s'écrit en capitales, comme partout sur le site (23/12/2026).
  titre: 'Finance au Niger : banques, crédit, placements',
  description:
    'Actualités financières, analyses bancaires et tendances du secteur financier au Niger et en Afrique de l’Ouest : crédit, épargne, placements, Mobile Money.',
  chemin: '/finance',
});

export default async function FinancePage() {
  const [{ articles, total }, viewRanking] = await Promise.all([
    getArticlesByCategory('finance', 1, 500),
    getArticleViewRanking(),
  ]);
  return (
    <div className="min-h-screen bg-background">
      {/*
        Phrase du propriétaire, 03/12/2026 (« met votre argent banques credit epargne
        investissement »). Une seule ligne dès qu'elle tient ; sur téléphone, elle
        se coupe après « Votre argent : », les quatre derniers mots soudés pour ne
        jamais laisser deux ou trois mots seuls en dernière ligne (en 14 px sous
        340 px de large, sinon ces quatre mots dépassent l'écran de 320 px).
      */}
      <CategoryHero title="Finance" descriptionSerree description={'Votre argent : banques,\u00a0crédit,\u00a0épargne,\u00a0investissement.'} />
      {/*
        Les articles seulement, sur trois colonnes, comme Économie (choix du
        propriétaire, 04/12/2026 : « F1 · Articles seulement »). Les cours du jour, la
        séance de la BRVM, les devises et les Bourses du monde, ici du 24/11 au
        04/12/2026, sont dans la rubrique Bourse ; ses articles aussi, avec eux
        le thème « Marchés et BRVM » de « Trier et filtrer ».
      */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20">
        <SectionArticlesFiltered
          articles={articles}
          total={total}
          sectionLabel="Finance"
          sectionPath="/finance"
          viewRanking={viewRanking}
        />
      </div>
      {/* Textes validés par le propriétaire le 01/12/2026 (« ok »). */}
      <HubFooter
        paragraphs={[
          // « Bourse régionale » ne se coupe pas (« la Bourse / régionale », vu le 23/12/2026).
          'La rubrique Finance suit les banques, la microfinance, le mobile money ainsi que la Bourse\u00a0régionale, au Niger et dans l’UEMOA. C’est là que se décident l’accès au crédit et ce que rapporte l’épargne.',
          'Les décisions de la BCEAO comptent en premier : son taux directeur pèse sur le coût du crédit dans toute la zone.',
        ]}
        highlights={[
          { title: 'Les banques', body: 'Leurs résultats et leurs crédits sont tirés des chiffres qu’elles publient.' },
          { title: 'La BCEAO', body: 'Le taux directeur et les règles des banques sont expliqués par leur effet sur le crédit.' },
          { title: 'Le mobile money', body: 'Les paiements par téléphone changent la façon dont les ménages envoient et gardent leur argent.' },
          { title: 'La BRVM', body: 'La Bourse commune aux pays de l’UEMOA cote des actions et des obligations, dont l’action de BOA Niger.' },
        ]}
      />
    </div>
  );
}
