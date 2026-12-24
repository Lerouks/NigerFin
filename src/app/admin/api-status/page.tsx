import type { Metadata } from 'next';
import { ApiStatusDashboard } from './ApiStatusDashboard';

export const metadata: Metadata = {
  title: 'Statut des sources de données',
  description: 'L’état de chaque source de données du site.',
  robots: { index: false },
};

// Le titre principal est celui de l'écran, affiché dès le chargement : un
// second h1, caché, en faisait deux sur la même page.
export default function ApiStatusPage() {
  return <ApiStatusDashboard />;
}
