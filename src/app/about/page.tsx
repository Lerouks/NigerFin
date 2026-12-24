import type { Metadata } from 'next';
import { BandeauAPropos } from './BandeauAPropos';
import { AProposCorps } from './AProposCorps';
import { AboutSeoBlock } from './AboutSeoBlock';
import { fetchLegalSections } from '@/lib/legal-sections';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  // « notre couverture » et non « notre équipe » : la page ne présente pas
  // d'équipe, elle dit la mission et les sujets suivis (23/12/2026).
  titre: 'À propos : notre mission et notre couverture',
  description:
    'Découvrez la mission et la couverture de NFI REPORT, source d’information économique et financière du Niger et de l’Afrique de l’Ouest.',
  chemin: '/about',
  descriptionPartage:
    'Découvrez NFI REPORT, votre source d’information économique et financière pour le Niger et l’Afrique de l’Ouest.',
});

/**
 * Texte de secours, affiché seulement quand la base n'a aucune section (build
 * sans clé de service) : la mission, mot pour mot comme en base (section 1,
 * « Éclairer les décisions »). Les anciennes valeurs de secours (sections 2
 * à 4) ne sont plus en base et promettaient « chaque jour » des décryptages :
 * elles sont retirées (23/12/2026). Sans section 7, la couverture garde sa
 * liste par défaut.
 */
const FALLBACK_SECTIONS = [
  {
    id: 'fallback-1',
    heading: 'Notre mission',
    text: 'Nous expliquons la finance du Niger aux jeunes qui veulent savoir, agir et investir. Nos analyses, nos données vérifiées comme nos simulateurs servent à décider en connaissance de cause.',
    display_order: 1,
  },
];

export default async function AboutPage() {
  const dbSections = await fetchLegalSections('about');
  const sections = dbSections.length > 0 ? dbSections : FALLBACK_SECTIONS;
  return (
    <div className="min-h-screen bg-background">
      <BandeauAPropos />
      <AProposCorps sections={sections} />
      <AboutSeoBlock />
    </div>
  );
}
