'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/**
 * Fine barre en haut de l'écran pendant un changement de page (01/12/2026).
 *
 * Le propriétaire voyait un « écran vide ou clignotant » à chaque clic : le chargement
 * par défaut recouvrait tout l'écran d'un fond uni, et les rubriques montraient
 * des squelettes gris. Désormais, la page affichée reste visible jusqu'à ce que
 * la suivante soit prête, et cette barre montre tout de suite que le clic a été
 * pris (le réseau est souvent lent au Niger). Elle n'apparaît qu'au-delà de
 * 150 ms : un changement de page instantané ne montre rien.
 *
 * Elle démarre sur un clic vers une autre adresse du site et sur un retour ou
 * une avance de l'historique qui change d'adresse ; elle s'achève quand
 * l'adresse affichée change. Une ancre (#…) ne change pas d'adresse : rien ne
 * démarre. Argent du site, au-dessus de la barre de lecture des articles et
 * lisible sur le bandeau noir comme sur le blanc.
 */
const DELAI_AVANT_AFFICHAGE = 150;
// Filet de sécurité seulement : sur un réseau très lent, la barre attend la page.
const FILET = 60000;

/** Chemin (décodé) et paramètres, écrits de la même façon d'où qu'ils viennent. */
function adresseDe(chemin: string, recherche: string): string {
  let decode = chemin;
  try {
    decode = decodeURI(chemin);
  } catch {
    // Adresse mal encodée : on la compare telle quelle.
  }
  return `${decode}?${new URLSearchParams(recherche).toString()}`;
}

/** L'adresse du site vers laquelle mène ce clic, ou null si ce n'en est pas un. */
function adresseDuClic(evenement: MouseEvent): string | null {
  // Pas de test de defaultPrevented : le <Link> de Next l'appelle lui-même pour
  // naviguer sans recharger la page.
  if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return null;
  const lien = (evenement.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!lien || lien.hasAttribute('download')) return null;
  if (lien.target && lien.target !== '_self') return null;
  const cible = new URL(lien.href, window.location.href);
  if (cible.origin !== window.location.origin || cible.pathname.startsWith('/api/')) return null;
  return adresseDe(cible.pathname, cible.search);
}

export function BarreDeNavigation() {
  const pathname = usePathname();
  const parametres = useSearchParams();
  const adresse = adresseDe(pathname ?? '', parametres?.toString() ?? '');
  const affichee = useRef(adresse);
  const [etat, setEtat] = useState<'repos' | 'charge' | 'fin'>('repos');
  const minuteurs = useRef<number[]>([]);

  const vider = () => {
    minuteurs.current.forEach((m) => window.clearTimeout(m));
    minuteurs.current = [];
  };

  useEffect(() => {
    const demarrer = (vers: string | null) => {
      if (vers === null || vers === affichee.current) return;
      vider();
      minuteurs.current.push(
        window.setTimeout(() => setEtat('charge'), DELAI_AVANT_AFFICHAGE),
        window.setTimeout(() => setEtat('repos'), FILET),
      );
    };
    const auClic = (e: MouseEvent) => demarrer(adresseDuClic(e));
    const auRetour = () => demarrer(adresseDe(window.location.pathname, window.location.search));
    // Page rendue par le cache du navigateur (retour depuis un autre site) : rien ne charge.
    const auRetourDuCache = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      vider();
      setEtat('repos');
    };
    document.addEventListener('click', auClic);
    window.addEventListener('popstate', auRetour);
    window.addEventListener('pageshow', auRetourDuCache);
    return () => {
      document.removeEventListener('click', auClic);
      window.removeEventListener('popstate', auRetour);
      window.removeEventListener('pageshow', auRetourDuCache);
      vider();
    };
  }, []);

  // L'adresse affichée a changé : la nouvelle page est là.
  useEffect(() => {
    affichee.current = adresse;
    vider();
    setEtat((e) => (e === 'charge' ? 'fin' : 'repos'));
    minuteurs.current.push(window.setTimeout(() => setEtat('repos'), 500));
  }, [adresse]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[10000] h-[3px]"
      style={{
        opacity: etat === 'charge' ? 1 : 0,
        transition: etat === 'fin' ? 'opacity 300ms ease 150ms' : 'none',
      }}
    >
      <div
        className="h-full bg-[#8a8e95]"
        style={{
          width: etat === 'repos' ? '0%' : etat === 'charge' ? '85%' : '100%',
          transition:
            etat === 'charge' ? 'width 8s cubic-bezier(0.1, 0.7, 0.2, 1)' : etat === 'fin' ? 'width 150ms ease-out' : 'none',
        }}
      />
    </div>
  );
}
