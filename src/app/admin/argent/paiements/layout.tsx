import type { Metadata } from 'next';

/**
 * La page des paiements est un composant client : elle ne peut pas exporter
 * de metadata. Ce layout lui donne son titre d'onglet, « Paiements · NFI
 * Cockpit » ; avant le 23/12/2026, l'onglet affichait « NFI Cockpit » seul.
 */
export const metadata: Metadata = {
  title: 'Paiements',
  description: 'Les paiements à valider, leurs factures certifiées et l’export Excel.',
  robots: { index: false },
};

export default function PaiementsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
