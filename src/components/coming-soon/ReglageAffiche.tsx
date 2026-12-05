'use client';

import { useLayoutEffect } from 'react';
import { ID_BAS_ATTENTE, ID_PAGE_ATTENTE, reserve } from './reserve-affiche';

/**
 * Tient à jour la place laissée à la photo de la page d'attente : message
 * d'erreur, contrôle anti-robots, remerciement, rotation de l'écran, et arrivée
 * sur la page sans rechargement (le script du premier affichage ne tourne
 * alors pas).
 */
export function ReglageAffiche() {
  useLayoutEffect(() => {
    const page = document.getElementById(ID_PAGE_ATTENTE);
    const bas = document.getElementById(ID_BAS_ATTENTE);
    if (!page || !bas) return;
    const racine = document.documentElement;
    const regler = () => racine.style.setProperty('--nfi-reserve', `${reserve(page, bas)}px`);
    const observateur = new ResizeObserver(regler);
    observateur.observe(bas);
    window.addEventListener('resize', regler);
    regler();
    return () => {
      observateur.disconnect();
      window.removeEventListener('resize', regler);
    };
  }, []);
  return null;
}
