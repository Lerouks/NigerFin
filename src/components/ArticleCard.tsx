import Link from 'next/link';
import Image from 'next/image';
import { Clock, ArrowUpRight } from 'lucide-react';
import type { Article } from '@/types';
import { formatDate } from '@/lib/utils';
import { fallbackImageUrl } from '@/data/mock-data';
import { etiquettesDeRubriques } from '@/lib/sections';
import { paragrapheFr } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';

interface ArticleCardProps {
  article: Article;
  featured?: boolean;
  priority?: boolean;
}

function getImageUrl(article: Article): string {
  if (article.mainImage?.url) return article.mainImage.url;
  return fallbackImageUrl;
}

function SectionBadges({ sections, category, variant = 'light' }: { sections?: string[]; category: string; variant?: 'light' | 'dark' }) {
  const items = etiquettesDeRubriques(sections && sections.length > 0 ? sections : [category]);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((s, i) => (
        <span key={s.cle}>
          <span className={`text-[11px] tracking-widest uppercase ${
            variant === 'dark' ? 'text-white/50' : 'text-gray-500'
          }`}>
            {s.label}
          </span>
          {i < items.length - 1 && (
            <span className={`mx-1 text-[11px] ${variant === 'dark' ? 'text-white/20' : 'text-gray-200'}`}>&bull;</span>
          )}
        </span>
      ))}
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
              <SectionBadges sections={article.sections} category={article.category} variant="dark" />
              <h2 className="text-[22px] sm:text-3xl md:text-4xl lg:text-5xl mb-3 mt-3 md:line-clamp-3 group-hover:text-gray-200 transition-colors leading-[1.15]">
                {paragrapheFr(article.title, 18)}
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

  return (
    <Link href={`/articles/${article.slug.current}`} className="group block">
      <article className="bg-white rounded-xl border border-black/6 overflow-hidden hover:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.12)] hover:border-black/10 transition-all duration-300 hover:-translate-y-0.5">
        <div className="relative overflow-hidden">
          <Image
            src={imageUrl}
            alt={article.title}
            width={600}
            height={300}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            quality={85}
            className="w-full h-40 md:h-48 object-cover group-hover:scale-[1.03] transition-transform duration-500"
            priority={priority}
          />
          {article.isPremium && (
            <div className="absolute top-3 left-3 bg-[#8a8e95]/90 backdrop-blur-xs text-white text-[10px] font-semibold tracking-[0.12em] uppercase px-2.5 py-1 rounded-full shadow-xs">
              Premium
            </div>
          )}
        </div>
        <div className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <SectionBadges sections={article.sections} category={article.category} />
            <span className="w-1 h-1 rounded-full bg-gray-200" />
            <span className="text-[11px] text-gray-500 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {`${article.readTime}\u00a0min`}
            </span>
          </div>
          <h3 className="text-[17px] leading-snug mb-2 line-clamp-2 group-hover:text-gray-600 transition-colors">
            {paragrapheFr(article.title, 24)}
          </h3>
          <p className="text-[13px] text-gray-500 mb-4 line-clamp-2 leading-relaxed">
            {/* Le résumé suit toute la liste des mots que le contrôle des fins de
                ligne refuse en bout de ligne (« chaque », vu le 05/12/2026 sur la
                page Niger), que la soudure générale du site ne couvre pas. */}
            {souder(article.excerpt ?? '', 24)}
          </p>
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>{article.author.name}</span>
            <ArrowUpRight className="w-4 h-4 text-gray-300 group-hover:text-gold group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200" />
          </div>
        </div>
      </article>
    </Link>
  );
}
