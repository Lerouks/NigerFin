'use client';

import { useState, useEffect, useRef, type ReactNode } from 'react';
import { sanitizeHtmlClient } from '@/lib/sanitize-html.client';
import { ReadingProgressBar } from '@/components/ReadingProgressBar';
import { BackToTop } from '@/components/BackToTop';
import { useAuth } from '@/lib/auth-context';
import { CommentsSection } from '@/components/CommentsSection';
import { PremiumPaywall } from '@/components/PremiumPaywall';
import { ProtectedArticleBody } from '@/components/ProtectedArticleBody';
import { FenetreNewsletter } from '@/components/newsletter/FenetreNewsletter';
import type { ApercuArticle } from '@/lib/newsletter/apercu-telephone';
import { ArticleCard } from '@/components/ArticleCard';
import { PartageArticle } from '@/components/article/PartageArticle';
import { ViewTracker } from '@/components/ViewTracker';
import type { Article } from '@/types';
import { SITE_URL } from '@/lib/config';
import {
  checkArticleAccess,
  getContentTypeFromArticle,
  roleDuContenu,
  type AccessResult,
} from '@/lib/access-control';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { paragrapheFr } from '@/lib/typographie-fr';
import { texteMeta } from '@/lib/metadonnees';

interface ArticleContentProps {
  article: Article;
  htmlBody: string;
  relatedArticles?: Article[];
  /** Server-rendered article header (sections, title, subtitle, metadata, hero image). */
  header: ReactNode;
  /**
   * L'encadré des cours, rempli sur le serveur (EncadreCoursDuJour) : les mêmes
   * chiffres que l'accueil et la page Finance (02/12/2026).
   */
  encadreCours?: ReactNode;
  /** Les derniers articles publiés, montrés sur l'écran du téléphone de la fenêtre newsletter. */
  apercuTelephone?: ApercuArticle[];
}

