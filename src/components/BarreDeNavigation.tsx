'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/**
 * Fine barre en haut de l'écran pendant un changement de page (01/12/2026).
 *
 * Raouf voyait un « écran vide ou clignotant » à chaque clic : le chargement
 * par défaut recouvrait tout l'écran d'un fond uni, et les rubriques montraient
 * des squelettes gris. Désormais, la page affichée reste visible jusqu'à ce que
 * la suivante soit prête, et cette barre montre tout de suite que le clic a été
 * pris (le réseau est souvent lent au Niger). Elle n'apparaît qu'au-delà de
 * 150 ms : un changement de page instantané ne montre rien.
 *
 * Elle démarre sur un clic vers une autre page du site et sur un retour ou une
 * avance de l'historique ; elle s'achève quand l'adresse affichée change.
 */
const DELAI_AVANT_AFFICHAGE = 150;
const DUREE_MAXIMALE = 15000;

function estNavigationInterne(evenement: MouseEvent): boolean {
  // Pas de test de defaultPrevented : le <Link> de Next l'appelle lui-même pour
  // naviguer sans recharger la page.
  if (evenement.button !== 0) return false;
  if (evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return false;
  const lien = (evenement.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!lien || lien.hasAttribute('download')) return false;
  if (lien.target && lien.target !== '_self') return false;
  const cible = new URL(lien.href, window.location.href);
  if (cible.origin !== window.location.origin) return false;
  if (cible.pathname.startsWith('/api/')) return false;
  // Même page (ancre seule ou adresse identique) : rien à charger.
  return cible.pathname !== window.location.pathname || cible.search !== window.location.search;
}

export function BarreDeNavigation() {
  const pathname = usePathname();
  const parametres = useSearchParams();
  const adresse = `${pathname}?${parametres?.toString() ?? ''}`;
  const [etat, setEtat] = useState<'repos' | 'charge' | 'fin'>('repos');
  const minuteurs = useRef<number[]>([]);

  const vider = () => {
    minuteurs.current.forEach((m) => window.clearTimeout(m));
    minuteurs.current = [];
  };

  useEffect(() => {
    const demarrer = () => {
      vider();
      minuteurs.current.push(
        window.setTimeout(() => setEtat('charge'), DELAI_AVANT_AFFICHAGE),
        window.setTimeout(() => setEtat('repos'), DUREE_MAXIMALE),
      );
    };
    const auClic = (e: MouseEvent) => {
      if (estNavigationInterne(e)) demarrer();
    };
    document.addEventListener('click', auClic);
    window.addEventListener('popstate', demarrer);
    return () => {
      document.removeEventListener('click', auClic);
      window.removeEventListener('popstate', demarrer);
      vider();
    };
  }, []);

  // L'adresse affichée a changé : la nouvelle page est là.
  useEffect(() => {
    vider();
    setEtat((e) => (e === 'charge' ? 'fin' : 'repos'));
    minuteurs.current.push(window.setTimeout(() => setEtat('repos'), 500));
  }, [adresse]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px]"
      style={{ opacity: etat === 'repos' ? 0 : 1, transition: etat === 'fin' ? 'opacity 300ms ease 150ms' : 'none' }}
    >
      <div
        className="h-full bg-[#111]"
        style={{
          width: etat === 'repos' ? '0%' : etat === 'charge' ? '85%' : '100%',
          transition:
            etat === 'charge' ? 'width 8s cubic-bezier(0.1, 0.7, 0.2, 1)' : etat === 'fin' ? 'width 150ms ease-out' : 'none',
        }}
      />
    </div>
  );
}
