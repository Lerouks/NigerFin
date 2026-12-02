'use client';

import { useEffect } from 'react';

/**
 * L'identifiant visé par une ancre (« #seance-brvm » donne « seance-brvm ») ;
 * vide si l'ancre est vide ou mal encodée (« #%E0%A4%A », lien abîmé par une
 * messagerie), au lieu de faire planter la page.
 */
export function idDeLAncre(hash: string): string {
  try {
    return decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return '';
  }
}

/** Ouvre le bloc replié visé par l'ancre ; le renvoie s'il était fermé, sinon null. */
function ouvrirCible(hash: string): HTMLDetailsElement | null {
  const id = idDeLAncre(hash);
  if (!id) return null;
  const cible = document.getElementById(id);
  if (!(cible instanceof HTMLDetailsElement) || cible.open) return null;
  cible.open = true;
  return cible;
}

/**
 * Les liens vers un bloc replié de Finance (/finance#seance-brvm depuis la
 * fiche de la BRVM, par exemple) l'ouvrent au lieu de tomber sur sa seule
 * ligne de titre : à l'arrivée sur la page, et au clic sur un lien de la même
 * page (le routeur de Next change l'adresse sans événement hashchange).
 */
export function OuvrirSurAncre() {
  useEffect(() => {
    ouvrirCible(window.location.hash)?.scrollIntoView({ block: 'start' });
    const surClic = (evenement: MouseEvent) => {
      const lien = (evenement.target as Element | null)?.closest?.('a[href*="#"]');
      if (!(lien instanceof HTMLAnchorElement)) return;
      const url = new URL(lien.href, window.location.href);
      if (url.pathname === window.location.pathname) ouvrirCible(url.hash);
    };
    const surAncre = () => {
      ouvrirCible(window.location.hash);
    };
    document.addEventListener('click', surClic);
    window.addEventListener('hashchange', surAncre);
    return () => {
      document.removeEventListener('click', surClic);
      window.removeEventListener('hashchange', surAncre);
    };
  }, []);
  return null;
}
