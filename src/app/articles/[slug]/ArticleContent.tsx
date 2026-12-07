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
  type AccessResult,
} from '@/lib/access-control';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { paragrapheFr } from '@/lib/typographie-fr';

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
  const { user, isLoading, userRole } = useAuth();
  const [accessResult, setAccessResult] = useState<AccessResult | null>(null);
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

  useEffect(() => {
    if (isLoading) return;

    setAccessResult(checkArticleAccess(contentType, userRole));
  }, [contentType, userRole, isLoading]);

  useEffect(() => {
    if (htmlBody) return;
    if (!accessResult?.allowed) return;
    if (resolvedBody) return;
    let cancelled = false;
    setBodyError(false);
    fetch(`/api/articles/${article.slug.current}/content`, { credentials: 'include' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.body) {
          setResolvedBody(data.body);
        } else {
          setBodyError(true);
        }
      })
      .catch(() => { if (!cancelled) setBodyError(true); });
    return () => { cancelled = true; };
  }, [accessResult, htmlBody, article.slug, resolvedBody]);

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
  const accessAllowed = authResolved && accessResult.allowed;
  const showPaywall = isPremiumContent && !accessAllowed;

  if (showPaywall) {
    return (
      <div className="min-h-screen bg-background">
        {progressBar}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-20">
          <div className="max-w-3xl mx-auto">
            <article id="article-main" className="bg-white rounded-xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.08)] overflow-hidden">
              <div className="p-5 sm:p-8 md:p-12">
                {header}

                <div className="relative select-none" aria-hidden="true">
                  <div className="space-y-4 text-[15px] sm:text-[16px] text-gray-700 leading-relaxed">
                    <p className="opacity-80">{paragrapheFr(article.excerpt || 'Cet article analyse en profondeur les dernières évolutions économiques et financières de la région, avec des données exclusives et des perspectives d\'experts.', 24)}</p>
                    <p className="opacity-50">Les indicateurs récents montrent une dynamique significative dans les secteurs clés de l&apos;économie. Notre analyse complète détaille les implications pour les investisseurs et les décideurs...</p>
                    <p className="opacity-25">Les experts interrogés soulignent l&apos;importance de ces évolutions pour le contexte régional et international...</p>
                  </div>
                </div>

                <PremiumPaywall articleTitle={article.title} />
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8">
            <article id="article-main" className="bg-white rounded-xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.08)] overflow-hidden">
              <div className="p-5 sm:p-8 md:p-12">
                {header}

                {resolvedBody ? (
                  // Les fins de ligne du texte sont choisies sur le rendu réel
                  // (jamais un mot-outil ni un début de phrase en bout de ligne,
                  // jamais une dernière ligne de un à trois mots).
                  <ReglageLignes>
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
                  titre={article.title}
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {relatedArticles.map((related) => (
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
