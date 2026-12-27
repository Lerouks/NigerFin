import type { PhotoChoisie } from '@/lib/nfi-plus/reglages';

/** La photo d'origine. */
export const FLEUVE: PhotoChoisie = { base: '/nfi-plus/fleuve', alt: 'Le fleuve Niger à Niamey au coucher du soleil, en noir et blanc' };

/**
 * Le fleuve Niger à Niamey, la photo de la page d'attente (Barke11, Wikimedia
 * Commons, CC BY-SA 4.0 : crédit sur la page Confidentialité), en deux cadrages
 * tirés de l'original, le soleil au centre : large pour le téléphone, haut pour
 * les moitiés d'ordinateur. Fichiers déjà prêts : rien à optimiser à la volée.
 *
 * L'administration peut mettre une autre photo à sa place (« Fenêtres et
 * murs ») : /api/admin/nfi-plus/photo lui donne les mêmes trois cadrages.
 */
export function PhotoDuFleuve({
  taillesLarge,
  taillesHaut,
  className,
  photo,
  priority = false,
}: {
  /** Largeur affichée sur téléphone, au format de `sizes`. */
  taillesLarge: string;
  /** Largeur affichée sur tablette et ordinateur. */
  taillesHaut: string;
  className: string;
  /** La photo choisie dans l'administration ; le fleuve sinon. */
  photo?: PhotoChoisie | null;
  /** Chargée tout de suite, pour une image déjà attendue à l'écran. */
  priority?: boolean;
}) {
  const { base, alt } = photo ?? FLEUVE;
  return (
    <picture className={`block overflow-hidden ${className}`}>
      <source media="(min-width: 640px)" srcSet={`${base}-haut-1100.webp 1100w`} sizes={taillesHaut} width={1100} height={1207} />
      <img
        src={`${base}-large-1200.webp`}
        srcSet={`${base}-large-800.webp 800w, ${base}-large-1200.webp 1200w`}
        sizes={taillesLarge}
        width={1200}
        height={715}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={`h-full w-full object-cover ${photo ? '' : 'object-[50%_42%]'}`}
      />
    </picture>
  );
}
