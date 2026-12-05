'use client';

import { useLayoutEffect } from 'react';
import { ID_BAS_ATTENTE, ID_PAGE_ATTENTE, reserve } from './reserve-affiche';

/**
 * Tient à jour la place laissée à la photo de la page d'attente : message
 * d'erreur, contrôle anti-robots, remerciement, rotation de l'écran, et arrivée
 * sur la page sans rechargement (le script du premier affichage ne tourne
 * alors pas).
 *
 * Après le premier réglage, la mesure et l'écriture attendent l'image suivante
 * (requestAnimationFrame) : faites dans le rappel de l'observateur pendant que
 * le cadre de Cloudflare change de taille, elles déclenchaient l'erreur
 * « ResizeObserver loop completed with undelivered notifications » sur iPhone
 * et iPad (constaté en production le 05/12/2026). Une valeur inchangée n'est
 * pas réécrite.
 */
export function ReglageAffiche() {
  useLayoutEffect(() => {
    const page = document.getElementById(ID_PAGE_ATTENTE);
    const bas = document.getElementById(ID_BAS_ATTENTE);
    if (!page || !bas) return;
    const racine = document.documentElement;
    const regler = () => {
      const valeur = `${reserve(page, bas)}px`;
      if (racine.style.getPropertyValue('--nfi-reserve') !== valeur) racine.style.setProperty('--nfi-reserve', valeur);
    };
    let image = 0;
    const reglerImageSuivante = () => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(regler);
    };
    const observateur = new ResizeObserver(reglerImageSuivante);
    observateur.observe(bas);
    window.addEventListener('resize', reglerImageSuivante);
    regler();
    return () => {
      cancelAnimationFrame(image);
      observateur.disconnect();
      window.removeEventListener('resize', reglerImageSuivante);
    };
  }, []);
  return null;
}
