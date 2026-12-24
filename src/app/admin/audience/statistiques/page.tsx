import type { Metadata } from 'next';
import { StatsManager } from '../../StatsManager';

export const metadata: Metadata = {
  title: 'Statistiques',
  description: 'Les articles et les pages les plus lus, les vues de chaque jour sur 30\u00a0jours.',
  robots: { index: false },
};

export default function AudienceStatistiquesPage() {
  return (
    <div className="max-w-[1280px] mx-auto px-5 pt-6 pb-6">
      <h1 className="sr-only">Statistiques avancées</h1>
      <StatsManager />
    </div>
  );
}
