import type { ReactNode } from 'react';

/**
 * Une carte de la page Bourse (maquette « S1 · Tableau de bord », choisie par
 * Raouf le 04/12/2026) : un titre, sa date à côté, un bouton à droite si
 * besoin, puis le contenu. Même cadre que l'ancienne carte des cours du jour.
 * L'identifiant sert d'ancre (« /bourse#seance-brvm ») ; l'en-tête fixe du
 * site ne cache pas le titre à l'arrivée.
 */
export function Carte({
  id,
  titre,
  date,
  droite,
  className = '',
  children,
}: {
  id: string;
  titre: string;
  date?: string | null;
  droite?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titre`}
      className={`@container min-w-0 scroll-mt-20 lg:scroll-mt-32 rounded-xl border border-black/10 bg-white px-4 py-5 sm:p-6 ${className}`}
    >
      <header className="relative flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 id={`${id}-titre`} className="text-[18px] sm:text-[19px] font-bold tracking-tight text-[#111]">
            {titre}
          </h2>
          {date ? <p className="text-[13px] text-gray-500">{date}</p> : null}
        </div>
        {droite}
      </header>
      {children}
    </section>
  );
}
