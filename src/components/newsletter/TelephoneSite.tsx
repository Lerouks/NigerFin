'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, Ellipsis, Menu } from 'lucide-react';
import type { ApercuArticle } from '@/lib/newsletter/apercu-telephone';

/** L'écran est dessiné à la taille d'un iPhone (393 points de large), puis réduit. */
const LARGEUR_PAGE = 393;
const HAUTEUR_PAGE = 854;

/**
 * Le téléphone de la fenêtre newsletter (07/12/2026). Le cadre d'iPhone reste
 * celui que le propriétaire trouve « original » (05/12/2026) ; son écran ne montre plus
 * une capture figée d'avril 2026, mais l'accueil du site tel qu'il est, avec
 * les derniers articles publiés : il se met à jour tout seul.
 *
 * Le cadre (public/images/telephone-cadre.png, 800 × 1000) a l'écran percé :
 * x de 212 à 587, y de 92 à 907, arrondi de 60. L'écran dessiné passe dessous.
 * Purement décoratif : caché aux lecteurs d'écran, sans lien.
 */
export function TelephoneSite({ articles, className = '' }: { articles: ApercuArticle[]; className?: string }) {
  const ecran = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);

  useLayoutEffect(() => {
    const element = ecran.current;
    if (!element) return;
    const mesurer = () => setEchelle(element.clientWidth / LARGEUR_PAGE);
    mesurer();
    if (typeof ResizeObserver === 'undefined') return;
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);

  const [vedette, suivant] = articles;

  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div
        ref={ecran}
        className="absolute overflow-hidden bg-[#fafafa]"
        style={{ left: '26.5%', top: '9.2%', width: '46.875%', height: '81.5%', borderRadius: '16% / 7.362%' }}
      >
        {echelle > 0 && (
          <div
            className="relative bg-[#fafafa] text-left text-[#1a1a1a] [text-wrap:wrap]"
            style={{ width: LARGEUR_PAGE, height: HAUTEUR_PAGE, transform: `scale(${echelle})`, transformOrigin: '0 0' }}
          >
            {/* Barre d'état du téléphone */}
            <div className="flex h-[54px] items-center justify-between bg-white pt-[6px] pl-[52px] pr-[30px]">
              <span className="text-[17px] font-semibold tracking-[-0.01em]">9:41</span>
              <svg width="78" height="13" viewBox="0 0 78 13" fill="#111">
                <rect x="0" y="9" width="3" height="4" rx="1" />
                <rect x="5" y="6.5" width="3" height="6.5" rx="1" />
                <rect x="10" y="4" width="3" height="9" rx="1" />
                <rect x="15" y="1" width="3" height="12" rx="1" />
                <path d="M30 4.6a10 10 0 0 1 13 0l-1.4 1.5a8 8 0 0 0-10.2 0zM32.6 7.4a6 6 0 0 1 7.8 0L39 8.9a4 4 0 0 0-5 0zM35.3 10.2a2 2 0 0 1 2.4 0l-1.2 1.4z" />
                <rect x="52" y="0.5" width="22" height="12" rx="3.5" fill="none" stroke="#111" strokeOpacity="0.4" />
                <rect x="54" y="2.5" width="18" height="8" rx="2" />
                <rect x="75.5" y="4.5" width="1.5" height="4" rx="0.75" fillOpacity="0.4" />
              </svg>
            </div>

            {/* En-tête du site, comme sur un téléphone */}
            <div className="relative flex h-16 items-center justify-between border-b border-black/6 bg-white px-4">
              <Menu className="ml-[6px] h-5 w-5" />
              <span className="absolute left-1/2 -translate-x-1/2 font-[family-name:var(--font-playfair)] text-[20px] font-bold tracking-[0.01em] whitespace-nowrap">
                NFI&nbsp;REPORT
              </span>
              <span className="inline-flex min-h-[44px] items-center rounded-[4px] bg-[#111] px-4 text-[13px] font-medium text-white">
                S’abonner
              </span>
            </div>

            {/* « Dernières actualités » de l'accueil, avec les vrais derniers articles */}
            <div className="px-4 pt-8">
              <p className="text-[26px] font-bold leading-[1.15] tracking-[-0.02em]">Dernières actualités</p>
              <p className="mt-2 text-[14px] font-semibold">Tous les articles →</p>
              {vedette ? (
                <div className="mt-[22px]">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#eeeeee]">
                    <Image src={vedette.image} alt="" fill sizes="64px" className="object-cover" />
                  </div>
                  <p className="mt-3.5 mb-1.5 text-[13px] leading-snug text-gray-500">{vedette.meta}</p>
                  <p className="text-[23px] font-bold leading-[1.15] tracking-[-0.02em]">{vedette.titre}</p>
                  {vedette.extrait ? (
                    <p className="mt-2.5 line-clamp-3 text-[16px] leading-[1.55] text-gray-700">{vedette.extrait}</p>
                  ) : null}
                </div>
              ) : null}
              {suivant ? (
                <div className="mt-7 flex items-start gap-4">
                  <div className="relative aspect-[16/10] w-[120px] shrink-0 overflow-hidden rounded-md bg-[#eeeeee]">
                    <Image src={suivant.image} alt="" fill sizes="24px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="mb-1.5 text-[13px] leading-snug text-gray-500">{suivant.meta}</p>
                    <p className="line-clamp-3 text-[16px] font-semibold leading-[1.3]">{suivant.titre}</p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Barre de Safari, posée sur la page */}
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-white via-white/80 to-transparent px-3 pt-6 pb-[30px]">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.12)]">
                <ChevronLeft className="h-6 w-6 text-gray-400" />
              </span>
              <span className="flex h-12 flex-1 items-center justify-center rounded-full bg-white text-[17px] text-[#111] shadow-[0_2px_10px_rgba(0,0,0,0.12)]">
                nfireport.com
              </span>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.12)]">
                <Ellipsis className="h-6 w-6 text-[#111]" />
              </span>
            </div>
          </div>
        )}
      </div>
      <Image
        src="/images/telephone-cadre.png"
        alt=""
        width={400}
        height={500}
        sizes="(min-width: 640px) 144px, 128px"
        className="pointer-events-none relative h-auto w-full select-none"
      />
    </div>
  );
}
