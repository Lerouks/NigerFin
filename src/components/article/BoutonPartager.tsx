'use client';

import { Check, Share } from 'lucide-react';
import { usePartage } from './usePartage';

/**
 * Le bouton Partager en haut d'un article (version A choisie par le propriétaire
 * le 31/12/2026). Au doigt, sur téléphone et tablette, il ouvre le menu de
 * partage de l'appareil. À la souris, ou dans un navigateur intégré sans ce menu,
 * il copie le lien et le dit. Zone à toucher de 44 px, dont les marges négatives
 * gardent la ligne à la hauteur du texte et l'icône au bord de la colonne.
 */
export function BoutonPartager({ titre, url }: { titre: string; url: string }) {
  const { copie, copier, partager } = usePartage(titre, url);
  const auClic = () => void (window.matchMedia('(pointer: coarse)').matches ? partager() : copier());

  return (
    <div className="relative -my-3 -mr-3 ml-auto shrink-0">
      <button
        type="button"
        onClick={auClic}
        aria-label="Partager cet article"
        className="flex h-11 w-11 items-center justify-center rounded-full text-gray-600 transition-colors hover:text-black"
      >
        {copie ? (
          <Check className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Share className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
      <span
        role="status"
        className={
          copie
            ? 'absolute right-3 top-full z-10 whitespace-nowrap rounded-md bg-[#111] px-2.5 py-1.5 text-[13px] leading-snug text-white'
            : 'sr-only'
        }
      >
        {copie ? 'Lien copié' : ''}
      </span>
    </div>
  );
}
