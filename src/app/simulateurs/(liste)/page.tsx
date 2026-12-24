import type { Metadata } from 'next';
import { CategoryHero } from '@/components/CategoryHero';
import { HubFooter } from '@/components/HubFooter';
import { PracticalTools } from '@/components/PracticalTools';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 3600;

export const metadata: Metadata = metadonneesDePage({
  // Sans « | NFI REPORT » : avec, le titre dépassait 60 signes et Google le
  // coupait (titreOnglet n'ajoute la marque que si elle tient). Google affiche
  // déjà le nom du site au-dessus du titre.
  titre: 'Simulateurs : salaire, emprunt, épargne et budget au Niger',
  // Sous 160 signes, avec les noms des simulateurs du menu (23/12/2026).
  description:
    'Simulateurs financiers adaptés au Niger et à l’UEMOA : salaire net, emprunt, intérêts simples ou composés, budget familial, indices économiques.',
  chemin: '/simulateurs',
});

export default function SimulateursPage() {
  return (
    <div className="min-h-screen bg-background">
      <CategoryHero
        title="Simulateurs"
        description="Calculez un salaire, un emprunt, un budget ou les intérêts d’une épargne, en francs CFA."
      />
      <PracticalTools avecEnTete={false} />
      {/* Textes validés par le propriétaire le 01/12/2026 (« ok ») ; « 2026 » retiré
          du Code général des impôts le 23/12/2026, pour un texte qui ne vieillit pas. */}
      <HubFooter
        paragraphs={[
          // « Les six simulateurs » annonçait six calculs et n'en citait que quatre
          // (23/12/2026) : le nombre reste dit au troisième paragraphe.
          'Les simulateurs de NFI REPORT font en francs CFA les calculs d’argent les plus courants : une mensualité d’emprunt, ce que rapporte une épargne, un salaire net, un budget de famille.',
          'Chaque page explique sa méthode sous le calcul, et le simulateur de salaire suit le barème de l’ITS (l’impôt sur les traitements et salaires) du Code général des impôts.',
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
