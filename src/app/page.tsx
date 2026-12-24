import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { EncadreCoursDuJour } from '@/components/EncadreCoursDuJour';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { MarketRail } from '@/components/MarketRail';
import { NewsletterForm } from '@/components/NewsletterForm';
import { EnteteSection, TITRE_SECTION } from '@/components/home/EnteteSection';
import { CARTES_PAR_RUBRIQUE, HomeRubriqueSection } from '@/components/home/HomeRubriqueSection';
import { PracticalTools } from '@/components/PracticalTools';
import { formatDate } from '@/lib/utils';
import { fallbackImageUrl } from '@/data/mock-data';
import { getAllArticles, getLatestBySection } from '@/lib/articles';
import { rubriqueDuMenu } from '@/lib/navigation';
import { SECTION_META } from '@/lib/sections';
import { getSiteFeatures } from '@/lib/site-data';
import { souderPronomsEtAdverbes, typographieFr } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';
import { resumeDeCarte } from '@/components/article/resume-de-carte';
import { NOM_DU_SITE, TITRE_DU_SITE } from '@/lib/config';
import type { Article } from '@/types';
import { ogDeBase } from '@/lib/metadonnees';
import { PHRASE_NEWSLETTER } from '@/lib/newsletter/phrases';

export const metadata: Metadata = {
  title: { absolute: TITRE_DU_SITE },
  // La promesse de nos profils, mot pour mot, comme la description du site
  // (layout) : une phrase complète plutôt qu'une liste sans verbe (23/12/2026).
  description: PHRASE_NEWSLETTER,
  alternates: { canonical: '/' },
  // Bloc OG complet : dans Next, le openGraph d'une page remplace celui du
  // layout (pas de fusion profonde), d'où le socle commun d'ogDeBase.
  openGraph: {
    ...ogDeBase('/'),
    title: TITRE_DU_SITE,
    description: PHRASE_NEWSLETTER,
  },
};

// ISR: page régénérée toutes les heures. Articles n'évoluent pas à la minute,
// 1h offre un bon compromis fraîcheur/cache hit.
export const revalidate = 3600;

// Rubriques d'articles de l'accueil : Économie et Finance, les deux rubriques
// d'articles du menu. Niger en est sorti le 02/12/2026 (Le propriétaire : « pq ya une
// section niger aussi ca enleve ca a evolué ») : depuis le 24/11, Niger est la
// page du pays, ses chiffres et ses entreprises, rangée dans le menu avec
// Apprendre et Simulateurs. Ses articles restent dans « Dernières actualités »
// quand ils sont récents, dans leur autre rubrique et sur la page Niger.
const HOME_SECTIONS = ['economie', 'finance'] as const;
const SECTION_INTROS: Record<string, string> = {
  economie:
    "Conjoncture, politiques publiques et grands équilibres macroéconomiques du Niger et de la zone UEMOA.",
  finance:
    "Banques, microfinance, marché du crédit, régulation BCEAO et inclusion financière.",
};

const LATEST_COUNT = 4; // 1 vedette + 3 secondaires dans « Dernières actualités »

