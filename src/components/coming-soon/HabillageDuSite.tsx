'use client';

import { useSelectedLayoutSegments } from 'next/navigation';
import { MainLayoutShell } from '@/components/MainLayoutShell';
import { ViewTracker } from '@/components/ViewTracker';
import { CookieBanner } from '@/components/CookieBanner';
import { CivilityPrompt } from '@/components/CivilityPrompt';
import { useAuth } from '@/lib/auth-context';
import { choisirHabillage } from '@/lib/habillage';
import type { FlashBannerData } from '@/lib/site-data';
import { ContexteHabillageVisiteur } from './contexte-habillage';

/**
 * Habillage de toutes les pages, choisi dans le navigateur. Le layout racine
 * ne lit plus la visite (ni cookies, ni en-têtes) pour que les pages publiques
 * soient gardées en cache, identiques pour tous les lecteurs. Ce composant
 * relit l'arbre des routes à chaque navigation interne : l'habillage suit la
 * page affichée et ne reste jamais collé à la précédente.
 *
 * Un admin, pendant le pré-lancement, sur une page ouverte (légale, connexion)
 * voit le menu du site apparaître une fraction de seconde après la page, le
 * temps que son rôle soit connu (profil chargé par AuthProvider).
 */
export function HabillageDuSite({
  preLancement,
  initialFlashBanner,
  children,
}: {
  preLancement: boolean;
  initialFlashBanner: FlashBannerData;
  children: React.ReactNode;
}) {
  const segments = useSelectedLayoutSegments();
  const { userRole } = useAuth();
  const habillage = choisirHabillage({ segments, preLancement, admin: userRole === 'admin' });

  if (habillage === 'seule') return <>{children}</>;
  if (habillage === 'visiteur') {
    return <ContexteHabillageVisiteur.Provider value>{children}</ContexteHabillageVisiteur.Provider>;
  }
  return (
    <>
      <ViewTracker />
      <MainLayoutShell initialFlashBanner={initialFlashBanner}>{children}</MainLayoutShell>
      <CookieBanner />
      <CivilityPrompt />
    </>
  );
}
