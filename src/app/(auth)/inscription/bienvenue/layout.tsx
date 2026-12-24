import type { Metadata } from 'next';
import { NOM_DU_SITE } from '@/lib/config';
import { ogDeBase } from '@/lib/metadonnees';

// « Bienvenue | NFI REPORT » par le modèle du layout Inscription, et sa propre
// description : elle reprenait celle de l'inscription (23/12/2026).
export const metadata: Metadata = {
  title: 'Bienvenue',
  description: `Votre compte ${NOM_DU_SITE} est prêt.`,
  robots: { index: false },
  openGraph: { ...ogDeBase('/inscription/bienvenue'), title: 'Bienvenue' },
};

export default function BienvenueLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
