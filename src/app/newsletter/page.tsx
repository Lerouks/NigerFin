import type { Metadata } from 'next';
import { NewsletterForm } from '@/components/NewsletterForm';
import { EnTetePage } from '@/components/page/EnTetePage';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { phrasesCentrees, regleCentre } from '@/components/page/texte-regle';
import { typographieFr } from '@/lib/typographie-fr';
import { PHRASE_NEWSLETTER, TITRE_NEWSLETTER } from '@/lib/newsletter/phrases';
import { IMAGE_DE_PARTAGE } from '@/lib/config';

export const revalidate = 3600;

// Règle éditoriale du 22/11/2026 : aucune promesse au nom de NFI (jour et
// heure d'envoi, longueur, nombre de mots, lieu d'hébergement, conformité).
// La newsletter n'est pas encore lancée : la page reste générale. L'aperçu du
// lien (moteurs de recherche, partage) dit la même chose que le site et nos profils.
const PRESENTATION = `${TITRE_NEWSLETTER.join(' ')}. ${PHRASE_NEWSLETTER}`;

export const metadata: Metadata = {
  title: 'Newsletter',
  description: PRESENTATION,
  alternates: { canonical: '/newsletter' },
  openGraph: {
    title: 'Newsletter NFI REPORT',
    description: PRESENTATION,
    type: 'website',
    images: [IMAGE_DE_PARTAGE],
  },
};

// Page sobre en une colonne centrée, sans surtitre, carte ni icône (choix de
// Raouf du 03/12/2026), et tout au centre comme Contact, Publicité et Plan du
// site, en texte lisible : 16 à 17 px, interligne 1,75 (Raouf, 07/12/2026). La partie « Vos données, votre contrôle » est retirée
// à sa demande : la désinscription à tout moment figure déjà sous « Gratuite ».
const POINTS = [
  { titre: 'Des analyses', texte: 'Les sujets qui comptent pour l’économie du Niger, expliqués en termes simples.' },
  {
    titre: 'Le Niger en premier',
    texte: 'Économie, finances publiques, bourse et entreprises : le Niger d’abord, puis la sous-région.',
  },
  { titre: 'Gratuite', texte: 'Elle est gratuite, et vous pouvez vous désinscrire à tout moment.' },
];

// Deux phrases, chacune à partir d'une nouvelle ligne (texte centré).
const POURQUOI = [
  'L’information économique et financière sur le Niger est rare et dispersée.',
  'La newsletter de NFI Report rassemble l’essentiel pour comprendre l’économie du pays et de la sous-région.',
] as const;
const A_QUI =
  'À tous ceux qui veulent suivre l’économie du Niger : professionnels, entrepreneurs, investisseurs, étudiants et membres de la diaspora.';

// Largeur de « votre meilleur capital. » en em, dans la police du titre
// (gras, interlettrage compris), mesurée dans le navigateur.
const LARGEUR_EM = 10.1;

const COLONNE = 'max-w-2xl mx-auto';
const H2 = 'text-[22px] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]';
const P = 'mt-4 text-[16px] md:text-[17px] leading-[1.75] text-gray-700';
const COLONNE_TEXTE = 'max-w-[34rem] mx-auto text-center';

export default function NewsletterPage() {
  return (
    // data-reglage-centre : le texte centré de la page est réglé plus strictement (07/12/2026).
    <div className="min-h-screen bg-background" data-reglage-centre="">
      <EnTetePage
        centre
        titre={['La connaissance,', 'votre meilleur capital.']}
        largeurEm={LARGEUR_EM}
        phrase={PHRASE_NEWSLETTER}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 md:pb-16">
        <div className={COLONNE}>
          <NewsletterForm phrase={false} />
        </div>
      </section>

      <div className="border-t border-black/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <div className={`${COLONNE_TEXTE} space-y-12 md:space-y-16`}>
            <section>
              <h2 className={H2}>Ce que vous recevez</h2>
              <ul className="mt-4 border-t border-black/10">
                {POINTS.map((p) => (
                  <li key={p.titre} className="border-b border-black/10 py-4">
                    <h3 className="text-[17px] font-semibold text-[#111]">{typographieFr(p.titre)}</h3>
                    <ReglageLignes>
                      <p className="mt-1 text-[16px] md:text-[17px] leading-[1.75] text-gray-600" dangerouslySetInnerHTML={regleCentre(p.texte)} />
                    </ReglageLignes>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className={H2}>{typographieFr('Pourquoi une newsletter dédiée au Niger et à l’Afrique de l’Ouest ?')}</h2>
              <ReglageLignes>
                <p className={P} dangerouslySetInnerHTML={phrasesCentrees(POURQUOI)} />
              </ReglageLignes>
            </section>

            <section>
              <h2 className={H2}>{typographieFr('À qui s’adresse cette newsletter ?')}</h2>
              <ReglageLignes>
                <p className={P} dangerouslySetInnerHTML={regleCentre(A_QUI)} />
              </ReglageLignes>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
