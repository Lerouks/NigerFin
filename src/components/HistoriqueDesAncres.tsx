'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { etatDuSite } from '@/lib/historique';

/**
 * Les ancres (#…) et le retour arrière (01/12/2026).
 *
 * 1. Un lien d'ancre ordinaire (<a href="#…"> : repères de la carte du Niger,
 *    rubriques de Mon compte, « Aller au contenu principal ») crée une entrée
 *    d'historique sans l'état de Next.js, et Next.js ignore ensuite le retour
 *    vers elle (handlePopState : « if (!state) return ») : revenu d'un article,
 *    le lecteur voyait l'article rester à l'écran sous l'adresse de la page
 *    précédente. L'ancre ne change pas de page : on redonne à son entrée l'état
 *    de la page où elle a été suivie.
 *
 * 2. Revenu en arrière vers une adresse qui finit par l'ancre d'une section
 *    (/niger#entreprises, /niger#a-lire), Chrome (ordinateur et Android) saute
 *    sur la section au lieu de rendre l'endroit où le lecteur avait laissé la
 *    page ; Safari rend la bonne position. Une fois arrivé sur la section, on
 *    retire donc l'ancre de l'adresse : rien ne bouge à l'écran, et le retour
 *    rend la position partout. Les ancres qui gardent un état (fiche ouverte de
 *    Finance, leçon ouverte d'Apprendre) ne portent le nom d'aucun élément de
 *    la page et restent dans l'adresse.
 */
function retirerAncreDeSection() {
  const ancre = window.location.hash.slice(1);
  if (!ancre) return;
  let id = ancre;
  try {
    id = decodeURIComponent(ancre);
  } catch {
    // Ancre mal encodée : on la cherche telle quelle.
  }
  if (!document.getElementById(id)) return;
  window.history.replaceState(etatDuSite(), '', window.location.pathname + window.location.search);
}

export function HistoriqueDesAncres() {
  const pathname = usePathname();
  const parametres = useSearchParams();
  const etatDeLaPage = useRef<unknown>(null);

  // Next.js écrit son état dans l'entrée courante avant nos effets ; une page
  // ouverte sur une section (lien partagé, « Voir tous ») y est déjà amenée.
  useEffect(() => {
    const etat: unknown = window.history.state;
    if (etat && typeof etat === 'object' && '__NA' in etat) etatDeLaPage.current = etat;
    const image = window.requestAnimationFrame(retirerAncreDeSection);
    return () => window.cancelAnimationFrame(image);
  }, [pathname, parametres]);

  useEffect(() => {
    const auChangementDAncre = () => {
      if (window.history.state === null && etatDeLaPage.current) {
        window.history.replaceState(etatDeLaPage.current, '', window.location.href);
      }
      retirerAncreDeSection();
    };
    window.addEventListener('hashchange', auChangementDAncre);
    return () => window.removeEventListener('hashchange', auChangementDAncre);
  }, []);

  return null;
}
