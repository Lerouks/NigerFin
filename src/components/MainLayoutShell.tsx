'use client';

import { Suspense, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { BreakingNews } from '@/components/BreakingNews';
import { BarreDeNavigation } from '@/components/BarreDeNavigation';
import { HistoriqueDesAncres } from '@/components/HistoriqueDesAncres';
import { noterSiteHydrate } from '@/lib/historique';
import type { FlashBannerData } from '@/lib/site-data';

interface MainLayoutShellProps {
  children: React.ReactNode;
  initialFlashBanner: FlashBannerData;
}

export function MainLayoutShell({ children, initialFlashBanner }: MainLayoutShellProps) {
  const pathname = usePathname() ?? '/';
  // Les effets d'un parent passent après ceux de ses enfants : ici, toute la page est hydratée.
  useEffect(noterSiteHydrate, []);
  // Le Cockpit admin a son propre habillage (barre latérale sur ordinateur,
  // barre du bas sur téléphone, via AdminShell). On retire le Header, le
  // Footer et BreakingNews du site public. La page d'essai /dev-cockpit-preview
  // n'existe plus (23/12/2026).
  const isAdminSurface = pathname.startsWith('/admin');

  if (isAdminSurface) {
    return <>{children}</>;
  }

  return (
    <>
      {/* Lit l'adresse (useSearchParams) : Suspense sans rien à montrer, pour
          qu'une page prérendue ne bascule jamais en rendu côté navigateur. */}
      <Suspense fallback={null}>
        <BarreDeNavigation />
        <HistoriqueDesAncres />
      </Suspense>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-100 focus:bg-white focus:px-4 focus:py-2 focus:text-black focus:shadow-lg focus:rounded-sm"
      >
        Aller au contenu principal
      </a>
      <BreakingNews
        initialItems={initialFlashBanner.items}
        initialEnabled={initialFlashBanner.enabled}
      />
      <Header />
      <main id="main-content" className="flex-1 scroll-mt-[var(--header-height)] bg-background">
        {children}
      </main>
      <Footer />
    </>
  );
}
