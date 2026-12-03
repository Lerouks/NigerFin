import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Un bloc replié de la page Finance, sous les cours du jour (02/12/2026) : un
 * titre et sa date, le détail s'ouvre dessous. Élément details natif : il
 * s'ouvre sans script, au doigt comme au clavier, et son contenu reste dans la
 * page pour les moteurs de recherche. Fermé à l'arrivée sur tous les écrans.
 * Son contenu est un conteneur (03/12/2026) : ses colonnes suivent la largeur
 * du volet, pleine page jusqu'à 1 279 px, colonne de droite au-delà.
 */
export function Repli({ id, titre, date, children }: { id: string; titre: string; date: string; children: ReactNode }) {
  return (
    <details id={id} className="group/repli scroll-mt-20 lg:scroll-mt-32 rounded-xl border border-black/10 bg-white">
      <summary className="relative flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-xl py-4 pl-4 pr-12 sm:pl-6 sm:pr-14 [&::-webkit-details-marker]:hidden">
        <h2 className="text-[17px] sm:text-[18px] font-bold tracking-tight text-[#111]">{titre}</h2>
        <span className="text-[13px] text-gray-500">{date}</span>
        <ChevronDown
          aria-hidden="true"
          className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500 transition-transform duration-200 group-open/repli:rotate-180 sm:right-6"
        />
      </summary>
      <div className="@container border-t border-black/8 px-4 pb-5 pt-5 sm:px-6 sm:pb-6">{children}</div>
    </details>
  );
}
