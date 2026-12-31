import Link from 'next/link';
import { paragrapheFr } from '@/lib/typographie-fr';

/** Titre d'une section de l'accueil (maquette D, choisie par le propriétaire le 02/12/2026). */
export const TITRE_SECTION = 'text-[26px] lg:text-[30px] font-bold leading-[1.15] tracking-[-0.02em] text-foreground';

/**
 * En-tête d'une section de l'accueil : le titre, une présentation en gris, sans
 * italique, et un lien en minuscules (« Tout voir → »), sans petites capitales
 * ni filet de couleur. Le lien passe sous le titre sur téléphone, à droite sur
 * un écran plus large.
 */
export function EnteteSection({
  id,
  titre,
  presentation,
  lien,
}: {
  id: string;
  titre: string;
  presentation?: string;
  lien?: { href: string; texte: string };
}) {
  return (
    <header className="mb-[22px] flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h2 id={id} className={TITRE_SECTION}>
          {titre}
        </h2>
        {presentation ? (
          <p className="mt-1.5 max-w-[620px] text-[15px] leading-normal text-gray-500">{paragrapheFr(presentation)}</p>
        ) : null}
      </div>
      {lien ? (
        <Link
          href={lien.href}
          className="relative -my-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-1 after:absolute after:-inset-x-2 after:-inset-y-2 after:content-[''] text-[14px] font-semibold text-[#1a1a1a] underline-offset-4 hover:underline"
        >
          {lien.texte}
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </header>
  );
}
