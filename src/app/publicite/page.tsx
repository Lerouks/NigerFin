import type { Metadata } from 'next';
import { HabillagePreLancement } from '@/components/coming-soon/HabillagePreLancement';
import { EnTetePage } from '@/components/page/EnTetePage';
import { TextesPage } from '@/components/page/TextesPage';
import { fetchLegalSections } from '@/lib/legal-sections';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Publicité et partenariats : annonceurs',
  description: "Publicité et partenariats sur NFI Report, média économique du Niger et de l'Afrique de l'Ouest.",
  alternates: { canonical: '/publicite' },
};

// Règle éditoriale du 22/11/2026 : aucune promesse (formats, audience
// « qualifiée », engagements) et aucun chiffre d'audience qui change.
const INTRO = [
  'NFI Report couvre l’économie et la finance du Niger et de l’Afrique de l’Ouest, en français, sur son site et sur ses réseaux sociaux.',
  'Les entreprises et les institutions qui souhaitent toucher cette audience peuvent nous écrire pour en parler.',
];

const SECOURS = [
  { heading: 'Opportunités publicitaires', text: 'NFI Report propose aux annonceurs de toucher son audience, sur le site et sur ses réseaux sociaux.' },
  { heading: 'Notre audience', text: 'L’audience de NFI Report vit en majorité au Niger et suit l’économie du pays, sur le site comme sur nos réseaux sociaux.' },
  { heading: 'Contact commercial', text: 'Pour un partenariat ou une publicité, écrivez à contact@nfireport.com ou appelez le +227 91 70 71 94.' },
];

export default async function PublicitePage() {
  const initialSections = await fetchLegalSections('publicite');
  return (
    <HabillagePreLancement>
      <div className="min-h-screen bg-background">
  {/* « Publicité et partenariats » : 11,05 em (Inter 700, -0,025 em), d'un seul tenant. */}
        <EnTetePage titre="Publicité et partenariats" largeurEm={11.3} />
        <TextesPage intro={INTRO} sections={initialSections.length > 0 ? initialSections : SECOURS} />
      </div>
    </HabillagePreLancement>
  );
}
