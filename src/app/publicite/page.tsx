import type { Metadata } from 'next';
import { HabillagePreLancement } from '@/components/coming-soon/HabillagePreLancement';
import { EnTetePage } from '@/components/page/EnTetePage';
import { TextesPage } from '@/components/page/TextesPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Publicité et partenariats : annonceurs',
  description: 'Publicité et partenariats sur NFI REPORT, média économique du Niger et de l’Afrique de l’Ouest.',
  chemin: '/publicite',
});

// Règle éditoriale du 22/11/2026 : aucune promesse (formats, audience
// « qualifiée », engagements) et aucun chiffre d'audience qui change.
const INTRO = [
  'NFI REPORT couvre en français l’économie et la finance de l’Afrique de l’Ouest, à commencer par le Niger.',
  'Les entreprises et les institutions peuvent nous écrire pour s’adresser à nos lecteurs.',
];

// Les textes de secours, mot pour mot ceux de la base après la migration 00049.
// « Sur le site comme sur ses réseaux sociaux » n'est dit qu'une fois (la page
// le répétait, avec « ses » puis « nos »), et l'audience n'affirme plus où
// vivent nos lecteurs : ce fait n'est pas vérifié (23/12/2026).
const SECOURS = [
  { heading: 'Opportunités publicitaires', text: 'NFI REPORT propose aux annonceurs de s’adresser à ses lecteurs, sur le site comme sur ses réseaux sociaux.' },
  { heading: 'Notre audience', text: 'Nos lecteurs suivent l’économie du Niger.' },
  { heading: 'Contact commercial', text: 'Pour un partenariat ou une publicité, écrivez à contact@nfireport.com ou appelez le +227 91 70 71 94.' },
];

export default async function PublicitePage() {
  const initialSections = await fetchLegalSections('publicite');
  return (
    <HabillagePreLancement>
      <div className="min-h-screen bg-background">
  {/* « Publicité et partenariats » : 11,05 em (Inter 700, -0,025 em), d'un seul tenant. */}
        <EnTetePage centre titre="Publicité et partenariats" largeurEm={11.3} />
        <TextesPage centre intro={INTRO} sections={initialSections.length > 0 ? initialSections : SECOURS} />
      </div>
    </HabillagePreLancement>
  );
}
