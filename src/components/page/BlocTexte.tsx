import type { ReactNode } from 'react';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regle, regleHtml } from './texte-regle';

/** Un bloc de texte long : intertitre, paragraphe (HTML court) ou liste. */
export type Bloc = { titre: string } | { paragraphe: string } | { liste: readonly string[] };

const H2 = 'text-[22px] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]';
const TEXTE = 'text-[15px] md:text-[16px] leading-relaxed text-gray-700';

/**
 * Texte long en bas des pages de la société (À propos, Contact, Plan du site),
 * dans la colonne de lecture de la maquette A choisie par Raouf le 02/12/2026 :
 * aligné à gauche et passé en entier au régleur des lignes (aucune dernière
 * ligne de deux ou trois mots, aucun mot-outil ni début de phrase en bout de ligne).
 */
export function BlocTexte({ blocs, children }: { blocs: readonly Bloc[]; children?: ReactNode }) {
  return (
    <section className="border-t border-black/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <ReglageLignes className="max-w-2xl">
          {blocs.map((b, i) =>
            'titre' in b ? (
              <h2 key={i} className={`${H2} ${i > 0 ? 'mt-10' : ''}`} dangerouslySetInnerHTML={regle(b.titre)} />
            ) : 'paragraphe' in b ? (
              <p key={i} className={`mt-4 ${TEXTE}`} dangerouslySetInnerHTML={regleHtml(b.paragraphe)} />
            ) : (
              <ul key={i} className="mt-4 space-y-3 list-disc pl-5 marker:text-gray-400">
                {b.liste.map((element, j) => (
                  <li key={j} className={`pl-1 ${TEXTE}`} dangerouslySetInnerHTML={regleHtml(element)} />
                ))}
              </ul>
            ),
          )}
        </ReglageLignes>
        {children}
      </div>
    </section>
  );
}
