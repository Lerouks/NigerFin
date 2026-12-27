'use client';

import { useEffect, useState, type RefObject } from 'react';

/** En dessous, ce n'est pas un clavier : la barre du navigateur qui se replie, une barre d'outils. */
const HAUTEUR_MIN_DU_CLAVIER = 120;

const estUnChamp = (e: Element | null) => e instanceof HTMLElement && (e.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName));

/**
 * Une carte posée en bas d'un téléphone et le clavier (27/12/2026). Sur iPhone
 * comme sur Android, le clavier passe par-dessus la page sans la réduire : une
 * carte fixée en bas disparaît dessous. On mesure ce qu'il cache
 * (visualViewport), et la carte monte d'autant par sa variable `--clavier`.
 *
 * `clavier` : ouvert sur un champ de la carte. `ailleurs` : le lecteur écrit dans
 * un autre champ de la page (un commentaire), la carte s'efface le temps qu'il finisse.
 */
export function useSuivreLeClavier(carte: RefObject<HTMLElement | null>, actif: boolean): { clavier: boolean; ailleurs: boolean } {
  const [clavier, setClavier] = useState(false);
  const [ailleurs, setAilleurs] = useState(false);

  useEffect(() => {
    const element = carte.current;
    const ecran = window.visualViewport;
    if (!actif || !element) return;

    const suivre = () => {
      const dedans = element.contains(document.activeElement) && estUnChamp(document.activeElement);
      setAilleurs(!dedans && estUnChamp(document.activeElement));
      // Page agrandie à deux doigts : la mesure ne dit plus rien du clavier.
      const cache = ecran && ecran.scale < 1.05 ? window.innerHeight - ecran.height - ecran.offsetTop : 0;
      const ouvert = dedans && cache > HAUTEUR_MIN_DU_CLAVIER;
      element.style.setProperty('--clavier', ouvert ? `${Math.round(cache)}px` : '0px');
      setClavier(ouvert);
    };
    // Au passage d'un champ à l'autre, le focus quitte la page un instant : on attend qu'il soit posé.
    const auFocus = () => requestAnimationFrame(suivre);

    suivre();
    ecran?.addEventListener('resize', suivre);
    ecran?.addEventListener('scroll', suivre);
    document.addEventListener('focusin', auFocus);
    document.addEventListener('focusout', auFocus);
    return () => {
      ecran?.removeEventListener('resize', suivre);
      ecran?.removeEventListener('scroll', suivre);
      document.removeEventListener('focusin', auFocus);
      document.removeEventListener('focusout', auFocus);
    };
  }, [carte, actif]);

  return { clavier: actif && clavier, ailleurs: actif && ailleurs };
}
