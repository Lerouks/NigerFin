import { ReglageLignes } from '@/components/article/ReglageLignes';
import { premierDuMois, typographieFr } from '@/lib/typographie-fr';
import { regleTexte, regleTexteCentre } from './texte-regle';

interface SectionTexte {
  heading: string;
  text: string;
  updated_at?: string;
}

const H2 = 'text-[22px] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]';
const P = 'mt-3 text-[15px] md:text-[16px] leading-relaxed text-gray-700';

/**
 * Textes d'une page de la société (Publicité) dans la colonne de lecture de la
 * maquette A choisie par Raouf le 02/12/2026 : alignés à gauche, au régleur des
 * lignes, sans carte. Les textes de la base gardent leurs paragraphes. Au
 * centre (`centre`), avec les règles du texte centré (07/12/2026).
 */
export function TextesPage({ intro, sections, centre = false }: { intro?: readonly string[]; sections: readonly SectionTexte[]; centre?: boolean }) {
  const dates = sections.map((s) => (s.updated_at ? new Date(s.updated_at).getTime() : Number.NaN)).filter((t) => !Number.isNaN(t));
  const miseAJour = dates.length > 0 ? new Date(Math.max(...dates)) : null;
  const reglerTexte = centre ? regleTexteCentre : regleTexte;
  return (
    <div className="border-t border-black/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className={`${centre ? 'max-w-[34rem] mx-auto text-center' : 'max-w-2xl'} space-y-10 md:space-y-12`} data-reglage-centre={centre ? '' : undefined}>
          {intro && intro.length > 0 ? (
            <ReglageLignes>
              {intro.map((p) => (
                <p key={p} className="mt-3 first:mt-0 text-[16px] md:text-[17px] leading-relaxed text-[#111]" dangerouslySetInnerHTML={reglerTexte(p)} />
              ))}
            </ReglageLignes>
          ) : null}
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className={H2}>{typographieFr(s.heading)}</h2>
              <ReglageLignes>
                {s.text.split(/\n+/).filter(Boolean).map((p) => (
                  <p key={p} className={centre ? 'mt-4 text-[16px] md:text-[17px] leading-[1.75] text-gray-700' : P} dangerouslySetInnerHTML={reglerTexte(p)} />
                ))}
              </ReglageLignes>
            </section>
          ))}
          {miseAJour ? (
            <p className="text-[13px] text-gray-500">
              {typographieFr(`Dernière mise à jour : ${premierDuMois(miseAJour.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}`)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
