'use client';

import { useEffect, useState, type ReactNode, type RefObject } from 'react';

const HAUTEUR_BARRE = 58;

/**
 * Sur téléphone et iPad en hauteur, le résultat est sous le formulaire : en
 * tournant une molette, on ne le voyait pas bouger. Une barre noire le rappelle
 * en bas de l'écran tant que le chiffre lui-même n'est pas lisible en entier
 * au-dessus d'elle. Elle se pose sur le bandeau des cookies quand il est là.
 * Sur ordinateur, le résultat est déjà à côté du formulaire.
 */
export function BarreResultat({ cible, libelle, valeur }: { cible: RefObject<HTMLElement | null>; libelle: string; valeur: ReactNode | null }) {
  const [visible, setVisible] = useState(false);
  const present = valeur !== null;
  useEffect(() => {
    const bloc = cible.current;
    if (!bloc || !present) return;
    const chiffre = bloc.querySelector('[role="status"] p.font-bold') ?? bloc;
    const obs = new IntersectionObserver(
      ([entree]) => {
        if (entree) setVisible(!entree.isIntersecting && entree.boundingClientRect.top > 0);
      },
      { threshold: 1, rootMargin: `0px 0px -${HAUTEUR_BARRE}px 0px` },
    );
    obs.observe(chiffre);
    return () => obs.disconnect();
  }, [cible, present, libelle]);
  if (!present) return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-x-0 z-40 bg-[#111] text-white transition-transform duration-300 lg:hidden ${
        visible ? 'translate-y-0' : 'translate-y-[calc(100%+var(--hauteur-bandeau-cookies,0px))]'
      }`}
      style={{ bottom: 'var(--hauteur-bandeau-cookies, 0px)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6" style={{ height: HAUTEUR_BARRE }}>
        <span className="min-w-0 text-[14px] leading-tight text-white/70">{libelle}</span>
        <span className="shrink-0 whitespace-nowrap text-[24px] font-bold">{valeur}</span>
      </div>
    </div>
  );
}
