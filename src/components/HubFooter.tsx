import { ReglageLignes } from '@/components/article/ReglageLignes';
import { souderPronomsEtAdverbes, typographieFr } from '@/lib/typographie-fr';

/** Texte passé au régleur des lignes, qui choisit lui-même les coupures sur le rendu réel. */
function html(texte: string): { __html: string } {
  return {
    __html: souderPronomsEtAdverbes(typographieFr(texte)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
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
 * (11 et 13 px) sont un tic visuel banni par Raouf.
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
            dernière ligne de un à trois mots, à chaque largeur d'écran. */}
        <ReglageLignes className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-12">
          <div className="lg:col-span-2 space-y-4 text-[14px] sm:text-[15px] leading-relaxed text-gray-600 text-pretty">
            {paragraphs.map((p, idx) => (
              <p key={`${idx}-${p.slice(0, 24)}`} dangerouslySetInnerHTML={html(p)} />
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
                    <dd className="ligne-reglee text-[13px] leading-relaxed text-gray-500" dangerouslySetInnerHTML={html(h.body)} />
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
