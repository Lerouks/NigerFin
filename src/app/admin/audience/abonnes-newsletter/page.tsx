import type { Metadata } from 'next';
import { NewsletterSubscribersView } from './NewsletterSubscribersView';

export const metadata: Metadata = {
  title: 'Abonnés au Relevé NFI',
  description: 'Liste, filtres, export et gestion des abonnés au Relevé NFI.',
  robots: { index: false },
};

export const dynamic = 'force-dynamic';

export default function NewsletterSubscribersPage() {
  return (
    <div className="max-w-[1280px] mx-auto px-5 pt-6 pb-6">
      {/* Le titre de la page est le h1 visible de NewsletterSubscribersView. */}
      <NewsletterSubscribersView />
    </div>
  );
}
