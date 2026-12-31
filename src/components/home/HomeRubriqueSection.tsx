import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '@/types';
import { formatDate } from '@/lib/utils';
import { fallbackImageUrl } from '@/data/mock-data';
import { paragrapheFr } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';
import { resumeDeCarte } from '@/components/article/resume-de-carte';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { titreRegle } from '@/components/article/titre-regle';
import { regle } from '@/components/page/texte-regle';
import { EnteteSection } from './EnteteSection';
import { LIGNE, PHOTO_DE_LIGNE, TITRE_DE_LIGNE } from './ligne-article';

interface HomeRubriqueSectionProps {
  sectionKey: string;
  sectionLabel: string;
  sectionPath: string;
  articles: Article[];
  intro?: string;
}

/** Au plus trois cartes par rubrique sur l'accueil. */
export const CARTES_PAR_RUBRIQUE = 3;

type Grille = 'couchee' | 'deux' | 'trois';

/**
 * Soudure de la fin du titre, en caractères : assez pour ne jamais finir sur deux
 * mots, jamais plus que la colonne la plus étroite ne peut tenir (une carte sur
 * trois colonnes à 768 px n'a que 186 px de texte).
 */
const SOUDURE_TITRE: Record<Grille, number> = { couchee: 26, deux: 24, trois: 18 };

/** Largeur affichée de la photo, pour demander au serveur une image nette et pas plus lourde. */
const TAILLE_PHOTO: Record<Grille, string> = {
  couchee: '(min-width: 1024px) 700px, (min-width: 768px) 50vw, 100vw',
  deux: '(min-width: 1280px) 600px, (min-width: 640px) 50vw, 100vw',
  trois: '(min-width: 1280px) 400px, (min-width: 768px) 34vw, 100vw',
};
const TAILLE_PHOTO_LIGNE = '(max-width: 319px) 100vw, (max-width: 639px) 120px, ';

/**
 * `ligne` : sur téléphone, l'article qui suit le premier devient une ligne, petite
 * photo et titre, la même que dans « Dernières actualités » (version A « Un grand,
 * puis des petits », choisie par le propriétaire le 31/12/2026). Son résumé et sa
 * date s'effacent. Dès 640 px, c'est une carte comme les autres.
 */
function Carte({ article, rubrique, grille, ligne = false }: { article: Article; rubrique: string; grille: Grille; ligne?: boolean }) {
  const couchee = grille === 'couchee';
  const meta = [article.isPremium ? 'NFI+' : null, rubrique, article.readTime ? `${article.readTime} min` : null]
    .filter(Boolean)
    .join(' · ');
  const resume = resumeDeCarte(article.excerpt);
  const styleTitre =
    'font-semibold leading-[1.3] text-[#1a1a1a] transition-colors group-hover:text-gray-600 ' +
    (couchee ? 'text-[17px] md:text-[20px] lg:text-[22px]' : ligne ? `${TITRE_DE_LIGNE} sm:text-[17px]` : 'text-[17px]');
  return (
    <Link
      href={`/articles/${article.slug.current}`}
      className={
        'group flex w-full ' +
        (ligne
          ? `${LIGNE} pt-[18px] sm:flex-col sm:items-stretch sm:gap-0 sm:overflow-hidden sm:rounded-xl sm:border sm:border-black/6 sm:bg-white sm:pt-0`
          : 'flex-col overflow-hidden rounded-xl border border-black/6 bg-white') +
        (couchee ? ' md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]' : '')
      }
    >
      <div
        className={
          'relative overflow-hidden bg-secondary ' +
          (ligne
            ? `${PHOTO_DE_LIGNE} sm:aspect-video sm:w-full sm:rounded-none`
            : 'aspect-video w-full') +
          (couchee ? ' md:aspect-[16/10]' : '')
        }
      >
        <Image
          src={article.mainImage?.url || fallbackImageUrl}
          alt={article.mainImage?.alt || article.title}
          fill
          sizes={(ligne ? TAILLE_PHOTO_LIGNE : '') + TAILLE_PHOTO[grille]}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
      </div>
      <article
        className={
          'flex flex-1 flex-col ' +
          (ligne ? 'min-w-0 max-[319px]:mt-3 sm:px-5 sm:pb-5 sm:pt-[18px]' : 'px-5 pb-5 pt-[18px]') +
          (couchee ? ' md:justify-center md:px-7 md:py-6' : '')
        }
      >
        <p className="mb-1.5 text-[13px] leading-snug text-gray-500">{meta}</p>
        {/* Dans une ligne, la colonne du titre n'a que 196 px sur iPhone SE : le régleur choisit
            ses coupures sur le rendu réel. Soudée comme sur une carte, la fin « ou nouvelle
            dépendance ? » sortait de l'écran. */}
        {ligne ? (
          <ReglageLignes>
            <h3 className={styleTitre} dangerouslySetInnerHTML={titreRegle(article.title)} />
          </ReglageLignes>
        ) : (
          <h3 className={styleTitre}>{paragrapheFr(article.title, SOUDURE_TITRE[grille])}</h3>
        )}
        {/* La première phrase du résumé, entière, comme sur les cartes des rubriques et
            la une : coupé à deux ou trois lignes par le navigateur, il finissait au milieu
            d'un mot (« …l’histoire du pays. N… », 23/12/2026). Soudé puis passé au régleur
            des lignes, comme le résumé d'ArticleCard. */}
        {resume ? (
          <ReglageLignes className={ligne ? 'hidden sm:block' : undefined}>
            <p
              className={'mt-2 text-[14px] leading-normal text-gray-600' + (couchee ? ' md:text-[15px]' : '')}
              dangerouslySetInnerHTML={regle(souder(resume, 24))}
            />
          </ReglageLignes>
        ) : null}
        {article.publishedAt ? (
          <p className={'text-[12px] text-gray-500 ' + (couchee ? 'mt-3.5' : 'mt-auto pt-3.5') + (ligne ? ' hidden sm:block' : '')}>
            {formatDate(article.publishedAt)}
          </p>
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
 * Sur téléphone, le premier article en grand, puis les suivants en lignes.
 */
export function HomeRubriqueSection({ sectionKey, sectionLabel, sectionPath, articles, intro }: HomeRubriqueSectionProps) {
  const cartes = articles.slice(0, CARTES_PAR_RUBRIQUE);
  if (cartes.length === 0) return null;
  const titreId = `home-section-${sectionKey}`;
  const grille: Grille = cartes.length === 1 ? 'couchee' : cartes.length === 2 ? 'deux' : 'trois';

  return (
    <section aria-labelledby={titreId} className="pt-11">
      <EnteteSection id={titreId} titre={sectionLabel} presentation={intro} lien={{ href: sectionPath, texte: 'Tout voir' }} />
      {grille === 'couchee' ? (
        <Carte article={cartes[0]!} rubrique={sectionLabel} grille={grille} />
      ) : (
        <ul className={'grid grid-cols-1 sm:gap-5 lg:gap-6 ' + (grille === 'deux' ? 'sm:grid-cols-2' : 'md:grid-cols-3')}>
          {cartes.map((a, rang) => (
            <li key={a._id} className="flex">
              <Carte article={a} rubrique={sectionLabel} grille={grille} ligne={rang > 0} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
