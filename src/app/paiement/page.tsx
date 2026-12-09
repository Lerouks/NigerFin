import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PaymentContent } from './PaymentContent';

export const metadata: Metadata = {
  title: 'Paiement',
  description: 'Finalisez votre accès NFI+ en toute sécurité, par Mobile Money ou par carte.',
  robots: { index: false },
};

export default function PaymentPage() {
  return (
    <Suspense>
      <PaymentContent />
    </Suspense>
  );
}
