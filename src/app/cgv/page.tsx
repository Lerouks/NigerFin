import type { Metadata } from 'next';
import { DynamicLegalPage } from '@/components/DynamicLegalPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { CGV_INTRO, CGV_SECTIONS } from './textes';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Conditions générales de vente',
  description: 'Conditions générales de vente de l’accès NFI+ : durées, paiement, fin de l’accès et remboursements.',
  chemin: '/cgv',
});

// Même construction que les CGU : le texte de la base l'emporte, le code sert de secours.
export default async function CGVPage() {
  const initialSections = await fetchLegalSections('cgv');
  return (
    <DynamicLegalPage
      title="Conditions générales de vente"
      initialSections={initialSections}
      introParagraphs={CGV_INTRO}
      fallbackSections={CGV_SECTIONS}
    />
  );
}
