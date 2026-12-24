import type { Metadata } from 'next';
import { SiteView } from './SiteView';

export const metadata: Metadata = {
  title: 'Site',
  description:
    'Santé du site, sources de données, journal d’audit et données de référence (marchés, Niger, entreprises).',
  robots: { index: false },
};

export default function SitePage() {
  return <SiteView />;
}
