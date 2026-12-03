import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { CoursDuJour } from '@/components/finance/CoursDuJour';
import { DevisesBceao } from '@/components/finance/DevisesBceao';
import { OuvrirSurAncre } from '@/components/finance/OuvrirSurAncre';
import { SeanceBrvm } from '@/components/finance/SeanceBrvm';
import { HubFooter } from '@/components/HubFooter';
import { SectionArticlesFiltered } from '@/components/SectionArticlesFiltered';
import { getArticlesByCategory, getArticleViewRanking } from '@/lib/articles';

export const revalidate = 3600;
export const metadata: Metadata = {
  title: 'Finance au Niger : marchés, banques, placements',
  description: 'Actualités financières, analyses bancaires et tendances du secteur financier au Niger et en Afrique de l\'Ouest : crédit, épargne, placements, BRVM.',
  alternates: { canonical: '/finance' },
};

export default async function FinancePage() {
  const [{ articles, total }, viewRanking] = await Promise.all([
    getArticlesByCategory('finance', 1, 500),
    getArticleViewRanking(),
  ]);
  return (
    <div className="min-h-screen bg-background">
      {/*
        Phrase de Raouf, 03/12/2026 (« met votre argent banques credit epargne
        investissement »). Une seule ligne dès qu'elle tient ; sur téléphone, elle
        se coupe après « Votre argent : », les quatre derniers mots soudés pour ne
        jamais laisser deux ou trois mots seuls en dernière ligne (en 14 px sous
        340 px de large, sinon ces quatre mots dépassent l'écran de 320 px).
      */}
      <CategoryHero title="Finance" descriptionSerree description={'Votre argent : banques,\u00a0crédit,\u00a0épargne,\u00a0investissement.'} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 md:pt-12 pb-14 md:pb-20">
        {/*
          Les cours du jour (24/11/2026), sources officielles et taux de la BCEAO
          depuis le 25/11/2026. Dessous, fermés à l'arrivée, la séance de la BRVM et
          les devises de la BCEAO, repris de la page Marchés supprimée le 02/12/2026
          (choix de Raouf : « 8 cours + détail replié », présentation « B · Deux
          volets »). La carte « Le système financier de l'UEMOA », ici du
          26/11 au 03/12/2026, est passée dans Apprendre (choix de Raouf, 03/12/2026 :
          « Apprendre seulement »).
        */}
        <div className="mb-12 md:mb-16 space-y-3">
          <CoursDuJour />
          <SeanceBrvm />
          <DevisesBceao />
          <OuvrirSurAncre />
        </div>
        <SectionArticlesFiltered
          articles={articles}
          total={total}
          sectionLabel="Finance"
          sectionPath="/finance"
          viewRanking={viewRanking}
          facets={[{ key: 'marches', label: 'Marchés et BRVM' }]}
        />
      </div>
      {/* Textes validés par Raouf le 01/12/2026 (« ok »). */}
      <HubFooter
        paragraphs={[
          'La rubrique Finance suit les banques, la microfinance, le mobile money et la Bourse régionale, au Niger et dans l’UEMOA. C’est là que se décident l’accès au crédit et ce que rapporte l’épargne.',
          'Les décisions de la BCEAO comptent en premier : son taux directeur pèse sur le coût du crédit dans toute la zone.',
        ]}
        highlights={[
          { title: 'Les banques', body: 'Leurs résultats et leurs crédits se lisent dans les chiffres qu’elles publient.' },
          { title: 'La BCEAO', body: 'Le taux directeur et les règles des banques se lisent par leur effet sur le crédit.' },
          { title: 'Le mobile money', body: 'Les paiements par téléphone changent la façon dont les ménages envoient et gardent leur argent.' },
          { title: 'La BRVM', body: 'La Bourse commune aux pays de l’UEMOA cote des actions et des obligations, dont l’action de BOA Niger.' },
        ]}
      />
    </div>
  );
}
