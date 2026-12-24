'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { paragrapheFr, typographieFr } from '@/lib/typographie-fr';
import {
  apresSuppression,
  dateCommentaire,
  fusionner,
  nombreDeCommentaires,
  texteCommentaire,
  type CommentaireAffiche,
} from '@/lib/commentaires-affichage';

// La discussion sous un article : la version C choisie par le propriétaire le 04/12/2026,
// dans la carte de l'article, sans avatars. Elle corrige l'état des lieux du
// même jour : tous les commentaires se chargent (par 100, puis « Voir plus »
// à partir du dernier chargé, sans en sauter après une suppression),
// les paragraphes et les longs liens restent lisibles, « Se connecter » ramène
// ici, une suppression se confirme et ne fait plus disparaître les réponses
// des autres lecteurs, les dates sont celles de Niamey.

interface PageDeCommentaires {
  data?: CommentaireAffiche[];
  /** Le nombre montré aux lecteurs, sans les commentaires vidés. */
  visibles?: number;
  /** D'autres commentaires suivent ceux-ci. */
  suite?: boolean;
}

interface CommentsSectionProps {
  articleId: string;
  /** La connexion, qui ramène ensuite le lecteur sur cette discussion. */
  connexion: string;
}

const PAR_PAGE = 100;
const LONGUEUR_MAX = 5000;

/** Les messages du serveur en français passent tels quels ; les autres, non. */
function messageErreur(statut: number, brut: unknown, defaut: string): string {
  if (statut === 401) return 'Votre session a expiré. Reconnectez-vous pour continuer.';
  if (typeof brut === 'string' && /[À-ÿ]/.test(brut)) return brut;
  return defaut;
}

const action = 'inline-flex -my-3 items-center py-3 text-[13px] font-medium text-gray-500 hover:text-gray-800';
const bouton =
  'inline-flex min-h-[44px] items-center rounded-lg bg-[#111] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#333] disabled:opacity-60';

