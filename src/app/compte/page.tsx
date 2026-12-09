import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountDashboard } from './AccountDashboard';

export const metadata: Metadata = {
  title: 'Mon compte : abonnement et préférences',
  description: 'Gérez votre accès NFI+, vos préférences newsletter, vos factures et votre profil NFI Report.',
  robots: { index: false },
};

export default function ComptePage() {
  return (
    <Suspense>
      <AccountDashboard />
    </Suspense>
  );
}
