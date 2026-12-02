import type { ReactNode } from 'react';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { typographieFr } from '@/lib/typographie-fr';
import { phrasesReglees, regle } from './textes';

/**
 * En-tête des pages 404 et erreur (maquette A, choisie par Raouf le
 * 02/12/2026) : aligné à gauche comme l'en-tête des rubriques, sans grand
 * chiffre en filigrane. La phrase passe au régleur des lignes.
 */
export function EnTeteSecours({ code, titre, phrase, children }: { code?: string; titre: string; phrase: string | string[]; children?: ReactNode }) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 md:pt-20 pb-10 md:pb-14">
      {code ? <p className="mb-2 text-[13px] leading-snug text-gray-500">{code}</p> : null}
      <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight text-[#111]">{typographieFr(titre)}</h1>
      <ReglageLignes>
        <p className="mt-3 max-w-2xl text-[15px] md:text-[16px] leading-relaxed text-gray-600" dangerouslySetInnerHTML={Array.isArray(phrase) ? phrasesReglees(phrase) : regle(phrase)} />
      </ReglageLignes>
      {children}
    </section>
  );
}
