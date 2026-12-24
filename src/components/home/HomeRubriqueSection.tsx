import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '@/types';
import { formatDate } from '@/lib/utils';
import { fallbackImageUrl } from '@/data/mock-data';
import { paragrapheFr } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';
import { resumeDeCarte } from '@/components/article/resume-de-carte';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regle } from '@/components/page/texte-regle';
import { EnteteSection } from './EnteteSection';

interface HomeRubriqueSectionProps {
  sectionKey: string;
  sectionLabel: string;
  sectionPath: string;
  articles: Article[];
  intro?: string;
}

/** Au plus trois cartes par rubrique sur l'accueil. */
export const CARTES_PAR_RUBRIQUE = 3;

/**
 * Soudure de la fin du titre, en caractères : assez pour ne jamais finir sur deux
 * mots, jamais plus que la colonne la plus étroite ne peut tenir (une carte sur
 * trois colonnes à 768 px n'a que 186 px de texte).
 */
const SOUDURE_TITRE = { couchee: 26, deux: 24, trois: 18 } as const;

function Carte({ article, rubrique, couchee = false, soudure }: { article: Article; rubrique: string; couchee?: boolean; soudure: number }) {
  const meta = [article.isPremium ? 'NFI+' : null, rubrique, article.readTime ? `${article.readTime} min` : null]
    .filter(Boolean)
    .join(' · ');
  const resume = resumeDeCarte(article.excerpt);
  return (
    <Link
      href={`/articles/${article.slug.current}`}
      className={
        'group flex w-full flex-col overflow-hidden rounded-xl border border-black/6 bg-white' +
        (couchee ? ' md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]' : '')
      }
    >
      <div className={'relative aspect-video w-full overflow-hidden bg-secondary' + (couchee ? ' md:aspect-[16/10]' : '')}>
        <Image
          src={article.mainImage?.url || fallbackImageUrl}
          alt={article.mainImage?.alt || article.title}
          fill
          sizes={couchee ? '(min-width: 1024px) 700px, (min-width: 768px) 50vw, 100vw' : '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw'}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
      </div>
      <article className={'flex flex-1 flex-col px-5 pb-5 pt-[18px]' + (couchee ? ' md:justify-center md:px-7 md:py-6' : '')}>
        <p className="mb-1.5 text-[13px] leading-snug text-gray-500">{meta}</p>
        <h3
          className={
            'font-semibold leading-[1.3] text-[#1a1a1a] transition-colors group-hover:text-gray-600 ' +
            (couchee ? 'text-[17px] md:text-[20px] lg:text-[22px]' : 'text-[17px]')
          }
        >
          {paragrapheFr(article.title, soudure)}
        </h3>
        {/* La première phrase du résumé, entière, comme sur les cartes des rubriques et
            la une : coupé à deux ou trois lignes par le navigateur, il finissait au milieu
            d'un mot (« …l’histoire du pays. N… », 23/12/2026). Soudé puis passé au régleur
            des lignes, comme le résumé d'ArticleCard. */}
        {resume ? (
          <ReglageLignes>
            <p
              className={'mt-2 text-[14px] leading-normal text-gray-600' + (couchee ? ' md:text-[15px]' : '')}
              dangerouslySetInnerHTML={regle(souder(resume, 24))}
            />
          </ReglageLignes>
        ) : null}
        {article.publishedAt ? (
          <p className={'text-[12px] text-gray-500 ' + (couchee ? 'mt-3.5' : 'mt-auto pt-3.5')}>{formatDate(article.publishedAt)}</p>
        ) : null}
      </article>
    </Link>
  );
}

/**
 * Une rubrique de l'accueil (maquette D « L'actuelle, corrigée », choisie par
 * le propriétaire le 02/12/2026) : titre, présentation, lien « Tout voir », puis jusqu'à
 * trois cartes. La grille suit le nombre d'articles pour ne jamais laisser de
 * trou : une carte couchée pour un seul article, deux ou trois colonnes sinon.
 */
export function HomeRubriqueSection({ sectionKey, sectionLabel, sectionPath, articles, intro }: HomeRubriqueSectionProps) {
  const cartes = articles.slice(0, CARTES_PAR_RUBRIQUE);
  if (cartes.length === 0) return null;
  const titreId = `home-section-${sectionKey}`;

  return (
    <section aria-labelledby={titreId} className="pt-11">
      <EnteteSection id={titreId} titre={sectionLabel} presentation={intro} lien={{ href: sectionPath, texte: 'Tout voir' }} />
      {cartes.length === 1 ? (
        <Carte article={cartes[0]!} rubrique={sectionLabel} couchee soudure={SOUDURE_TITRE.couchee} />
      ) : (
        <ul className={'grid grid-cols-1 gap-5 lg:gap-6 ' + (cartes.length === 2 ? 'sm:grid-cols-2' : 'md:grid-cols-3')}>
          {cartes.map((a) => (
            <li key={a._id} className="flex">
              <Carte article={a} rubrique={sectionLabel} soudure={cartes.length === 3 ? SOUDURE_TITRE.trois : SOUDURE_TITRE.deux} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
