'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, Ellipsis, Menu } from 'lucide-react';
import { Iphone } from '@/components/nfi-plus/Iphone';
import type { ApercuArticle } from '@/lib/newsletter/apercu-telephone';

/** L'écran est dessiné à la taille d'un iPhone (393 points de large), puis réduit. */
const LARGEUR_PAGE = 393;
const HAUTEUR_PAGE = 852;

/**
 * Le téléphone de la fenêtre du Relevé NFI (07/12/2026), que le propriétaire
 * trouve « original ». Son écran montre l'accueil du site tel qu'il est, avec
 * les derniers articles publiés : il se met à jour tout seul. Depuis le
 * 27/12/2026, il a le cadre des autres téléphones du site (Iphone.tsx).
 * Purement décoratif : caché aux lecteurs d'écran, sans lien.
 */
export function TelephoneSite({ articles, className }: { articles: ApercuArticle[]; className: string }) {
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
    <div aria-hidden="true">
      <Iphone className={className}>
        <div ref={ecran} className="absolute inset-0 overflow-hidden bg-[#fafafa]">
          <div
            className="relative bg-[#fafafa] text-left text-[#1a1a1a] [text-wrap:wrap]"
            style={{ width: LARGEUR_PAGE, height: HAUTEUR_PAGE, transform: `scale(${echelle})`, transformOrigin: '0 0' }}
          >
            {/* La zone de l'heure et de l'îlot, dessinés par le téléphone */}
            <div className="h-[54px] bg-white" />

            {/* En-tête du site, comme sur un téléphone */}
            <div className="relative flex h-16 items-center justify-between border-b border-black/6 bg-white px-4">
              <Menu className="ml-[6px] h-5 w-5" />
              <span className="absolute left-1/2 -translate-x-1/2 font-[family-name:var(--font-playfair)] text-[20px] font-bold tracking-[0.01em] whitespace-nowrap">
                NFI&nbsp;REPORT
              </span>
              <span className="inline-flex min-h-[44px] items-center rounded-[4px] bg-[#111] px-4 text-[13px] font-medium text-white">
                NFI+
              </span>
            </div>

            {/* « Dernières actualités » de l'accueil, avec les vrais derniers articles */}
            <div className="px-4 pt-8">
              <p className="text-[26px] font-bold leading-[1.15] tracking-[-0.02em]">Dernières actualités</p>
              <p className="mt-2 text-[14px] font-semibold">Tous les articles →</p>
              {vedette ? (
                <div className="mt-[22px]">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#eeeeee]">
                    <Image src={vedette.image} alt="" fill sizes="260px" loading="eager" className="object-cover" />
                  </div>
                  <p className="mt-3.5 mb-1.5 text-[13px] leading-snug text-gray-500">{vedette.meta}</p>
                  <p className="text-[23px] font-bold leading-[1.15] tracking-[-0.02em] [text-wrap:balance]">{vedette.titre}</p>
                  {vedette.extrait ? (
                    <p className="mt-2.5 text-[16px] leading-[1.55] text-gray-700">{vedette.extrait}</p>
                  ) : null}
                </div>
              ) : null}
              {suivant ? (
                <div className="mt-7 flex items-start gap-4">
                  <div className="relative aspect-[16/10] w-[120px] shrink-0 overflow-hidden rounded-md bg-[#eeeeee]">
                    <Image src={suivant.image} alt="" fill sizes="90px" loading="eager" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="mb-1.5 text-[13px] leading-snug text-gray-500">{suivant.meta}</p>
                    <p className="text-[16px] font-semibold leading-[1.3] [text-wrap:balance]">{suivant.titre}</p>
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
        </div>
      </Iphone>
    </div>
  );
}
