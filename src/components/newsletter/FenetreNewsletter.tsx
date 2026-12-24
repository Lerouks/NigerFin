'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { X } from 'lucide-react';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import type { ApercuArticle } from '@/lib/newsletter/apercu-telephone';
import { PHRASE_NEWSLETTER } from '@/lib/newsletter/phrases';
import { paragrapheFr } from '@/lib/typographie-fr';
import { FormulaireNewsletterCourt } from './FormulaireNewsletterCourt';
import { TelephoneSite } from './TelephoneSite';
import { TitreNewsletter } from './TitreNewsletter';
import { noterFermeture, useChoixCookiesFait, useFinDuTexteAtteinte, usePeutProposer } from './regles-affichage';
import { useFenetreModale } from '@/hooks/useFenetreModale';

/**
 * La fenêtre de la newsletter sur un article : la maquette C, choisie par le propriétaire
 * le 07/12/2026 (« j'aime bien le fait que ça apparaisse comme ça »). Elle
 * s'ouvre à la fin du texte, et non plus au bout de 30 secondes, jamais en même
 * temps que le bandeau des cookies, sans flèche, avec la phrase de la page
 * Newsletter. Le téléphone reste (le propriétaire le trouve « original », 05/12/2026) et
 * son écran montre les derniers articles publiés.
 */
export function FenetreNewsletter({
  repere,
  apercu,
}: {
  repere: RefObject<HTMLElement | null>;
  /** Les derniers articles publiés, pour l'écran du téléphone. */
  apercu: ApercuArticle[];
}) {
  const peut = usePeutProposer();
  const cookies = useChoixCookiesFait();
  const finAtteinte = useFinDuTexteAtteinte(repere);
  const [fermee, setFermee] = useState(false);
  const [entree, setEntree] = useState(false);
  const fenetreRef = useRef<HTMLDivElement>(null);
  const visible = peut && cookies && finAtteinte && !fermee;

  const fermer = () => {
    noterFermeture();
    setEntree(false);
    setTimeout(() => setFermee(true), 300);
  };

  // Le focus entre dans la fenêtre (la fenêtre elle-même : elle s'ouvre sans
  // qu'on l'ait demandée, le clavier du téléphone ne doit pas surgir), Tab y
  // reste, Échap la ferme.
  useFenetreModale(fenetreRef, visible, fermer, 'fenetre');

  useEffect(() => {
    if (!visible) return;
    const image = requestAnimationFrame(() => requestAnimationFrame(() => setEntree(true)));
    return () => cancelAnimationFrame(image);
  }, [visible]);

  if (!visible) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-90 transition-colors duration-300 ${entree ? 'bg-black/40' : 'bg-black/0'}`}
        onClick={fermer}
        aria-hidden="true"
      />
      <div
        ref={fenetreRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fenetre-newsletter-titre"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-91 focus:outline-hidden sm:inset-0 sm:flex sm:items-center sm:justify-center"
      >
        <div
          className={`pointer-events-auto relative w-full rounded-t-xl bg-white shadow-2xl transition-all duration-300 ease-out sm:mx-4 sm:max-w-[420px] sm:rounded-xl ${
            entree ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 sm:translate-y-4'
          }`}
        >
          <button
            type="button"
            onClick={fermer}
            aria-label="Fermer"
            className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center text-gray-500 transition-colors hover:text-[#111]"
          >
            <X className="h-5 w-5" />
          </button>
          {/* Sur téléphone, la fenêtre prend environ la moitié de l'écran au plus
              (07/12/2026) : le téléphone suit la hauteur de l'écran et la phrase reste
              sur tablette et ordinateur. Google demande une petite part de l'écran, et
              Nielsen Norman Group déconseille la fenêtre plein écran pour une newsletter. */}
          <div className="px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center min-[360px]:px-6 sm:px-8 sm:pt-6 sm:pb-8">
            <TelephoneSite
              articles={apercu}
              className="mx-auto w-32 max-sm:supports-[height:1svh]:w-[min(8rem,14.4svh)] sm:w-36"
            />
            {/* La taille suit la largeur de la fenêtre (20 px au plus) : « La finance
                du Niger à Wall Street » tient toujours sur une ligne, le titre sur deux. */}
            <div className="@container mt-1">
              <h2 id="fenetre-newsletter-titre" className="text-[length:min(20px,6.2cqw)] font-semibold leading-snug text-[#111]">
                <TitreNewsletter />
              </h2>
            </div>
            <ReglageLignes>
              <p className="mt-2 text-[15px] leading-relaxed text-gray-600 max-sm:hidden">
                {paragrapheFr(PHRASE_NEWSLETTER)}
              </p>
            </ReglageLignes>
            <div className="mt-4 sm:mt-5">
              <FormulaireNewsletterCourt source="popup_scroll" action="newsletter-fenetre" onFin={() => setTimeout(fermer, 2500)} />
            </div>
            <p className="mt-3 text-[12px] text-gray-500">Gratuit. Désinscription à tout moment.</p>
          </div>
        </div>
      </div>
    </>
  );
}
