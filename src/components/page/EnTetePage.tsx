import type { CSSProperties, ReactNode } from 'react';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { typographieFr } from '@/lib/typographie-fr';
import { phrasesCentrees, phrasesReglees, regle, texteCentre } from './texte-regle';

/**
 * En-tête des pages hors rubriques : 404 et erreur, Contact, Publicité, Plan
 * du site (maquettes A choisies par le propriétaire le 02/12/2026). Aligné à gauche comme
 * l'en-tête des rubriques, ou tout au centre avec `centre` (Contact, Publicité et
 * Plan du site depuis le 03/12/2026), sans filigrane ni petites capitales ; la
 * phrase passe au régleur des lignes, avec les règles du texte centré quand
 * l'en-tête est au centre (07/12/2026). À propos a son propre bandeau
 * (src/app/about/BandeauAPropos.tsx).
 *
 * Titre long : le donner en morceaux, qui ne se coupent jamais (le titre ne
 * passe à la ligne qu'entre deux morceaux), avec `largeurEm`, la largeur du
 * plus long morceau en em, mesurée dans la police du titre (gras, interlettrage
 * compris) et arrondie au-dessus. Sous 640 px, la taille descend juste assez
 * pour que ce morceau tienne sur la ligne : jamais deux ou trois mots seuls en
 * dernière ligne, jamais de titre qui déborde.
 */
export function EnTetePage({ code, titre, largeurEm, phrase, centre = false, children }: {
  code?: string;
  titre: string | readonly string[];
  largeurEm?: number;
  phrase?: string | readonly string[];
  /** Tout au centre (Contact, Publicité, Plan du site, choix du propriétaire du 03/12/2026). */
  centre?: boolean;
  children?: ReactNode;
}) {
  const morceaux = typeof titre === 'string' ? [titre] : titre;
  const borne = largeurEm ? ({ '--titre-max': `calc((100vw - 2rem) / ${largeurEm})` } as CSSProperties) : undefined;
  return (
    <section
      className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 md:pt-20 pb-10 md:pb-14${centre ? ' text-center' : ''}`}
      data-reglage-centre={centre ? '' : undefined}
    >
      {code ? <p className="mb-2 text-[13px] leading-snug text-gray-500">{code}</p> : null}
      <h1
        style={borne}
        className={`${borne ? 'text-[length:min(1.875rem,var(--titre-max))]' : 'text-3xl'} sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight text-[#111]`}
      >
        {borne
          ? morceaux.map((m, i) => (
              <span key={m}>
                {i > 0 ? ' ' : null}
                <span className="whitespace-nowrap">{typographieFr(m)}</span>
              </span>
            ))
          : typographieFr(morceaux.join(' '))}
      </h1>
      {phrase ? (
        <ReglageLignes>
          <p
            className={`mt-3 max-w-2xl text-[15px] md:text-[16px] leading-relaxed text-gray-600${centre ? ' mx-auto' : ''}`}
            dangerouslySetInnerHTML={
              typeof phrase === 'string'
                ? (centre ? texteCentre : regle)(phrase)
                : centre
                  ? phrasesCentrees(phrase)
                  : phrasesReglees([...phrase])
            }
          />
        </ReglageLignes>
      ) : null}
      {children}
    </section>
  );
}
