import { ReglageLignes } from '@/components/article/ReglageLignes';
import { decouperPhrases, regle } from '@/components/page/texte-regle';
import { typographieFr } from '@/lib/typographie-fr';

/**
 * Mots qui ne finissent jamais une ligne de ces textes, en plus de ceux que
 * soude déjà regle() : « chaque », « dès », les auxiliaires « est » et
 * « sont », « grand » devant son nom, « plus » devant son adjectif et les
 * nombres écrits en lettres (« disent chaque / jour », « comptent dès /
 * qu’elles », « du Niger sont / donnés », « les grands / marchés », « les
 * plus / courants », « les trois / autres », vus le 23/12/2026). Chacun reste
 * avec le mot qui le suit.
 */
const AVEC_LE_MOT_SUIVANT =
  /(^|[\s\u00a0])(chaque|dès|est|sont|grands?|grandes?|plus|deux|trois|quatre|cinq|six|sept|huit|neuf|dix) (?=\S)/giu;

/**
 * Noms composés et noms suivis de leur adjectif, qui ne se coupent pas : « en
 * francs / CFA » sur Android 360 ; « le mobile / money », « un salaire /
 * net », « en accès / libre » et « aux membres / NFI+ » sur iPhone SE ; « des
 * pays / voisins » et « une parité / fixe » sur iPhone 17 ; « son cours /
 * mondial » sur ordinateur (23/12/2026). S'y ajoutent les autres groupes de ce
 * genre que citent ces textes.
 */
const NOMS_COMPOSES =
  /(^|[\s\u00a0])(francs? CFA|mobile money|salaire net|accès libre|membres NFI\+|pays voisins|Banque mondiale|Institut national|parité fixe|cours mondial|valeur refuge)(?=$|[\s\u00a0.,;:!?])/giu;

function souderAuMotSuivant(texte: string): string {
  let avant = '';
  let apres = texte.replace(NOMS_COMPOSES, (_, debut: string, nom: string) => `${debut}${nom.replace(' ', '\u00a0')}`);
  while (apres !== avant) {
    avant = apres;
    apres = avant.replace(AVEC_LE_MOT_SUIVANT, '$1$2\u00a0');
  }
  return apres;
}

/**
 * Un texte passé au régleur des lignes, qui choisit lui-même les coupures sur
 * le rendu réel, une phrase par bloc : chaque phrase commence en début de
 * ligne, jamais dans les derniers mots de la ligne d’avant (« la BRVM. Chaque
 * leçon se lit / en quelques minutes » sur iPhone SE, « une parité fixe. Face
 * au dollar, au yuan / ou au naira » sur tous les écrans, 23/12/2026), et le
 * régleur équilibre chaque phrase à part. `classe` s’ajoute à celle de chaque
 * phrase (« ligne-reglee » pour les repères, réglés comme une liste).
 */
function phrases(texte: string, classe = ''): { __html: string } {
  return {
    __html: decouperPhrases(texte)
      .map((phrase) => `<span class="phrase block${classe ? ` ${classe}` : ''}">${regle(souderAuMotSuivant(phrase)).__html}</span>`)
      .join(''),
  };
}

interface HubFooterProps {
  paragraphs: string[];
  highlights?: { title: string; body: string }[];
  heading?: string;
}

/**
 * Footer SEO discret pour les pages hub. Affiché APRÈS le contenu interactif
 * (cours, articles, widgets) afin que les éléments visuels priment.
 * Server component, rendu en SSR pour que les crawlers indexent le contenu riche.
 * Texte aligné à gauche et soudé (paragrapheFr), comme les articles et les
 * fiches : justifiés, ces paragraphes se creusaient de blancs (jusqu'à 39 px sur
 * ordinateur, bien plus sur téléphone) et la césure coupait les groupes soudés
 * (« Nous y sui-vons »), vu le 24/11/2026.
 * Titres en casse normale depuis le 01/12/2026 : les petites capitales espacées
 * (11 et 13 px) sont un tic visuel banni par le propriétaire.
 */
export function HubFooter({
  paragraphs,
  highlights,
  heading = 'Comprendre cette rubrique',
}: HubFooterProps) {
  return (
    <section className="bg-white border-t border-black/6">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16">
        <div className="mb-8 pb-3 border-b border-black/10">
          <h2 className="text-xl sm:text-2xl font-bold text-[#111]">
            {heading}
          </h2>
        </div>

        {/* Fins de ligne choisies sur le rendu réel par le régleur des articles
            (01/12/2026) : ni mot-outil ni début de phrase en bout de ligne, ni
            dernière ligne de un à trois mots, à chaque largeur d'écran ; une
            phrase par bloc depuis le 23/12/2026. */}
        <ReglageLignes className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-12">
          <div className="lg:col-span-2 space-y-4 text-[14px] sm:text-[15px] leading-relaxed text-gray-600 text-pretty">
            {paragraphs.map((p, idx) => (
              <p key={`${idx}-${p.slice(0, 24)}`} dangerouslySetInnerHTML={phrases(p)} />
            ))}
          </div>

          {highlights && highlights.length > 0 && (
            <aside className="lg:col-span-1">
              <dl className="space-y-6">
                {highlights.map((h, idx) => (
                  <div key={`${idx}-${h.title}`}>
                    <dt className="text-[15px] font-semibold text-[#111] mb-1">
                      {typographieFr(h.title)}
                    </dt>
                    <dd className="text-[13px] leading-relaxed text-gray-500" dangerouslySetInnerHTML={phrases(h.body, 'ligne-reglee')} />
                  </div>
                ))}
              </dl>
            </aside>
          )}
        </ReglageLignes>
      </div>
    </section>
  );
}
