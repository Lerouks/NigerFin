import Link from 'next/link';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { typographieFr } from '@/lib/typographie-fr';
import { texteCentre } from '@/components/page/texte-regle';
import { COLONNE_CENTREE as COLONNE } from '@/components/page/BlocTexte';

interface Section { id: string; heading: string; text: string; display_order: number }

const H2 = 'text-[22px] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]';
const P = 'mt-4 text-[16px] md:text-[17px] leading-[1.75] text-gray-700';

/**
 * Corps de la page À propos, tout centré (le propriétaire, 03/12/2026 : « pq tu serre ca
 * sur la marge a gauche », puis « B mais pq tu peux pas faire en sorte que ca
 * soit mieux lisible ») : lignes d'environ 60 signes, texte un peu plus grand et
 * plus aéré, des listes à filets, ni carte ni bloc noir. Textes de la base
 * (sections de la page « about »), ou de secours. Fins de ligne du texte centré
 * (data-reglage-centre, 07/12/2026), valeurs comprises.
 */
export function AProposCorps({ sections }: { sections: Section[] }) {
  const s = (o: number) => sections.find((x) => x.display_order === o);
  const mission = s(1);
  const valeurs = [s(2), s(3), s(4)].filter(Boolean) as Section[];
  const couverture = s(7);
  const secteurs = couverture?.text
    ? couverture.text.split(/,\s*|;\s*/).map((t) => t.replace(/^(Nous couvrons.*:\s*)/i, '').trim()).filter(Boolean)
    : ['Économie du Niger', 'Énergie et ressources naturelles', 'Banques et finance', 'Bourse et marchés', 'Entreprises', 'Éducation financière'];
  return (
    <div className="border-t border-black/8" data-reglage-centre="">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-12 md:space-y-16">
        {mission ? (
          <section className={COLONNE}>
            <h2 className={H2}>Éclairer les décisions</h2>
            <ReglageLignes>
              {mission.text.split('\n').filter(Boolean).map((p, i) => (
                <p key={i} className={P} dangerouslySetInnerHTML={texteCentre(p)} />
              ))}
            </ReglageLignes>
          </section>
        ) : null}
        {valeurs.length > 0 ? (
          <section className={COLONNE}>
            <h2 className={H2}>Nos valeurs</h2>
            <ul className="mt-4 border-t border-black/10">
              {valeurs.map((v) => (
                <li key={v.id} className="border-b border-black/10 py-4">
                  <h3 className="text-[17px] font-semibold text-[#111]">{typographieFr(v.heading)}</h3>
                  <ReglageLignes>
                    <p className="mt-1 text-[15px] leading-relaxed text-gray-600" dangerouslySetInnerHTML={texteCentre(v.text)} />
                  </ReglageLignes>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className={COLONNE}>
          <h2 className={H2}>{typographieFr(couverture?.heading ?? 'Notre couverture')}</h2>
          <ReglageLignes>
            <p className={P} dangerouslySetInnerHTML={texteCentre('Les sujets que nous suivons :')} />
          </ReglageLignes>
          <ul className="mt-5 grid grid-cols-1 md:grid-cols-2 md:gap-x-6 border-t border-black/10">
            {secteurs.map((t) => (
              <li key={t} className="border-b border-black/10 py-3 text-[16px] text-[#111]">{typographieFr(t)}</li>
            ))}
          </ul>
        </section>
        {/* Vers la liste de tous les articles, pas vers l'accueil (23/12/2026). */}
        <p className={COLONNE}>
          <Link href="/articles" className="inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-[#111] hover:text-[#111]/70 transition-colors">
            Découvrir nos articles <span aria-hidden="true">→</span>
          </Link>
        </p>
      </div>
    </div>
  );
}
