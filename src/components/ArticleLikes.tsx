'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { nombreFr } from '@/lib/typographie-fr';

interface ArticleLikesProps {
  articleId: string;
  /** La connexion, qui ramène ensuite le lecteur à cet endroit de l'article. */
  connexion: string;
}

interface EtatJaime {
  count: number;
  isLiked: boolean;
}

/**
 * « J'aime » en bas d'un article (version C choisie par Raouf le 04/12/2026).
 * Un lecteur pas connecté qui le touche part se connecter, puis revient ici :
 * le bouton ne reste plus muet.
 */
export function ArticleLikes({ articleId, connexion }: ArticleLikesProps) {
  const { isSignedIn, isLoading } = useAuth();
  const router = useRouter();
  const [etat, setEtat] = useState<EtatJaime>({ count: 0, isLiked: false });
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let annule = false;
    fetch(`/api/likes?article_id=${encodeURIComponent(articleId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!annule) setEtat({ count: data.count || 0, isLiked: Boolean(data.isLiked) });
      })
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, [articleId]);

  const basculer = async () => {
    if (isLoading || envoi) return;
    if (!isSignedIn) {
      router.push(connexion);
      return;
    }
    setEnvoi(true);
    const avant = etat;
    setEtat({ isLiked: !avant.isLiked, count: avant.isLiked ? Math.max(0, avant.count - 1) : avant.count + 1 });
    try {
      const res = await fetch('/api/likes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article_id: articleId }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      setEtat(avant);
    }
    setEnvoi(false);
  };

  const { count, isLiked } = etat;
  return (
    <button
      type="button"
      onClick={basculer}
      aria-pressed={isLiked}
      aria-label={count > 0 ? `J’aime, ${count}` : 'J’aime'}
      className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[14px] font-medium transition-colors min-[360px]:gap-2 min-[360px]:px-4 ${
        isLiked ? 'border-[#111] bg-[#111] text-white' : 'border-black/12 text-gray-800 hover:bg-gray-50'
      }`}
    >
      <Heart className="h-4 w-4" fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
      {count > 0 ? <span className="tabular-nums">{nombreFr(count)}</span> : 'J’aime'}
    </button>
  );
}
