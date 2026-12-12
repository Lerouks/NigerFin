'use client';

import { useHabillageVisiteur } from './contexte-habillage';
import { PrelaunchShell } from './PrelaunchShell';

/**
 * Habillage des pages restées ouvertes pendant le pré-lancement (pages
 * légales, connexion, désabonnement). Pour un visiteur, la page porte la
 * marque et le retour à l'accueil, sans le menu du site. Pour un admin, ou une
 * fois le site lancé, la page s'affiche telle quelle dans le site.
 *
 * Le choix est fait par HabillageDuSite (layout racine), dans le navigateur,
 * pour que ces pages restent gardées en cache : elles ne lisent plus la visite.
 */
export function HabillagePreLancement({ children }: { children: React.ReactNode }) {
  const visiteur = useHabillageVisiteur();
  if (!visiteur) return <>{children}</>;
  return <PrelaunchShell>{children}</PrelaunchShell>;
}
