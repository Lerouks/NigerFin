import type { Metadata } from 'next';
import { NOM_DU_SITE } from '@/lib/config';
import { ogDeBase } from '@/lib/metadonnees';

// Sa propre description : elle reprenait celle de l'inscription, qui invite à
// s'inscrire une personne déjà inscrite (23/12/2026).
export const metadata: Metadata = {
  title: 'Complétez votre profil',
  description: `Complétez votre profil sur ${NOM_DU_SITE}.`,
  robots: { index: false },
  openGraph: { ...ogDeBase('/inscription/completer-profil'), title: 'Complétez votre profil' },
};

export default function CompleterProfilLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
