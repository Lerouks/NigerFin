import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { titreRegle } from '@/components/article/titre-regle';
import { EnteteSection } from '@/components/home/EnteteSection';
import { LIGNE, PHOTO_DE_LIGNE, TITRE_DE_LIGNE } from '@/components/home/ligne-article';
import { EnTetePage } from '@/components/page/EnTetePage';
import { fallbackImageUrl } from '@/data/mock-data';
import { getAllArticles } from '@/lib/articles';
import { rubriqueDuMenu } from '@/lib/navigation';
import { getSiteFeatures } from '@/lib/site-data';
import { SECTION_META } from '@/lib/sections';
import { formatDate } from '@/lib/utils';
import type { Article } from '@/types';
import { titreOnglet } from '@/lib/metadonnees';

// L'onglet d'une page introuvable le dit (il reprenait le titre de l'accueil),
// avec la marque : titre complet, la page 404 ne passant pas toujours par le
// gabarit du layout. Une seule consigne aux robots : noindex, liens suivis.
export const metadata: Metadata = {
  title: titreOnglet('Page introuvable'),
  description: 'Cette page n’existe pas ou a changé d’adresse.',
  robots: { index: false, follow: true },
};

/** « Économie · 17 avril 2026 », comme dans « Dernières actualités » de l'accueil. */
function metaArticle(a: Article): string {
  const cle = rubriqueDuMenu(a.sections?.[0] ?? a.category);
  return [a.isPremium ? 'NFI+' : null, SECTION_META[cle]?.label ?? 'Actualité', a.publishedAt ? formatDate(a.publishedAt) : null]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Page 404, maquette A « Pour continuer à lire », choisie par le propriétaire le
 * 02/12/2026 : sans grand « 404 » en filigrane, puis les trois derniers
 * articles. En-tête centré comme les pages Société depuis le 04/12/2026 (son
 * choix : « Centrée »), la liste restant comme dans les rubriques. Le lecteur arrivé par un vieux
 * lien partagé repart avec un article. Si la base ne répond pas, la liste
 * disparaît et la page reste propre.
 *
 * Pendant le pré-lancement, aucun article n'est lu : Next joint cette page à
 * chaque page servie, et la page d'attente montrée au public embarquait dans son
 * code les titres, images et liens des trois derniers articles (constaté le
 * 24/12/2026). Les pages sont rafraîchies à l'ouverture, la liste revient alors.
 */
export default async function NotFound() {
  let articles: Article[] = [];
  try {
    const { prelaunchEnabled } = await getSiteFeatures();
    if (!prelaunchEnabled) articles = (await getAllArticles(1, 3)).articles;
  } catch {
    articles = [];
  }
  return (
    <div className="min-h-[70vh] bg-background">
      <EnTetePage centre code="Erreur 404" titre="Page introuvable" phrase="L’adresse est peut-être mal écrite, ou la page a changé de place.">
        <Link href="/" className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-[#1a1a1a] underline-offset-4 hover:underline">
          Retour à l’accueil <span aria-hidden="true">→</span>
        </Link>
      </EnTetePage>
      {articles.length > 0 ? (
        <section aria-labelledby="secours-dernieres" className="border-t border-black/8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 md:pt-12 pb-16 md:pb-24">
            <EnteteSection id="secours-dernieres" titre="Dernières actualités" lien={{ href: '/articles', texte: 'Tous les articles' }} />
            <ul className="grid grid-cols-1 lg:grid-cols-3 gap-x-8">
              {articles.map((a, i) => (
                <li key={a._id} className={i < articles.length - 1 ? 'border-b border-black/8 lg:border-b-0' : undefined}>
                  <Link href={`/articles/${a.slug.current}`} className={`group flex lg:block py-4 lg:py-0 ${LIGNE}`}>
                    <div className={`relative overflow-hidden bg-secondary lg:w-full ${PHOTO_DE_LIGNE}`}>
                      <Image
                        src={a.mainImage?.url || fallbackImageUrl}
                        alt={a.mainImage?.alt || a.title}
                        fill
                        sizes="(max-width: 319px) 100vw, (min-width: 1024px) 400px, 120px"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="flex-1 min-w-0 max-[319px]:mt-3 lg:mt-3">
                      <p className="mb-1.5 text-[13px] leading-snug text-gray-500">{metaArticle(a)}</p>
                      <ReglageLignes>
                        <h3
                          className={`${TITRE_DE_LIGNE} lg:text-[17px] font-semibold leading-[1.3] text-foreground group-hover:text-foreground/70 transition-colors`}
                          dangerouslySetInnerHTML={titreRegle(a.title)}
                        />
                      </ReglageLignes>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </div>
  );
}
