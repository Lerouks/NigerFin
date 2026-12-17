import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { HubFooter } from '@/components/HubFooter';
import { PracticalTools } from '@/components/PracticalTools';
import { IMAGE_DE_PARTAGE } from '@/lib/config';

export const revalidate = 3600;

export const metadata: Metadata = {
  // Sans « | NFI REPORT » : avec, le titre dépassait 60 signes et Google le
  // coupait. Google affiche déjà le nom du site au-dessus du titre.
  title: { absolute: 'Simulateurs\u00a0: salaire, emprunt, épargne et budget au Niger' },
  description: 'Simulateurs financiers adaptés au Niger et à l\'UEMOA\u00a0: salaire net, emprunt, intérêts simples et composés, budget familial et indicateurs économiques, en francs CFA.',
  alternates: { canonical: '/simulateurs' },
  openGraph: {
    title: 'Simulateurs\u00a0: salaire, emprunt, épargne et budget au Niger',
    description: 'Simulateurs financiers adaptés au Niger et à l\'UEMOA\u00a0: salaire net, emprunt, intérêts, budget familial.',
    type: 'website',
    images: [IMAGE_DE_PARTAGE],
  },
};

export default function SimulateursPage() {
  return (
    <div className="min-h-screen bg-background">
      <CategoryHero
        title="Simulateurs"
        description="Calculez un salaire, un emprunt, un budget ou les intérêts d'une épargne, en francs CFA."
      />
      <PracticalTools avecEnTete={false} />
      {/* Textes validés par Raouf le 01/12/2026 (« ok »). */}
      <HubFooter
        paragraphs={[
          'Les six simulateurs de NFI REPORT font en francs CFA les calculs d’argent les plus courants : une mensualité d’emprunt, ce que rapporte une épargne, un salaire net, un budget de famille.',
          'Chaque page explique sa méthode sous le calcul, et le simulateur de salaire suit le barème de l’ITS (l’impôt sur les traitements et salaires) du Code général des impôts 2026.',
          'Trois simulateurs sont en accès libre, les trois autres sont réservés aux membres NFI+, avec l’export en PDF. Les calculs se font dans le navigateur : seul l’export PDF garde une copie des chiffres sur nos serveurs.',
        ]}
        highlights={[
          { title: 'Emprunt', body: 'Le simulateur donne la mensualité et le coût total d’un crédit.' },
          { title: 'Salaire', body: 'Le salaire net se calcule depuis le brut, avec le barème de l’ITS en vigueur.' },
          { title: 'Épargne', body: 'Les intérêts simples et composés montrent ce que devient une somme placée.' },
          { title: 'Budget familial', body: 'Chaque poste de dépense se compare à une fourchette de repère.' },
        ]}
      />
    </div>
  );
}
