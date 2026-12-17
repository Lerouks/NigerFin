import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { HubFooter } from '@/components/HubFooter';
import { DamierThemes } from '@/components/apprendre/DamierThemes';
import { QuiFaitQuoi } from '@/components/finance/QuiFaitQuoi';
import { getThemes } from '@/lib/apprendre/donnees';
import { lireInstitutionsAffichees, TEXTES_QUI_FAIT_QUOI } from '@/lib/institutions-affichees';
import { IMAGE_DE_PARTAGE } from '@/lib/config';

export const revalidate = 3600;

const DESCRIPTION =
  'Des cours courts, à suivre dans l’ordre, pour comprendre l’argent, l’économie et les marchés depuis le Niger.';

export const metadata: Metadata = {
  title: 'Apprendre : cours d’économie et de finance',
  description: DESCRIPTION,
  alternates: { canonical: '/apprendre' },
  openGraph: {
    title: 'Apprendre | NFI REPORT',
    description: DESCRIPTION,
    type: 'website',
    images: [IMAGE_DE_PARTAGE],
  },
};

export default async function ApprendrePage() {
  const [themes, institutions] = await Promise.all([getThemes(), lireInstitutionsAffichees()]);

  return (
    <div className="min-h-screen bg-background">
      <CategoryHero title="Apprendre" description={DESCRIPTION} />
      <section aria-label="Les thèmes" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <DamierThemes themes={themes} />
      </section>
      {/*
        « Le système financier de l'UEMOA », venu de la page Finance le 03/12/2026
        (choix de Raouf : « Apprendre seulement », sous les cours) : du savoir qui
        ne bouge pas, à côté des cours. Une fiche s'ouvre depuis l'adresse
        (/apprendre#bceao).
      */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12 md:pb-16">
        <QuiFaitQuoi institutions={institutions} {...TEXTES_QUI_FAIT_QUOI} />
      </div>
      <HubFooter
        paragraphs={[
          'Apprendre réunit les cours de NFI REPORT sur l’argent, l’économie et les marchés. Chaque cours suit un ordre : la première leçon pose les bases, et chaque leçon mène à la suivante.',
          'Les exemples viennent du Niger et de la zone UEMOA : le franc CFA, les banques, la BRVM. Chaque leçon se lit en quelques\u00a0minutes et se termine par l’essentiel à retenir et une question pour vérifier ce qu’on a compris.',
          'Certaines leçons sont réservées aux membres NFI+, les autres sont en accès libre.',
        ]}
        highlights={[
          { title: 'Des cours dans l’ordre', body: 'Chaque leçon mène à la suivante, des premières notions aux placements.' },
          { title: 'Le Niger d’abord', body: 'Franc CFA, banques, BRVM : les exemples viennent d’ici.' },
          { title: 'Quelques minutes par leçon', body: 'Une leçon se lit d’une traite, sur téléphone comme sur ordinateur.' },
          { title: 'Votre progression', body: 'Avec un compte gratuit, les leçons lues restent cochées d’une visite à l’autre.' },
        ]}
      />
    </div>
  );
}
