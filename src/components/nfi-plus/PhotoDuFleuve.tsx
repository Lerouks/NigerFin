/**
 * Le fleuve Niger à Niamey, la photo de la page d'attente (Barke11, Wikimedia
 * Commons, CC BY-SA 4.0 : crédit sur la page Confidentialité), en deux cadrages
 * tirés de l'original, le soleil au centre : large pour le téléphone, haut pour
 * les moitiés d'ordinateur. Fichiers déjà prêts : rien à optimiser à la volée.
 */
export function PhotoDuFleuve({
  taillesLarge,
  taillesHaut,
  className,
  priority = false,
}: {
  /** Largeur affichée sur téléphone, au format de `sizes`. */
  taillesLarge: string;
  /** Largeur affichée sur tablette et ordinateur. */
  taillesHaut: string;
  className: string;
  /** Chargée tout de suite, pour une image déjà attendue à l'écran. */
  priority?: boolean;
}) {
  return (
    <picture className={`block overflow-hidden ${className}`}>
      <source media="(min-width: 640px)" srcSet="/nfi-plus/fleuve-haut-1100.webp 1100w" sizes={taillesHaut} width={1100} height={1207} />
      <img
        src="/nfi-plus/fleuve-large-1200.webp"
        srcSet="/nfi-plus/fleuve-large-800.webp 800w, /nfi-plus/fleuve-large-1200.webp 1200w"
        sizes={taillesLarge}
        width={1200}
        height={715}
        alt="Le fleuve Niger à Niamey au coucher du soleil, en noir et blanc"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className="h-full w-full object-cover object-[50%_42%]"
      />
    </picture>
  );
}
