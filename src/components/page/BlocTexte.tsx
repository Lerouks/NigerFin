import type { ReactNode } from 'react';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regle, regleHtml, regleHtmlCentre } from './texte-regle';

/** Un bloc de texte long : intertitre, paragraphe (HTML court) ou liste. */
export type Bloc = { titre: string } | { paragraphe: string } | { liste: readonly string[] };

/**
 * Sous 381 px, la taille de l'intertitre suit la largeur de la colonne (18,1 px à
 * 320 px, 20,7 px à 360 px, 22 px au-delà) : en 22 px fixes, « Comment naviguer
 * efficacement » (342 px) ne tenait pas dans la colonne de 288 px de l'iPhone SE
 * ni dans celle de 328 px d'Android 360, et se coupait en deux lignes (23/12/2026).
 */
const H2 = 'text-[length:min(22px,calc((100vw-2rem)*0.063))] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]';
const TEXTE = 'text-[15px] md:text-[16px] leading-relaxed text-gray-700';

/**
 * Texte long en bas des pages de la société (À propos, Contact, Plan du site),
 * dans la colonne de lecture de la maquette A choisie par le propriétaire le 02/12/2026 :
 * aligné à gauche, ou tout centré avec `centre` (À propos, Contact, Plan du site
 * depuis le 03/12/2026), et passé en entier au régleur des lignes (aucune dernière
 * ligne de deux ou trois mots, aucun mot-outil ni début de phrase en bout de ligne),
 * avec les règles du texte centré quand il est au centre (07/12/2026).
 */
/** Version centrée (B choisie par le propriétaire le 03/12/2026, « mieux lisible ») : lignes
 * d'environ 60 signes, texte un peu plus grand, interligne plus aéré. */
export const COLONNE_CENTREE = 'max-w-[34rem] mx-auto text-center';
const TEXTE_CENTRE = 'text-[16px] md:text-[17px] leading-[1.75] text-gray-700';

/** La première lettre du texte en majuscule, balises laissées telles quelles. */
function majuscule(html: string): string {
  return html.replace(/^((?:<[^>]+>)*)(\p{Ll})/u, (_, balises: string, lettre: string) => `${balises}${lettre.toUpperCase()}`);
}

/** « <strong>Libellé</strong> : suite » donne le libellé et la suite, sinon null. */
function libelle(element: string): { libelle: string; suite: string } | null {
  const m = /^<strong>([^<]+)<\/strong>\s*:\s*([\s\S]+)$/.exec(element.trim());
  if (!m || m[1] === undefined || m[2] === undefined) return null;
  return { libelle: m[1], suite: m[2] };
}

export function BlocTexte({ blocs, centre = false, children }: { blocs: readonly Bloc[]; centre?: boolean; children?: ReactNode }) {
  return (
    <section className="border-t border-black/8" data-reglage-centre={centre ? '' : undefined}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <ReglageLignes className={centre ? COLONNE_CENTREE : 'max-w-2xl'}>
          {blocs.map((b, i) =>
            'titre' in b ? (
              <h2 key={i} className={`${H2} ${i > 0 ? 'mt-10' : ''}`} dangerouslySetInnerHTML={regle(b.titre)} />
            ) : 'paragraphe' in b ? (
              <p key={i} className={`mt-4 ${centre ? TEXTE_CENTRE : TEXTE}`} dangerouslySetInnerHTML={(centre ? regleHtmlCentre : regleHtml)(b.paragraphe)} />
            ) : centre ? (
              // Centré, une puce ne sert plus de repère : le libellé en gras passe
              // sur sa propre ligne, la suite dessous, avec de l'air entre les éléments.
              <div key={i} role="list" className="mt-6 space-y-5">
                {b.liste.map((element, j) => {
                  const l = libelle(element);
                  return (
                    <div key={j} role="listitem">
                      {l ? (
                        <>
                          <h3 className="text-[16px] md:text-[17px] font-semibold leading-snug text-[#111]" dangerouslySetInnerHTML={regle(l.libelle)} />
                          <p className={`mt-1 ${TEXTE_CENTRE}`} dangerouslySetInnerHTML={regleHtmlCentre(majuscule(l.suite))} />
                        </>
                      ) : (
                        <p className={TEXTE_CENTRE} dangerouslySetInnerHTML={regleHtmlCentre(element)} />
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <ul key={i} className="mt-4 space-y-3 list-disc pl-5 marker:text-gray-400">
                {b.liste.map((element, j) => (
                  <li key={j} className={`pl-1 ${TEXTE}`} dangerouslySetInnerHTML={regleHtml(element)} />
                ))}
              </ul>
            ),
          )}
        </ReglageLignes>
        {centre && children ? <div className={COLONNE_CENTREE}>{children}</div> : children}
      </div>
    </section>
  );
}
