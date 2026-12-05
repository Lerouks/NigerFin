'use client';

import { useEffect, useState, type ReactNode, type RefObject } from 'react';

const HAUTEUR_BARRE = 58;

/**
 * Sur téléphone et iPad en hauteur, le résultat est sous le formulaire : en
 * tournant une molette, on ne le voyait pas bouger. Une barre noire le rappelle
 * en bas de l'écran tant que le chiffre lui-même est plus bas que la partie
 * lisible de l'écran (au-dessus de la barre et du bandeau des cookies). Elle se
 * pose sur le bandeau des cookies quand il est là. Sur ordinateur, le résultat
 * est déjà à côté du formulaire.
 *
 * La position du chiffre est recalculée à chaque défilement, à chaque
 * changement de taille et dès qu'il bouge dans la page : un observateur
 * d'intersection seul ne voyait pas un saut de la page qui passe le chiffre
 * d'un coup, du haut vers le bas de l'écran (retour en haut d'un toucher).
 */
export function BarreResultat({ cible, libelle, valeur }: { cible: RefObject<HTMLElement | null>; libelle: string; valeur: ReactNode | null }) {
  const [visible, setVisible] = useState(false);
  const present = valeur !== null;
  useEffect(() => {
    const bloc = cible.current;
    if (!bloc || !present) return;
    const chiffre = bloc.querySelector('[role="status"] p.font-bold') ?? bloc;
    let image = 0;
    const calculer = () => {
      image = 0;
      const bandeau = parseFloat(getComputedStyle(document.body).getPropertyValue('--hauteur-bandeau-cookies')) || 0;
      const lisibleJusqua = window.innerHeight - bandeau - HAUTEUR_BARRE;
      setVisible(chiffre.getBoundingClientRect().bottom > lisibleJusqua);
    };
    const demander = () => {
      if (!image) image = requestAnimationFrame(calculer);
    };
    calculer();
    window.addEventListener('scroll', demander, { passive: true });
    window.addEventListener('resize', demander);
    // Le chiffre peut aussi bouger sans défilement (bandeau des cookies refermé, page qui s'allonge).
    const obs = new IntersectionObserver(demander, { threshold: [0, 0.5, 1] });
    obs.observe(chiffre);
    return () => {
      window.removeEventListener('scroll', demander);
      window.removeEventListener('resize', demander);
      obs.disconnect();
      if (image) cancelAnimationFrame(image);
    };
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
