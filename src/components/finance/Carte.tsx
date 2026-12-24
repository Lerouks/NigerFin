import type { ReactNode } from 'react';

/**
 * Une carte de la page Bourse (maquette « S1 · Tableau de bord », choisie par
 * le propriétaire le 04/12/2026) : un titre, sa date dessous, le bouton des sources à
 * droite, puis le contenu. Même cadre que l'ancienne carte des cours du jour.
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
      {/* La date prend toute la largeur sous le titre : à côté du bouton, elle se
          coupait après « séance du » sur un iPhone SE de 320 px. */}
      <header className="relative">
        <div className="flex items-center justify-between gap-3">
          <h2 id={`${id}-titre`} className="min-w-0 text-[16px] font-semibold leading-snug text-[#111]">
            {titre}
          </h2>
          {droite ? <div className="-my-1 shrink-0">{droite}</div> : null}
        </div>
        {date ? <p className="mt-0.5 text-[13px] text-gray-500">{date}</p> : null}
      </header>
      {children}
    </section>
  );
}
