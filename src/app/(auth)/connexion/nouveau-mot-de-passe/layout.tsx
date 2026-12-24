import type { Metadata } from 'next';
import { NOM_DU_SITE } from '@/lib/config';
import { ogDeBase } from '@/lib/metadonnees';

// La page est un composant client : son titre et sa description vivent ici
// (avant le 23/12/2026, l'onglet disait « Connexion » et la description
// invitait à se connecter). « | NFI REPORT » vient du modèle du layout Connexion.
export const metadata: Metadata = {
  title: 'Nouveau mot de passe',
  description: `Choisissez un nouveau mot de passe pour votre compte ${NOM_DU_SITE}.`,
  robots: { index: false },
  openGraph: { ...ogDeBase('/connexion/nouveau-mot-de-passe'), title: 'Nouveau mot de passe' },
};

export default function NouveauMotDePasseLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
