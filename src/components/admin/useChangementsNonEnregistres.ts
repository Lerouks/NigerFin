'use client';

import { useEffect } from 'react';

export const QUITTER_SANS_ENREGISTRER =
  'Vos changements ne sont pas enregistrés. Quitter la page quand même\u202f?';

/**
 * Le lien touché mène-t-il hors de la page en cours, dans le site ? Les liens
 * vers un autre site, un autre onglet, un téléchargement ou une ancre de la
 * même page ne font rien perdre : ils ne demandent rien.
 */
export function lienQuitteLaPage(
  lien: { href: string; target?: string; hasDownload?: boolean },
  pageActuelle: string,
): boolean {
  if (lien.hasDownload) return false;
  if (lien.target && lien.target !== '_self') return false;
  let cible: URL;
  let actuelle: URL;
  try {
    actuelle = new URL(pageActuelle);
    cible = new URL(lien.href, actuelle);
  } catch {
    return false;
  }
  if (cible.protocol !== 'http:' && cible.protocol !== 'https:') return false;
  if (cible.origin !== actuelle.origin) return false;
  return cible.pathname !== actuelle.pathname || cible.search !== actuelle.search;
}

/**
 * Demande confirmation avant de quitter une page de l'admin dont les
 * changements ne sont pas enregistrés. Safari sur iPhone n'affiche jamais
 * l'alerte de « beforeunload » : les liens internes (menu du Cockpit) sont
 * donc aussi interceptés, avant que Next.js ne lance la navigation.
 */
export function useChangementsNonEnregistres(actif: boolean, message = QUITTER_SANS_ENREGISTRER): void {
  useEffect(() => {
    if (!actif) return;

    const avantDeQuitter = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Exigé par les navigateurs qui n'affichent l'alerte qu'avec une valeur.
      e.returnValue = '';
    };

    const auToucher = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const lien = (e.target as Element | null)?.closest?.('a[href]');
      if (!(lien instanceof HTMLAnchorElement)) return;
      const quitte = lienQuitteLaPage(
        { href: lien.href, target: lien.target, hasDownload: lien.hasAttribute('download') },
        window.location.href,
      );
      if (quitte && !window.confirm(message)) e.preventDefault();
    };

    window.addEventListener('beforeunload', avantDeQuitter);
    document.addEventListener('click', auToucher, true);
    return () => {
      window.removeEventListener('beforeunload', avantDeQuitter);
      document.removeEventListener('click', auToucher, true);
    };
  }, [actif, message]);
}