/** « Économie · 17 avril 2026 » : la rubrique du menu qui range l'article, puis sa date. */
function metaArticle(a: Article): string {
  const cle = rubriqueDuMenu(a.sections?.[0] ?? a.category);
  return [a.isPremium ? 'NFI+' : null, SECTION_META[cle]?.label ?? 'Actualité', a.publishedAt ? formatDate(a.publishedAt) : null]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Titre passé au régleur des lignes (celui des articles et des pieds de
 * rubrique), qui choisit ses coupures sur le rendu réel, à chaque largeur :
 * jamais une dernière ligne de un à trois mots. Sur téléphone, sa taille suit la
 * largeur de l'écran (19 px à 320 px, 24 px dès 407 px) pour que chaque ligne
 * garde la même place : en tailles fixes, « en Afrique » restait seul à 320 et à
 * 375 px, la ligne « les investissements en Afrique » dépassant de 1 à 4 px
 * (02/12/2026).
 */
function titreRegle(texte: string): { __html: string } {
  return {
    __html: souderPronomsEtAdverbes(typographieFr(texte)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  };
}

export default async function HomePage() {
  const [{ articles: latestArticles }, sectionArticles, siteFeatures] = await Promise.all([
    getAllArticles(1, LATEST_COUNT),
    // Marge pour le dédoublonnage : une rubrique écarte les articles déjà
    // montrés plus haut sur la page, elle doit donc en lire davantage.
    getLatestBySection([...HOME_SECTIONS], CARTES_PAR_RUBRIQUE + LATEST_COUNT),
    getSiteFeatures(),
  ]);

  // Pas d'article « à la une » (fonction retirée le 22/11/2026, décision de la
  // direction) : l'accueil commence par « Dernières actualités », dont le plus
  // récent est la grande vedette.
  const recentVedette = latestArticles[0] ?? null;
  const recentSecondary = latestArticles.slice(1, 4);
  const resumeVedette = resumeDeCarte(recentVedette?.excerpt);

  // Un article n'apparaît qu'une seule fois sur l'accueil. Chaque rubrique,
  // dans l'ordre de la page, ne garde que les articles pas encore montrés ;
  // une rubrique qui n'a plus rien de neuf à montrer disparaît.
  const dejaAffiches = new Set<string>(
    [recentVedette, ...recentSecondary].flatMap((a) => (a ? [a._id] : [])),
  );
  const rubriques = HOME_SECTIONS.map((sectionKey) => {
    const articles = (sectionArticles[sectionKey] || [])
      .filter((a) => !dejaAffiches.has(a._id))
      .slice(0, CARTES_PAR_RUBRIQUE);
    articles.forEach((a) => dejaAffiches.add(a._id));
    return { sectionKey, articles };
  });

  // Mise en page : maquette D « L'actuelle, corrigée », choisie par le propriétaire le
  // 02/12/2026. La structure d'avant, sans petites capitales au dessus des
  // titres, sans présentations en italique, avec des liens en minuscules ; le
  // pouls économique reste à sa place, après les rubriques (sa demande).
  return (
    <div className="min-h-screen bg-background">
      {/* L'accueil commence par « Dernières actualités » : un H1 invisible
          (référencement et lecteurs d'écran) suffit. Le bloc de marque est
          réservé au site réellement vide. */}
      {recentVedette ? (
        <h1 className="sr-only">{TITRE_DU_SITE}</h1>
      ) : (
        <div className="border-b border-black/10 py-20 text-center">
          <p className="text-[15px] text-gray-500">Atlas économique du Niger</p>
          <h1 className="mt-2 text-[clamp(2rem,4vw,3rem)] font-black text-foreground">
            {NOM_DU_SITE}
          </h1>
        </div>
      )}

      {/*
        Rail de donnees. Seule surface noire permanente du site (le noir est
        reserve aux chiffres). Fixe et feuilletable, plus de defilement
        automatique. Le libelle « Marchés » en or sur noir a ete retire : c'etait
        de l'or decoratif, banni ; les symboles parlent d'eux-memes.
      */}
      {siteFeatures.marketTickerEnabled && (
        <div className="bg-[#0a0a0a] border-b border-white/8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 min-w-0">
            <MarketRail />
          </div>
        </div>
      )}

      {/* Dernières actualités : la vedette en grand, les trois suivantes en liste. */}
      {recentVedette ? (
        <section
          aria-labelledby="home-latest-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-10 pb-2"
        >
          <EnteteSection
            id="home-latest-heading"
            titre="Dernières actualités"
            lien={{ href: '/articles', texte: 'Tous les articles' }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-7 lg:gap-12">
            <Link href={`/articles/${recentVedette.slug.current}`} className="group block">
              <article>
                <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-secondary">
                  <Image
                    src={recentVedette.mainImage?.url || fallbackImageUrl}
                    alt={recentVedette.mainImage?.alt || recentVedette.title}
                    fill
                    sizes="(min-width: 1024px) 720px, 100vw"
                    quality={85}
                    priority
                    className="object-cover group-hover:scale-[1.02] transition-transform duration-500"
                  />
                </div>
                <p className="mt-3.5 mb-1.5 text-[13px] leading-snug text-gray-500">{metaArticle(recentVedette)}</p>
                <ReglageLignes>
                  <h3
                    className="text-[length:clamp(19px,5.9vw,24px)] sm:text-[26px] lg:text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-foreground group-hover:text-foreground/75 transition-colors"
                    dangerouslySetInnerHTML={titreRegle(recentVedette.title)}
                  />
                </ReglageLignes>
                {/* La première phrase du résumé, entière, comme sur les cartes des
                    rubriques : coupé à trois lignes par le navigateur, il finissait par
                    « logistiqu… » sur iPhone SE et « logistique.… » sur Android (23/12/2026). */}
                {resumeVedette ? (
                  <p className="mt-2.5 text-[16px] leading-[1.55] text-gray-700">
                    {souder(resumeVedette, 24)}
                  </p>
                ) : null}
              </article>
            </Link>

            {recentSecondary.length > 0 ? (
              <ul>
                {recentSecondary.map((a, idx) => (
                  <li
                    key={a._id}
                    className={idx < recentSecondary.length - 1 ? 'border-b border-black/8' : undefined}
                  >
                    <Link
                      href={`/articles/${a.slug.current}`}
                      className={'group flex max-[319px]:block items-start gap-4 py-4' + (idx === 0 ? ' pt-0' : '')}
                    >
                      {/* Sous 320 px (texte agrandi), l'image passe au-dessus du titre : à côté, la colonne du titre
                          ne laissait plus la place d'un mot comme « investissement » (11/12/2026). */}
                      <div className="relative w-24 max-[319px]:w-full min-[375px]:w-[120px] aspect-[16/10] shrink-0 overflow-hidden rounded-md bg-secondary">
                        <Image
                          src={a.mainImage?.url || fallbackImageUrl}
                          alt={a.mainImage?.alt || a.title}
                          fill
                          sizes="(max-width: 319px) 100vw, 120px"
                          className="object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="flex-1 min-w-0 max-[319px]:mt-3">
                        <p className="mb-1.5 text-[13px] leading-snug text-gray-500">{metaArticle(a)}</p>
                        {/* Le titre entier : coupé à trois lignes, il finissait au milieu
                            d'un mot sur iPhone SE (« ou un investissemen… », 23/12/2026). Sous
                            337 px, la taille suit l'écran (15,2 px à 320 px) : à 16 px, la
                            colonne de 176 px laissait « Marchés » seul sur la première ligne. */}
                        <ReglageLignes>
                          <h3
                            className="text-[length:clamp(15px,4.75vw,16px)] font-semibold leading-[1.3] text-foreground group-hover:text-foreground/70 transition-colors"
                            dangerouslySetInnerHTML={titreRegle(a.title)}
                          />
                        </ReglageLignes>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Rubriques : jusqu'à trois cartes chacune, une carte couchée s'il n'y en a qu'une. */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 md:pb-16">
        {rubriques.map(({ sectionKey, articles }) => {
          const meta = SECTION_META[sectionKey];
          if (!meta) return null;
          if (articles.length === 0) return null;
          return (
            <HomeRubriqueSection
              key={sectionKey}
              sectionKey={sectionKey}
              sectionLabel={meta.label}
              sectionPath={meta.path}
              articles={articles}
              intro={SECTION_INTROS[sectionKey]}
            />
          );
        })}
      </div>

      {/* Le pouls économique : les cours du jour, les mêmes que la page Finance,
          lus sur le serveur par la même fonction. */}
      <section
        aria-labelledby="home-marches-heading"
        className="border-t border-black/10 bg-secondary/40"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <header className="mb-8">
            <h2 id="home-marches-heading" className={TITRE_SECTION}>
              Le pouls économique
            </h2>
            {/* Passée au régleur des lignes : à 320 px, une coupure fixe laissait une ligne à 49 % (12/12/2026).
                « cours de la BRVM » plutôt que « cours BRVM » : à 360 px, la ligne du milieu tombait à
                47 % ; avec ces deux mots, aucune ligne ne descend sous 54 % de 320 à 430 px (12/12/2026). */}
            <ReglageLignes>
              <p
                className="mt-1.5 max-w-2xl text-[15px] md:text-[16px] leading-normal text-gray-600"
                dangerouslySetInnerHTML={titreRegle('Les chiffres à suivre au quotidien : cours de la BRVM, devises, matières premières et indices.')}
              />
            </ReglageLignes>
          </header>
          <EncadreCoursDuJour />
        </div>
      </section>

      {/* Lettre d'information */}
      <section
        aria-labelledby="home-newsletter-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16"
      >
        <h2 id="home-newsletter-heading" className="sr-only">
          Newsletter
        </h2>
        <NewsletterForm />
      </section>

      {/* Simulateurs (gratuits et Premium), remis comme avant à la demande du
          propriétaire le 02/12/2026 : « le truc des simulateur remet comme c'etait ». */}
      <PracticalTools />
    </div>
  );
}
