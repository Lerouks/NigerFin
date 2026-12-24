import type { Metadata } from 'next';
import { AudienceView } from './AudienceView';

export const metadata: Metadata = {
  title: 'Audience',
  description:
    'Utilisateurs, messages, statistiques avancées et entonnoir de conversion.',
  robots: { index: false },
};

export default function AudiencePage() {
  return <AudienceView />;
}