export function CommentsSection({ articleId, connexion }: CommentsSectionProps) {
  const { isSignedIn, isLoading, user, userRole } = useAuth();
  const [commentaires, setCommentaires] = useState<CommentaireAffiche[]>([]);
  const [visibles, setVisibles] = useState(0);
  /** La date du dernier commentaire reçu du serveur : « Voir plus » repart de là. */
  const [curseur, setCurseur] = useState<string | null>(null);
  const [aEncore, setAEncore] = useState(false);
  const [chargement, setChargement] = useState(true);
  // L'échec du premier chargement, distinct d'une erreur d'envoi : la liste
  // vide ne dit plus « Aucun commentaire » quand elle n'a pas pu être lue.
  const [echecChargement, setEchecChargement] = useState(false);
  const [essai, setEssai] = useState(0);
  const [suiteEnCours, setSuiteEnCours] = useState(false);
  const [texte, setTexte] = useState('');
  const [reponseA, setReponseA] = useState<string | null>(null);
  const [texteReponse, setTexteReponse] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aConfirmer, setAConfirmer] = useState<string | null>(null);
  const [enSuppression, setEnSuppression] = useState<string | null>(null);
  // Un double toucher sur « Supprimer » n'envoie qu'une demande.
  const suppressionPartie = useRef(false);

  const lirePage = useCallback(
    async (apres: string | null): Promise<PageDeCommentaires> => {
      const suite = apres ? `&apres=${encodeURIComponent(apres)}` : '';
      const res = await fetch(`/api/comments?article_id=${encodeURIComponent(articleId)}&limit=${PAR_PAGE}${suite}`);
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    },
    [articleId],
  );

  useEffect(() => {
    let annule = false;
    lirePage(null)
      .then((p) => {
        if (annule) return;
        const liste = p.data ?? [];
        setCommentaires(fusionner([], liste));
        setVisibles(p.visibles ?? liste.filter((c) => !c.supprime).length);
        setCurseur(liste.length ? liste[liste.length - 1]!.created_at : null);
        setAEncore(Boolean(p.suite));
      })
      .catch(() => {
        if (!annule) setEchecChargement(true);
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, [lirePage, essai]);

  const reessayer = () => {
    setEchecChargement(false);
    setChargement(true);
    setEssai((n) => n + 1);
  };

  // Le curseur va dans le champ de réponse qui vient de s'ouvrir.
  useEffect(() => {
    if (reponseA) document.getElementById(`reponse-${reponseA}`)?.focus();
  }, [reponseA]);

  const voirPlus = async () => {
    if (suiteEnCours || !curseur) return;
    setSuiteEnCours(true);
    try {
      const p = await lirePage(curseur);
      const recus = p.data ?? [];
      const connus = new Set(commentaires.map((c) => c.id));
      const nouveaux = recus.filter((c) => !connus.has(c.id));
      setCommentaires((liste) => fusionner(liste, recus));
      if (recus.length) setCurseur(recus[recus.length - 1]!.created_at);
      // Rien de nouveau : le bouton s'en va plutôt que de tourner en rond.
      setAEncore(Boolean(p.suite) && nouveaux.length > 0);
      if (typeof p.visibles === 'number') setVisibles(p.visibles);
    } catch {
      setErreur('Impossible de charger la suite des commentaires.');
    }
    setSuiteEnCours(false);
  };

  const publier = async (contenu: string, parent: string | null): Promise<boolean> => {
    if (envoi) return false;
    setEnvoi(true);
    setErreur(null);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article_id: articleId, content: contenu, parent_comment_id: parent ?? undefined }),
      });
      const donnees = await res.json().catch(() => null);
      if (!res.ok) {
        setErreur(messageErreur(res.status, donnees?.error, 'Le commentaire n’a pas pu être publié. Réessayez.'));
        return false;
      }
      setCommentaires((liste) => fusionner(liste, [donnees as CommentaireAffiche]));
      setVisibles((n) => n + 1);
      return true;
    } catch {
      setErreur('Erreur réseau. Réessayez dans un instant.');
      return false;
    } finally {
      setEnvoi(false);
    }
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (!texte.trim()) {
      document.getElementById('champ-commentaire')?.focus();
      return;
    }
    if (await publier(texte, null)) setTexte('');
  };

  const envoyerReponse = async (e: FormEvent, parent: string) => {
    e.preventDefault();
    if (!texteReponse.trim()) {
      document.getElementById(`reponse-${parent}`)?.focus();
      return;
    }
    if (await publier(texteReponse, parent)) {
      setTexteReponse('');
      setReponseA(null);
    }
  };

  const supprimer = async (id: string) => {
    if (suppressionPartie.current) return;
    suppressionPartie.current = true;
    setEnSuppression(id);
    setErreur(null);
    try {
      const res = await fetch(`/api/comments?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const donnees = await res.json().catch(() => null);
      if (!res.ok) {
        setErreur(messageErreur(res.status, donnees?.error, 'Le commentaire n’a pas pu être supprimé. Réessayez.'));
        return;
      }
      const mode = donnees?.mode === 'vide' ? 'vide' : 'efface';
      const parentEfface = typeof donnees?.parent_efface === 'string' ? donnees.parent_efface : null;
      setCommentaires((liste) => apresSuppression(liste, id, mode, parentEfface));
      setVisibles((n) => Math.max(0, n - 1));
    } catch {
      setErreur('Erreur réseau. Réessayez dans un instant.');
    } finally {
      suppressionPartie.current = false;
      setEnSuppression(null);
      setAConfirmer(null);
    }
  };

  const reponsesDe = (id: string) => commentaires.filter((c) => c.parent_comment_id === id);
  // Un commentaire vidé ne s'affiche qu'au-dessus de ses réponses : seul, il
  // ne dirait que « Ce commentaire a été supprimé ».
  const racines = commentaires.filter((c) => !c.parent_comment_id && (!c.supprime || reponsesDe(c.id).length > 0));
  const peutSupprimer = (c: CommentaireAffiche) =>
    isSignedIn && !c.supprime && (c.user_id === user?.id || userRole === 'admin');

  const element = (c: CommentaireAffiche, estReponse: boolean) => {
    if (c.supprime) {
      return <p className="text-[14px] italic text-gray-500">Ce commentaire a été supprimé.</p>;
    }
    const repondre = !estReponse && isSignedIn;
    return (
      <>
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <span className="min-w-0 text-[14px] font-semibold text-gray-900 [overflow-wrap:anywhere]">
            {c.user_name || 'Lecteur'}
          </span>
          <span className="whitespace-nowrap text-[13px] text-gray-500">{dateCommentaire(c.created_at)}</span>
        </div>
        <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-gray-800 [overflow-wrap:anywhere]">
          {texteCommentaire(c.content)}
        </p>
        {aConfirmer === c.id ? (
          <div role="group" aria-label="Confirmer la suppression" className="mt-3 rounded-lg bg-gray-50 px-4 py-3">
            <p className="text-[14px] text-gray-800">{typographieFr('Supprimer ce commentaire ?')}</p>
            <div className="mt-1 flex items-center gap-6">
              <button
                type="button"
                onClick={() => supprimer(c.id)}
                disabled={enSuppression !== null}
                className="inline-flex -my-1 min-h-[44px] items-center text-[14px] font-medium text-red-700 hover:text-red-800 disabled:opacity-60"
              >
                {enSuppression === c.id ? 'Suppression…' : 'Supprimer'}
              </button>
              <button
                type="button"
                onClick={() => setAConfirmer(null)}
                disabled={enSuppression !== null}
                className="inline-flex -my-1 min-h-[44px] items-center text-[14px] text-gray-600 hover:text-gray-900 disabled:opacity-60"
              >
                Annuler
              </button>
            </div>
          </div>
        ) : repondre || peutSupprimer(c) ? (
          <div className="mt-2 flex items-center gap-5">
            {repondre ? (
              <button
                type="button"
                onClick={() => {
                  setReponseA(reponseA === c.id ? null : c.id);
                  setTexteReponse('');
                }}
                aria-expanded={reponseA === c.id}
                className={action}
              >
                Répondre
              </button>
            ) : null}
            {peutSupprimer(c) ? (
              <button type="button" onClick={() => setAConfirmer(c.id)} className={action}>
                Supprimer
              </button>
            ) : null}
          </div>
        ) : null}
      </>
    );
  };

  return (
    <section
      id="discussion"
      aria-labelledby="titre-discussion"
      className="mt-10 scroll-mt-[calc(var(--header-height)+1rem)] border-t border-black/8 pt-8"
    >
      {/* Centré sur téléphone comme tout ce qui le suit (invitation à se connecter,
          « Aucun commentaire pour l’instant. ») ; à gauche dès 640 px, comme eux
          (23/12/2026). */}
      <div className="flex items-baseline justify-center gap-4 text-center sm:justify-between sm:text-left">
        <h2 id="titre-discussion" className="text-[20px] font-semibold text-gray-900">
          Discussion
        </h2>
        {visibles > 0 ? <span className="text-[14px] text-gray-500">{nombreDeCommentaires(visibles)}</span> : null}
      </div>

      {erreur ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-[14px] text-red-700">
          {erreur}
        </p>
      ) : null}

      {isLoading ? null : isSignedIn ? (
        <form onSubmit={envoyer} className="mt-4">
          <textarea
            id="champ-commentaire"
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            rows={3}
            maxLength={LONGUEUR_MAX}
            aria-label="Votre commentaire"
            placeholder="Votre commentaire…"
            className="w-full resize-none rounded-lg border border-black/12 p-3.5 text-[16px] placeholder:text-gray-500 focus:border-black/30 focus:outline-hidden"
          />
          <div className="mt-3 flex justify-end">
            <button type="submit" disabled={envoi} className={bouton}>
              {envoi && !reponseA ? 'Publication…' : 'Publier'}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
          {/* La fin de la phrase reste d'un bloc : plus de « cet article. » seul sur
              la deuxième ligne (Android 360, 23/12/2026). */}
          <p className="text-[15px] text-gray-600">{paragrapheFr('Connectez-vous pour commenter cet article.')}</p>
          <Link
            href={connexion}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-black/12 px-5 text-[14px] font-medium text-gray-900 transition-colors hover:bg-gray-50"
          >
            Se connecter
          </Link>
        </div>
      )}

      {chargement ? (
        <p className="mt-6 text-center text-[15px] text-gray-500 sm:text-left">Chargement des commentaires…</p>
      ) : echecChargement ? (
        <div className="mt-6 flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
          <p role="alert" className="text-[15px] text-gray-600">{typographieFr('Les commentaires n’ont pas pu être chargés.')}</p>
          <button
            type="button"
            onClick={reessayer}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-black/12 px-5 text-[14px] font-medium text-gray-900 transition-colors hover:bg-gray-50"
          >
            Réessayer
          </button>
        </div>
      ) : racines.length === 0 ? (
        <p className="mt-6 text-center text-[15px] text-gray-500 sm:text-left">Aucun commentaire pour l’instant.</p>
      ) : (
        <ul className="mt-4">
          {racines.map((c) => (
            <li key={c.id} className="border-t border-black/6 py-5 first:border-t-0">
              {element(c, false)}
              {reponseA === c.id ? (
                <form onSubmit={(e) => envoyerReponse(e, c.id)} className="mt-3">
                  <textarea
                    id={`reponse-${c.id}`}
                    value={texteReponse}
                    onChange={(e) => setTexteReponse(e.target.value)}
                    rows={2}
                    maxLength={LONGUEUR_MAX}
                    aria-label={`Votre réponse à ${c.user_name || 'ce lecteur'}`}
                    placeholder="Votre réponse…"
                    className="w-full resize-none rounded-lg border border-black/12 p-3 text-[16px] placeholder:text-gray-500 focus:border-black/30 focus:outline-hidden"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setReponseA(null);
                        setTexteReponse('');
                      }}
                      className="inline-flex min-h-[44px] items-center rounded-lg px-4 text-[14px] text-gray-600 transition-colors hover:bg-gray-50"
                    >
                      Annuler
                    </button>
                    <button type="submit" disabled={envoi} className={bouton}>
                      {envoi ? 'Publication…' : 'Répondre'}
                    </button>
                  </div>
                </form>
              ) : null}
              {reponsesDe(c.id).map((r) => (
                <div key={r.id} className="mt-4 border-l-2 border-black/8 pl-3 sm:ml-4 sm:pl-5">
                  {element(r, true)}
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}

      {aEncore ? (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={voirPlus}
            disabled={suiteEnCours}
            className="inline-flex min-h-[44px] items-center rounded-full border border-black/12 px-5 text-[14px] font-medium text-gray-800 transition-colors hover:bg-gray-50 disabled:opacity-60"
          >
            {suiteEnCours ? 'Chargement…' : 'Voir plus de commentaires'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
