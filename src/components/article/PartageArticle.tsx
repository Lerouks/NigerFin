'use client';

import { useState, useSyncExternalStore } from 'react';
import { Check, Link2, Share } from 'lucide-react';
import { Facebook } from '@/components/icons/social';
import { ArticleLikes } from '@/components/ArticleLikes';

// Partage et « J'aime » en bas d'un article : la version C choisie par le propriétaire le
// 04/12/2026. WhatsApp et Facebook à un toucher avec leurs vrais logos ; X et
// LinkedIn retirés (NFI n'y a pas de compte). Sur téléphone, le rond « autres
// applications » ouvre le menu de partage du téléphone ; là où ce menu
// n'existe pas (navigateurs intégrés de Facebook ou d'Instagram sur Android),
// il est remplacé par « Copier le lien ».

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/** Copie un texte, avec l'ancienne méthode quand le presse-papiers moderne manque. */
async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    // Navigateur intégré ou page non sécurisée : on tente l'ancienne méthode.
  }
  try {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand('copy');
    zone.remove();
    return ok;
  } catch {
    return false;
  }
}

const sansAbonnement = () => () => {};

/** Le menu de partage du téléphone existe-t-il ? Lu après l'hydratation. */
function usePartageNatif() {
  return useSyncExternalStore(
    sansAbonnement,
    () => typeof navigator.share === 'function',
    () => false,
  );
}

interface PartageArticleProps {
  articleId: string;
  titre: string;
  /** L'adresse publique de l'article, sans paramètres ni ancre. */
  url: string;
  /** La connexion pour « J'aime », qui ramène ici. */
  connexion: string;
}

const rond =
  'h-11 w-11 shrink-0 items-center justify-center rounded-full border border-black/10 text-gray-800 transition-colors hover:bg-gray-50';

export function PartageArticle({ articleId, titre, url, connexion }: PartageArticleProps) {
  const natif = usePartageNatif();
  const [copie, setCopie] = useState(false);

  // « Lien copié » seulement si le lien l'est vraiment ; sinon on le montre
  // pour que le lecteur le copie lui-même.
  const copier = async () => {
    if (await copierTexte(url)) {
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } else {
      window.prompt('Copiez le lien de l’article :', url);
    }
  };

  const partager = async () => {
    try {
      await navigator.share({ title: titre, url });
    } catch (erreur) {
      if ((erreur as Error)?.name !== 'AbortError') void copier();
    }
  };

  return (
    <div
      id="reactions"
      className="mt-6 flex flex-wrap scroll-mt-[calc(var(--header-height)+1rem)] items-center justify-between gap-2 border-t border-black/6 pt-6 min-[360px]:gap-3"
    >
      <div className="flex items-center gap-1.5 min-[360px]:gap-2">
        {/* Le mot « Partager » à partir de 640 px seulement : affiché dès 400 px, il
            poussait « J’aime » seul sur une deuxième ligne sur iPhone 17 (402 px),
            quand les autres téléphones gardaient tout sur une ligne (23/12/2026). */}
        <span className="mr-1 hidden text-[14px] text-gray-500 sm:inline">Partager</span>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${titre} ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Partager sur WhatsApp"
          className={`inline-flex ${rond}`}
        >
          <WhatsAppIcon className="h-[18px] w-[18px] text-[#25D366]" />
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Partager sur Facebook"
          className={`inline-flex ${rond}`}
        >
          <Facebook className="h-[18px] w-[18px] text-[#1877F2]" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={copier}
          aria-label={copie ? 'Lien copié' : 'Copier le lien'}
          className={`${natif ? 'hidden sm:inline-flex' : 'inline-flex'} ${rond}`}
        >
          {copie ? <Check className="h-[18px] w-[18px]" aria-hidden="true" /> : <Link2 className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>
        {natif ? (
          <button
            type="button"
            onClick={partager}
            aria-label="Partager avec une autre application"
            className={`inline-flex sm:hidden ${rond}`}
          >
            <Share className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        ) : null}
        <span className="sr-only" aria-live="polite">
          {copie ? 'Lien copié' : ''}
        </span>
      </div>
      <ArticleLikes articleId={articleId} connexion={connexion} />
    </div>
  );
}
