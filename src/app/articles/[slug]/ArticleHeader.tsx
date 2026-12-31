import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '@/types';
import { fallbackImageUrl } from '@/data/mock-data';
import { formatDate } from '@/lib/utils';
import { paragrapheFr, typographieFr } from '@/lib/typographie-fr';
import { etiquettesDeRubriques } from '@/lib/sections';
import { getContentTypeFromArticle } from '@/lib/access-control';
import { SITE_URL } from '@/lib/config';
import { BoutonPartager } from '@/components/article/BoutonPartager';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { titreRegle } from '@/components/article/titre-regle';
import { regle } from '@/components/page/texte-regle';
import { texteMeta } from '@/lib/metadonnees';

interface ArticleHeaderProps {
  article: Article;
}

function getArticleImageUrl(article: Article): string {
  if (article.mainImage?.url) return article.mainImage.url;
  return fallbackImageUrl;
}

/** Le point qui sépare deux éléments d'une ligne, large de 12 px. */
function Point() {
  return (
    <span aria-hidden="true" className="w-3 shrink-0 text-center">
      ·
    </span>
  );
}

/**
 * Server-rendered header for an article page.
 * Renders sections, premium badge, title, subtitle, metadata, and the LCP hero image.
 * Rendered identically for paywalled and allowed articles so the cover image
 * (LCP) reaches the DOM during SSR, without waiting for auth hydration.
 */
export function ArticleHeader({ article }: ArticleHeaderProps) {
  const imageUrl = getArticleImageUrl(article);
  const contentType = getContentTypeFromArticle(article);
  const isPremium = contentType !== 'free';

  return (
    <>
      {/* Les rubriques en lettres normales, séparées par un point, comme sur les cartes de
          l'accueil. Chaque point est collé à la rubrique qu'il annonce et déborde à gauche,
          dans un cadre qui le cache : jamais de point en début ni en fin de ligne. Les
          4 px rendus à gauche laissent voir le contour du premier lien au clavier. */}
      <div className="-ml-1 mb-3 overflow-x-clip pl-1 sm:mb-4">
        <div className="-ml-3 flex flex-wrap items-center text-[13px] leading-5 text-gray-500">
          {etiquettesDeRubriques(article.sections?.length ? article.sections : [article.category]).map((s) => (
            <span key={s.cle} className="flex whitespace-nowrap">
              <Point />
              <Link href={s.path} className="-my-3 py-3 transition-colors hover:text-black">
                {s.label}
              </Link>
            </span>
          ))}
          {isPremium && (
            <span className="ml-3 rounded-full bg-[#8a8e95]/10 px-2.5 text-[12px] font-semibold text-[#5f636b] ring-1 ring-inset ring-[#8a8e95]/20">
              NFI+
            </span>
          )}
        </div>
      </div>
      {/* Titre et chapô passés au régleur des lignes, comme les titres de l'accueil : jamais un
          mot-outil en bout de ligne, jamais un ou deux mots seuls sur la dernière. La taille du
          titre suit la largeur de sa colonne (6,9 %) jusqu'à 24, 36 ou 48 px : en tailles fixes,
          « en Afrique » restait seul sur iPhone 17, pour 3 px, et sur iPad (31/12/2026). */}
      <ReglageLignes className="@container">
        <h1
          className="mb-3 text-[length:clamp(19px,6.9cqi,24px)] font-bold leading-tight sm:mb-4 sm:text-[length:min(6.9cqi,36px)] md:text-[length:min(6.9cqi,48px)]"
          dangerouslySetInnerHTML={titreRegle(article.title, 16)}
        />
        {article.subtitle && (
          <p
            className="mb-4 text-base text-gray-600 sm:mb-6 sm:text-lg md:text-xl"
            dangerouslySetInnerHTML={regle(paragrapheFr(article.subtitle, 24))}
          />
        )}
      </ReglageLignes>

      {/* Auteur, date et durée sur une ligne, puis le partage (version A choisie par le
          propriétaire le 31/12/2026) : avec les icônes, « 3 min de lecture » tombait seul sur
          une deuxième ligne sur iPhone. Si la place manque, la date et la durée passent
          ensemble à la ligne. */}
      <div className="mb-6 flex items-center gap-2 border-b border-black/6 pb-5">
        <div className="min-w-0 flex-1 overflow-x-clip text-[13px] leading-5 text-gray-500">
          <p className="-ml-3 flex flex-wrap">
            <span className="ml-3 text-[#111]">{article.author.name}</span>
            <span className="flex whitespace-nowrap">
              <Point />
              <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
              {article.readTime ? (
                <>
                  <Point />
                  {article.readTime}&nbsp;min<span className="sr-only"> de lecture</span>
                </>
              ) : null}
            </span>
          </p>
        </div>
        <BoutonPartager titre={texteMeta(article.title)} url={`${SITE_URL}/articles/${article.slug.current}`} />
      </div>

      {imageUrl && (
        <figure className="-mx-[17px] sm:-mx-8 md:-mx-12 mb-8">
          <div className="relative aspect-video w-full overflow-hidden">
            <Image
              src={imageUrl}
              alt={article.mainImage?.alt || article.title}
              width={1600}
              height={900}
              sizes="(max-width: 768px) 100vw, 900px"
              quality={90}
              className="absolute inset-0 w-full h-full object-cover"
              priority
              fetchPriority="high"
            />
          </div>
          {(article.mainImage?.caption || article.mainImage?.source) && (
            // La légende à gauche, « Source : … » à droite : l'affichage gardé par
            // le propriétaire le 04/12/2026 pour toutes les photos. Quand les deux ne
            // tiennent pas sur une ligne, le crédit passe dessous, à droite ; un
            // crédit long passe à la ligne au lieu d'être coupé par le bord.
            <figcaption className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 mt-2 px-[17px] sm:px-8 md:px-12">
              {article.mainImage?.caption && (
                <span className="min-w-0 flex-auto text-[12px] text-gray-500 [text-wrap:balance]">{typographieFr(article.mainImage.caption)}</span>
              )}
              {article.mainImage?.source && (
                <span className="ml-auto text-right text-[11px] text-gray-500 [text-wrap:balance]">
                  Source&nbsp;: {typographieFr(article.mainImage.source)}
                </span>
              )}
            </figcaption>
          )}
        </figure>
      )}
    </>
  );
}
