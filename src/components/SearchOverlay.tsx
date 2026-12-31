'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import Link from 'next/link';
import type { Article } from '@/types';
import { SECTION_META } from '@/lib/sections';
import { paragrapheFr } from '@/lib/typographie-fr';
import { resumeDeCarte } from '@/components/article/resume-de-carte';
import { titreRegle } from '@/components/article/titre-regle';
import { useFenetreModale } from '@/hooks/useFenetreModale';

// 429 : la limite de 30 recherches par minute (/api/search). Ni la limite ni
// une panne ne veulent dire « aucun résultat » : avant le 23/12/2026, c'est
// pourtant ce que la fenêtre affichait.
const TROP_DE_RECHERCHES = ['Trop de recherches d’un coup.', 'Patientez une minute, puis réessayez.'];
const RECHERCHE_EN_ECHEC = ['La recherche a échoué.', 'Réessayez.'];

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SearchOverlay({ isOpen, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Article[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [erreur, setErreur] = useState<string[] | null>(null);
  const fenetreRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Focus dans le champ à l'ouverture, Tab retenu dans la fenêtre, Échap qui
  // ferme, focus rendu au bouton de recherche à la fermeture.
  useFenetreModale(fenetreRef, isOpen, onClose, inputRef);

  const fetchResults = useCallback(async (q: string) => {
    // Cancel any pending request
    abortRef.current?.abort();

    if (q.trim().length < 2) {
      setResults([]);
      setSearched(false);
      setErreur(null);
      // La requête annulée ne remet pas la roue à l'arrêt (voir finally) :
      // sans cela, elle tournait sans fin après un effacement.
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        setResults([]);
        setErreur(res.status === 429 ? TROP_DE_RECHERCHES : RECHERCHE_EN_ECHEC);
        setSearched(true);
        return;
      }
      const json = await res.json();
      setResults(json.data ?? []);
      setErreur(null);
      setSearched(true);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setResults([]);
        setErreur(RECHERCHE_EN_ECHEC);
        setSearched(true);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  // Debounced search: triggers 300ms after user stops typing
  useEffect(() => {
    const timer = setTimeout(() => fetchResults(query), 300);
    return () => clearTimeout(timer);
  }, [query, fetchResults]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      setSearched(false);
      setErreur(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={fenetreRef}
      tabIndex={-1}
      className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex flex-col animate-fade-in focus:outline-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Recherche"
    >
      <div className="bg-white shadow-lg animate-fade-in-up">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 h-16">
            {loading ? (
              <Loader2 className="w-5 h-5 text-gray-500 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-5 h-5 text-gray-300 shrink-0" aria-hidden="true" />
            )}
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un article"
              aria-label="Rechercher un article"
              autoComplete="off"
              className="min-w-0 flex-1 text-[16px] bg-transparent border-none focus-visible:outline-none placeholder:text-gray-500 [&::-webkit-search-cancel-button]:grayscale"
            />
            <button type="button" onClick={onClose} aria-label="Fermer la recherche" className="-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center hover:bg-gray-100 rounded-full transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {query.trim().length < 2 ? (
            <div className="text-center py-16 px-5 bg-white rounded-xl shadow-lg">
              <Search className="w-12 h-12 text-gray-200 mx-auto mb-5" />
              <p className="text-gray-500 text-[15px]">Tapez au moins 2 caractères pour rechercher</p>
              <div className="mt-6">
                {/* « Suggestions » seulement : ces trois mots sont fixes, aucune mesure ne les dit populaires. */}
                <p className="text-[13px] text-gray-500 mb-4">Suggestions</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {['Économie', 'Finance', 'BRVM'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setQuery(tag)}
                      className="px-4 py-2 bg-secondary text-[13px] text-gray-600 hover:bg-[#eee] transition-colors rounded-full"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : searched && erreur && !loading ? (
            <div className="text-center py-16 px-5 bg-white rounded-xl shadow-lg">
              <p role="alert" className="text-gray-500 text-[15px]">
                {erreur.map((phrase) => (
                  <span key={phrase} className="block">{paragrapheFr(phrase)}</span>
                ))}
              </p>
            </div>
          ) : searched && results.length === 0 && !loading ? (
            <div className="text-center py-16 px-5 bg-white rounded-xl shadow-lg">
              <p className="text-gray-500 text-[15px]">
                Aucun résultat pour{'\u00a0«\u202f'}<span className="font-semibold wrap-anywhere">{query}</span>{'\u202f»'}
              </p>
            </div>
          ) : (
            <>
              {/* Le nombre de résultats est dans la carte, sur fond blanc : posé sur le voile, il se
                  mêlait au titre de la page derrière. Titres entiers, comme sur les cartes : sur
                  téléphone, aucun ne se lisait jusqu'au bout. Résumé à partir de 640 px, comme dans
                  les rubriques de l'accueil (31/12/2026). */}
              {results.length > 0 && (
                <div className="overflow-hidden rounded-xl bg-white shadow-lg">
                  <p role="status" className="px-5 pt-5 pb-1 text-[13px] text-gray-500 wrap-anywhere">
                    {results.length} résultat{results.length > 1 ? 's' : ''} pour{'\u00a0«\u202f'}{query}{'\u202f»'}
                  </p>
                  <ul className="divide-y divide-black/6">
                    {results.map((article) => {
                      const resume = resumeDeCarte(article.excerpt);
                      return (
                        <li key={article._id}>
                          <Link
                            href={`/articles/${article.slug.current}`}
                            onClick={onClose}
                            className="group block px-5 py-4 transition-colors hover:bg-gray-50 focus-visible:-outline-offset-2"
                          >
                            <p className="mb-1 text-[13px] leading-snug text-gray-500">
                              {article.isPremium ? 'NFI+ · ' : ''}
                              {SECTION_META[article.category]?.label ?? article.category} · {article.readTime}{'\u00a0'}min
                            </p>
                            <h3
                              className="text-[16px] font-semibold leading-snug text-balance group-hover:text-gray-600 transition-colors"
                              dangerouslySetInnerHTML={titreRegle(article.title, 24)}
                            />
                            {resume ? (
                              <p className="mt-1.5 hidden text-[14px] leading-relaxed text-gray-500 sm:block">{paragrapheFr(resume, 24)}</p>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
