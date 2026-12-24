'use client';

import { useEffect, useRef, type RefObject } from 'react';

/** Ce qui reçoit le focus au clavier dans une fenêtre. */
const FOCALISABLES = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

/**
 * Où va le focus sur Tab (ou Maj+Tab) : du dernier élément au premier, du
 * premier (ou de la fenêtre elle-même) au dernier, et dans la fenêtre si le
 * focus en était sorti. null : le navigateur avance seul, sans en sortir.
 */
export function focusSuivant<T>(elements: readonly T[], actif: T | null, arriere: boolean, fenetre: T, dedans: boolean): T | null {
  if (elements.length === 0) return fenetre;
  const premier = elements[0]!;
  const dernier = elements[elements.length - 1]!;
  if (!dedans) return arriere ? dernier : premier;
  if (arriere) return actif === premier || actif === fenetre ? dernier : null;
  return actif === dernier ? premier : null;
}

/**
 * Le clavier dans une fenêtre modale (newsletter, recherche, suppression du
 * compte) : à l'ouverture, le focus entre dans la fenêtre ; Tab et Maj+Tab y
 * restent ; Échap la ferme ; à la fermeture, le focus revient à l'élément d'où
 * l'on venait. Avant le 23/12/2026, Tab sortait de la fenêtre vers la page
 * cachée derrière le voile, et le focus n'y entrait pas toujours.
 *
 * focusInitial : un élément précis (le champ de recherche), « fenetre » pour la
 * fenêtre elle-même (une fenêtre qui s'ouvre sans qu'on l'ait demandée ne doit
 * pas ouvrir le clavier du téléphone), sinon le premier élément focalisable.
 * La fenêtre porte tabIndex={-1} pour pouvoir recevoir le focus.
 */
export function useFenetreModale(
  fenetre: RefObject<HTMLElement | null>,
  ouverte: boolean,
  fermer: () => void,
  focusInitial?: RefObject<HTMLElement | null> | 'fenetre',
): void {
  // La dernière version de fermer, sans rouvrir la fenêtre à chaque rendu.
  const fermerRef = useRef(fermer);
  useEffect(() => {
    fermerRef.current = fermer;
  }, [fermer]);

  useEffect(() => {
    if (!ouverte) return;
    const boite = fenetre.current;
    if (!boite) return;
    const actifAvant = document.activeElement;
    const origine = actifAvant instanceof HTMLElement && actifAvant !== document.body ? actifAvant : null;
    const visibles = () =>
      Array.from(boite.querySelectorAll<HTMLElement>(FOCALISABLES)).filter((el) => el.getClientRects().length > 0);

    const cible = focusInitial === 'fenetre' ? boite : (focusInitial?.current ?? visibles()[0] ?? boite);
    cible.focus({ preventScroll: true });

    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        fermerRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const actif = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const suivant = focusSuivant(visibles(), actif, e.shiftKey, boite, actif !== null && boite.contains(actif));
      if (suivant) {
        e.preventDefault();
        suivant.focus();
      }
    };
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('keydown', touche);
      if (origine?.isConnected) origine.focus({ preventScroll: true });
    };
  }, [ouverte, fenetre, focusInitial]);
}