export function ArticleContent({ article, htmlBody, relatedArticles = [], header, encadreCours, apercuTelephone = [] }: ArticleContentProps) {
  const { user, isLoading, userRole, profile, session } = useAuth();
  const [accessResult, setAccessResult] = useState<AccessResult | null>(null);
  // Le serveur a refusé le texte (session expirée, accès échu, admin sans le
  // code à six chiffres) : on montre le mur, sans redemander le texte en boucle.
  const [refuse, setRefuse] = useState(false);
  // Texte gratuit : déjà nettoyé par le serveur, affiché dès le premier rendu.
  const [resolvedBody, setResolvedBody] = useState<string | null>(htmlBody || null);
  const [bodyError, setBodyError] = useState(false);
  const contentType = getContentTypeFromArticle(article);
  // Repère posé à la fin du texte : la fenêtre de la newsletter attend que le lecteur y arrive.
  const finDuTexte = useRef<HTMLDivElement>(null);

  // L'adresse publique de l'article, la même sur le serveur et dans le
  // navigateur : on partage l'article, sans paramètres ni ancre.
  const cheminArticle = `/articles/${article.slug.current}`;
  const urlArticle = `${SITE_URL}${cheminArticle}`;
  // La connexion ramène le lecteur à l'endroit de l'article qu'il a quitté.
  const connexionVers = (ancre: string) =>
    `/connexion?next=${encodeURIComponent(`${cheminArticle}#${ancre}`)}`;

  const abonnement = profile
    ? { subscription_status: profile.subscription_status, subscription_end: profile.subscription_end }
    : null;
  // L'admin dont le jeton dit « aal1 » voit le mur sans rien demander : le
  // serveur lui refuserait le texte (403) tant que le code manque.
  const role = roleDuContenu(userRole, abonnement, session?.access_token);

  useEffect(() => {
    if (isLoading) return;

    setAccessResult(checkArticleAccess(contentType, role));
  }, [contentType, role, isLoading]);

  useEffect(() => {
    if (htmlBody) return;
    if (!accessResult?.allowed) return;
    if (resolvedBody) return;
    if (refuse) return;
    let cancelled = false;
    setBodyError(false);
    fetch(`/api/articles/${article.slug.current}/content`, { credentials: 'include' })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          if (!cancelled) setRefuse(true);
          return null;
        }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (cancelled || data === null) return;
        if (data?.body) {
          setResolvedBody(data.body);
        } else {
          setBodyError(true);
        }
      })
      .catch(() => { if (!cancelled) setBodyError(true); });
    return () => { cancelled = true; };
  }, [accessResult, htmlBody, article.slug, resolvedBody, refuse]);

  // Chrome de lecture commun aux deux rendus (article complet / paywall) :
  // barre de progression en haut + bouton "remonter en haut" flottant.
  const progressBar = (
    <>
      <ReadingProgressBar targetId="article-main" />
      <BackToTop />
    </>
  );

  const isPremiumContent = contentType === 'premium';
  const authResolved = accessResult !== null;
  // Tant que la session et le profil ne sont pas lus, ni mur ni texte : des
  // lignes grises. Avant le 23/12/2026, un membre NFI+ voyait d'abord le mur.
  const enAttente = isPremiumContent && !authResolved;
  const showPaywall = isPremiumContent && (refuse || (authResolved && !accessResult.allowed));

  if (showPaywall || enAttente) {
    return (
      <div className="min-h-screen bg-background">
        {progressBar}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-20">
          <div className="max-w-3xl mx-auto">
            <article id="article-main" className="bg-white rounded-xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.08)] overflow-hidden">
              <div className="p-[17px] sm:p-8 md:p-12">
                {header}

                {/* Le vrai chapô de l'article, lisible en entier, puis le mur. Les deux
                    paragraphes pâles écrits pour remplir (« Les indicateurs récents
                    montrent… ») sont retirés le 07/12/2026 : ils faisaient passer un
                    texte inventé pour la suite de l'article. */}
                {article.excerpt && (
                  <p className="text-[15px] leading-relaxed text-gray-700 [text-wrap:balance] sm:text-[16px]">
                    {paragrapheFr(article.excerpt, 34)}
                  </p>
                )}

                {enAttente ? (
                  <div className="space-y-4 py-8" aria-hidden="true">
                    <div className="h-4 bg-gray-100 rounded-sm w-full" />
                    <div className="h-4 bg-gray-100 rounded-sm w-11/12" />
                    <div className="h-4 bg-gray-100 rounded-sm w-9/12" />
                  </div>
                ) : (
                  <PremiumPaywall fondu={false} />
                )}
              </div>
            </article>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {progressBar}
      <ViewTracker articleId={article._id} />

      {/* Sur téléphone, le cadre est à 12 px du bord et le texte à 29 px, comme les pages légales (27/12/2026). */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-10 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8">
            <article id="article-main" className="bg-white rounded-xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.08)] overflow-hidden">
              <div className="p-[17px] sm:p-8 md:p-12">
                {header}

                {resolvedBody ? (
                  // Texte justifié, fins de ligne choisies sur le rendu réel
                  // (jamais un début de phrase en bout de ligne, jamais une
                  // dernière ligne de un à trois mots ; césure sur téléphone).
                  <ReglageLignes justifie>
                    {isPremiumContent ? (
                      <ProtectedArticleBody
                        html={resolvedBody}
                        watermarkLabel={user?.email ?? user?.id ?? 'Abonné NFI'}
                      />
                    ) : (
                      <div
                        className="article-content"
                        dangerouslySetInnerHTML={{ __html: htmlBody ? resolvedBody : sanitizeHtmlClient(resolvedBody) }}
                      />
                    )}
                  </ReglageLignes>
                ) : bodyError ? (
                  <div className="text-center py-16">
                    <p className="text-gray-500 mb-4">Impossible de charger le contenu de cet article.</p>
                    <button
                      onClick={() => {
                        setBodyError(false);
                        setResolvedBody(null);
                        setAccessResult(prev => prev ? { ...prev } : prev);
                      }}
                      className="px-4 py-2 bg-[#111] text-white rounded-lg text-sm hover:bg-[#333] transition-colors"
                    >
                      Réessayer
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 py-8" aria-hidden="true">
                    <div className="h-4 bg-gray-100 rounded-sm w-full" />
                    <div className="h-4 bg-gray-100 rounded-sm w-11/12" />
                    <div className="h-4 bg-gray-100 rounded-sm w-9/12" />
                    <div className="h-4 bg-gray-100 rounded-sm w-full" />
                    <div className="h-4 bg-gray-100 rounded-sm w-10/12" />
                  </div>
                )}

                <div ref={finDuTexte} data-repere="fin-du-texte" aria-hidden="true" />

                {article.tags.length > 0 && (
                  <div className="mt-10 pt-6 border-t border-black/6">
                    <div className="flex flex-wrap gap-2">
                      {article.tags.map((tag) => (
                        <span key={tag} className="px-3 py-1.5 bg-secondary text-[12px] rounded-full text-gray-600">#{tag}</span>
                      ))}
                    </div>
                  </div>
                )}

                <PartageArticle
                  articleId={article._id}
                  titre={texteMeta(article.title)}
                  url={urlArticle}
                  connexion={connexionVers('reactions')}
                />
                <CommentsSection articleId={article._id} connexion={connexionVers('discussion')} />
              </div>
            </article>

            {relatedArticles.length > 0 && (
              <div className="mt-10">
                <div className="flex items-center gap-4 mb-6">
                  <h2 className="text-xl font-semibold">Articles similaires</h2>
                  <div className="flex-1 h-px bg-black/6" />
                </div>
                {/* Un nombre pair de cartes dans cette grille de deux colonnes : la
                    troisième restait seule sur sa rangée, une case vide à côté, sur
                    tablette et sur ordinateur (23/12/2026). Les mêmes cartes sur tous
                    les écrans. */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {(relatedArticles.length > 1 ? relatedArticles.slice(0, relatedArticles.length - (relatedArticles.length % 2)) : relatedArticles).map((related) => (
                    <ArticleCard key={related._id} article={related} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-4">
            {/* Sticky pour ne pas etirer la sidebar 1300px sous la fin de l'article */}
            <div className="lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
              {encadreCours}
            </div>
          </aside>
        </div>
      </div>

      <FenetreNewsletter repere={finDuTexte} apercu={apercuTelephone} />
    </div>
  );
}
