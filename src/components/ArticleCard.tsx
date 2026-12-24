import Link from 'next/link';
import Image from 'next/image';
import { Clock, ArrowUpRight } from 'lucide-react';
import type { Article } from '@/types';
import { formatDate } from '@/lib/utils';
import { fallbackImageUrl } from '@/data/mock-data';
import { etiquettesDeRubriques } from '@/lib/sections';
import { paragrapheFr } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';
import { resumeDeCarte } from '@/components/article/resume-de-carte';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regle } from '@/components/page/texte-regle';

interface ArticleCardProps {
  article: Article;
  featured?: boolean;
  priority?: boolean;
}

function getImageUrl(article: Article): string {
  if (article.mainImage?.url) return article.mainImage.url;
  return fallbackImageUrl;
}

/**
 * « Trois fois plus difficile » ne se coupe pas : le nombre reste avec « fois »,
 * et « plus » ou « moins » avec l'adjectif (« Niamey : trois / fois plus
 * difficile » sur iPad mini, « trois fois plus / difficile » sur Android 360,
 * 23/12/2026).
 */
const NOMBRE_ET_FOIS = /\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|cent|mille)[ \u00a0]fois(?:[ \u00a0](?:plus|moins)[ \u00a0]\S+)?/giu;
const nombreEtFois = (texte: string) => texte.replace(NOMBRE_ET_FOIS, (groupe) => groupe.replace(/ /g, '\u00a0'));

/**
 * Noms de pays en plusieurs mots, jamais coupés (« RDC - Émirats arabes /
 * unis » sur iPhone SE, 23/12/2026). Les mots se suivent par une espace, ou
 * par une insécable déjà posée par regle() (« Afrique du\u00a0Sud »). Le
 * caractère qui précède le nom est capturé, sans lookbehind : la carte est
 * aussi rendue dans le navigateur, et Safari ne lit ce motif que depuis la
 * version 16.4 ; avant, il refusait tout le fichier de script.
 */
const NOMS_DE_PAYS = ['Émirats arabes unis', 'Burkina Faso', 'Côte d’Ivoire', 'Afrique du Sud', 'Arabie saoudite'];
const PAYS = new RegExp(`(^|[^\\p{L}])(${NOMS_DE_PAYS.map((nom) => nom.replace(/ /g, '[ \\u00a0]')).join('|')})(?!\\p{L})`, 'gu');
const paysEntiers = (texte: string) =>
  texte.replace(PAYS, (_, avant: string, nom: string) => `${avant}${nom.replace(/ /g, '\u00a0')}`);

/**
 * Titre d'une carte, passé au régleur des lignes comme les titres de l'accueil.
 * Entier depuis le 23/12/2026 (coupé à deux lignes, il finissait au milieu d'un
 * mot), il gardait sinon une dernière ligne de deux mots sur iPhone SE (« les
 * investissements / en Afrique ») : le régleur choisit les coupures sur le
 * rendu réel, à chaque largeur. Sous 330 px, la taille suit la largeur de
 * l'écran (16,5 px à 320 px), pour que « les investissements en Afrique » et
 * « l’ultimatum américain sur l’Iran » tiennent sur une ligne, comme à 360 px.
 *
 * La fin du titre est soudée comme avant le 23/12/2026 (paragrapheFr, 24 signes
 * au plus, 214 px au pire dans la colonne de 246 px de l'iPhone SE) : le
 * régleur acceptait une dernière ligne de trois mots bien remplie (« … qu’à
 * Abidjan, / pour quelles raisons ? », page Niger à 320 et 360 px).
 */
function titreDeCarte(titre: string): { __html: string } {
  return { __html: paysEntiers(nombreEtFois(regle(paragrapheFr(titre, 24)).__html)) };
}

/** Le point qui sépare deux éléments de la ligne des rubriques. */
function Point({ variant }: { variant: 'light' | 'dark' }) {
  return (
    <span aria-hidden="true" className="flex w-5 shrink-0 justify-center">
      <span className={`h-1 w-1 rounded-full ${variant === 'dark' ? 'bg-white/25' : 'bg-gray-200'}`} />
    </span>
  );
}

/**
 * Rubriques de l'article, puis sa durée de lecture, sur une ligne qui passe à
 * la suivante quand l'écran est étroit. Chaque point est posé devant
 * l'élément qu'il annonce et reste collé à lui. La rangée déborde à gauche de
 * la largeur d'un point, dans un cadre qui cache ce débord : le point de
 * l'élément qui ouvre une ligne sort du cadre. Plus jamais de point seul en
 * bout de ligne, ni de durée flottant entre deux lignes (« BOURSE • ÉCONOMIE • »
 * puis « FINANCE » sur iPhone SE, 23/12/2026).
 */
