import type { Metadata } from 'next';
import { ArgentView } from './ArgentView';

export const metadata: Metadata = {
  title: 'Argent',
  description: 'Le revenu récurrent, les transactions iPayMoney et les tarifs, en direct.',
  robots: { index: false },
};

export default function ArgentPage() {
  return <ArgentView />;
}
