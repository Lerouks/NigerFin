import Link from 'next/link';
import { RUBRIQUES_SECOURS } from './textes';

/**
 * Les rubriques du menu, en liste à filets (page d'erreur). Colonne centrée
 * sous l'en-tête centré depuis le 04/12/2026 : sur ordinateur, elle ne colle
 * plus à la marge gauche.
 */
export function ListeRubriques() {
  return (
    <section aria-labelledby="secours-rubriques" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 md:pb-24">
      <h2 id="secours-rubriques" className="text-[22px] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-foreground">
        Les rubriques
      </h2>
      <ul className="mt-4 border-t border-black/10">
        {RUBRIQUES_SECOURS.map((r) => (
          <li key={r.href} className="border-b border-black/10">
            <Link href={r.href} className="group flex min-h-[56px] items-center justify-between gap-4 py-3">
              <span className="min-w-0">
                <span className="block text-[17px] font-semibold text-[#111] group-hover:text-[#111]/70 transition-colors">{r.label}</span>
                {r.detail ? <span className="block text-[14px] text-gray-500">{r.detail}</span> : null}
              </span>
              <span aria-hidden="true" className="text-[18px] text-gray-400 group-hover:text-[#111] transition-colors">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
