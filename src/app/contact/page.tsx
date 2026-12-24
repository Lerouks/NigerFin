import type { Metadata } from 'next';
import { EnTetePage } from '@/components/page/EnTetePage';
import { ContactForm } from './ContactForm';
import { ContactSeoBlock } from './ContactSeoBlock';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Contact : questions, partenariats, presse',
  // Une phrase complète, avec la marque écrite comme partout (23/12/2026).
  description: 'Écrivez à NFI REPORT pour une question, un partenariat, une suggestion ou une demande de presse.',
  chemin: '/contact',
});

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background">
      <EnTetePage centre
        code="Contact"
        titre="Parlons ensemble"
        phrase="Une question, une suggestion ou une proposition de partenariat : écrivez-nous."
      />
      <ContactForm />
      <ContactSeoBlock />
    </div>
  );
}
