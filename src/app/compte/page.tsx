import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountDashboard } from './AccountDashboard';
import { titreOnglet } from '@/lib/metadonnees';

export const metadata: Metadata = {
  title: titreOnglet('Mon compte : accès et préférences'),
  description: 'Gérez votre accès NFI+, la newsletter, vos factures et votre profil.',
  robots: { index: false },
};

export default function ComptePage() {
  return (
    <Suspense>
      <AccountDashboard />
    </Suspense>
  );
}
