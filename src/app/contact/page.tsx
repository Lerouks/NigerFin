import type { Metadata } from 'next';
import { EnTetePage } from '@/components/page/EnTetePage';
import { ContactForm } from './ContactForm';
import { ContactSeoBlock } from './ContactSeoBlock';
import { IMAGE_DE_PARTAGE } from '@/lib/config';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Contact : questions, partenariats, presse',
  description: 'Contactez l\'équipe NFI Report. Questions, partenariats, suggestions ou demandes presse.',
  alternates: { canonical: '/contact' },
  openGraph: {
    title: 'Contact : questions, partenariats, presse',
    description: 'Contactez l\'équipe NFI Report. Questions, partenariats, suggestions ou demandes presse.',
    type: 'website',
    images: [IMAGE_DE_PARTAGE],
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background">
      <EnTetePage centre
        code="Contact"
        titre="Parlons ensemble"
        phrase="Une question, une suggestion ou une opportunité de partenariat ? Notre équipe est à votre écoute."
      />
      <ContactForm />
      <ContactSeoBlock />
    </div>
  );
}