function LigneDesRubriques({
  sections,
  category,
  minutes,
  variant = 'light',
}: {
  sections?: string[];
  category: string;
  minutes?: number;
  variant?: 'light' | 'dark';
}) {
  const items = etiquettesDeRubriques(sections && sections.length > 0 ? sections : [category]);
  return (
    <div className="overflow-hidden">
      <div className="-ml-5 flex flex-wrap items-center gap-y-1">
        {items.map((s) => (
          <span key={s.cle} className="flex items-center whitespace-nowrap">
            <Point variant={variant} />
            <span className={`text-[11px] tracking-widest uppercase ${variant === 'dark' ? 'text-white/50' : 'text-gray-500'}`}>
              {s.label}
            </span>
          </span>
        ))}
        {minutes !== undefined ? (
          <span className="flex items-center whitespace-nowrap">
            <Point variant={variant} />
            <span className="flex items-center gap-1 text-[11px] text-gray-500">
              <Clock className="w-3 h-3" />
              {`${minutes}\u00a0min`}
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function ArticleCard({ article, featured = false, priority = false }: ArticleCardProps) {
  const imageUrl = getImageUrl(article);

  if (featured) {
    return (
      <Link href={`/articles/${article.slug.current}`} className="group block">
        {/*
          La carte grandit avec son titre au lieu de le couper : sur téléphone, un
          titre long tronqué à trois lignes s'arrêtait au milieu d'un mot
          (« l'Ira… », 25/11/2026). L'image couvre toute la carte, quelle que
          soit sa hauteur.
        */}
        <article className="relative flex min-h-[300px] md:min-h-[500px] items-end overflow-hidden bg-[#111]">
          <Image
            src={imageUrl}
            alt={article.title}
            fill
            sizes="100vw"
            quality={90}
            className="object-cover opacity-70 group-hover:opacity-60 group-hover:scale-[1.02] transition-all duration-700"
            priority
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/40 to-transparent" />
          <div className="relative w-full p-5 sm:p-8 md:p-12 text-white">
            <div className="max-w-7xl mx-auto">
              <LigneDesRubriques sections={article.sections} category={article.category} variant="dark" />
              <h2 className="text-[22px] sm:text-3xl md:text-4xl lg:text-5xl mb-3 mt-3 md:line-clamp-3 group-hover:text-gray-200 transition-colors leading-[1.15]">
                {nombreEtFois(paragrapheFr(article.title, 18))}
              </h2>
              {article.subtitle && (
                <p className="text-base md:text-lg text-white/60 mb-5 line-clamp-3 max-w-2xl">
                  {paragrapheFr(article.subtitle)}
                </p>
              )}
              {/* Chaque point reste collé à l'information qu'il annonce : sur un écran étroit, la ligne passe à la suivante avec lui. */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-white/45">
                <span className="whitespace-nowrap text-white/70">{article.author.name}</span>
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <span className="w-1 h-1 rounded-full bg-white/30" />
                  {formatDate(article.publishedAt)}
                </span>
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <span className="w-1 h-1 rounded-full bg-white/30" />
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {`${article.readTime}\u00a0min`}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </article>
      </Link>
    );
  }

  const resume = resumeDeCarte(article.excerpt);
  return (
    <Link href={`/articles/${article.slug.current}`} className="group block h-full">
      {/*
        Titre et résumé entiers, plus coupés par le navigateur au bout de deux
        lignes (23/12/2026) : la coupe tombait au milieu d'un mot (« guerr… »,
        « Tillabé… ») et à un endroit différent sur chaque écran. La carte
        grandit avec son texte ; dans une grille, les cartes d'une rangée
        gardent la même hauteur, l'auteur en bas.
      */}
      <article className="flex h-full flex-col bg-white rounded-xl border border-black/6 overflow-hidden hover:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.12)] hover:border-black/10 transition-all duration-300 hover:-translate-y-0.5">
        {/* Un cadre au format 16:9, celui des photos des articles, plutôt qu'une
            hauteur fixe : la même photo, cadrée de la même façon sur tous les
            écrans (le haut de la tour d'« Insécurité et économie » était coupé
            sur iPhone 17 et sur ordinateur, 23/12/2026). */}
        <div className="relative aspect-video overflow-hidden">
          <Image
            src={imageUrl}
            alt={article.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            quality={85}
            className="object-cover group-hover:scale-[1.03] transition-transform duration-500"
            priority={priority}
          />
          {article.isPremium && (
            <div className="absolute top-3 left-3 bg-[#8a8e95]/90 backdrop-blur-xs text-[#111] text-[11px] font-semibold tracking-[0.12em] uppercase px-2.5 py-1 rounded-full shadow-xs">
              NFI+
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col p-5">
          <div className="mb-3">
            <LigneDesRubriques sections={article.sections} category={article.category} minutes={article.readTime} />
          </div>
          <ReglageLignes>
            <h3
              className="text-[length:clamp(16px,5.15vw,17px)] leading-snug mb-2 group-hover:text-gray-600 transition-colors"
              dangerouslySetInnerHTML={titreDeCarte(article.title)}
            />
          </ReglageLignes>
          {/* Le résumé suit toute la liste des mots que le contrôle des fins de
              ligne refuse en bout de ligne (« chaque », vu le 05/12/2026 sur la
              page Niger), que la soudure générale du site ne couvre pas. Entier
              depuis le 23/12/2026, il passe aussi par le régleur des lignes :
              sans lui, la phrase finissait sur deux ou trois mots (« d’ajustement
              inédite. », « ne comptabilise officiellement. » sur Android 360). */}
          {resume ? (
            <ReglageLignes>
              <p className="text-[13px] text-gray-500 mb-4 leading-relaxed" dangerouslySetInnerHTML={regle(souder(resume, 24))} />
            </ReglageLignes>
          ) : null}
          <div className="mt-auto flex items-center justify-between text-xs text-gray-500">
            <span>{article.author.name}</span>
            <ArrowUpRight className="w-4 h-4 text-gray-300 group-hover:text-gold group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200" />
          </div>
        </div>
      </article>
    </Link>
  );
}
