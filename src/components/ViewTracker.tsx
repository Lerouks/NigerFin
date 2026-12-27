'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export function ViewTracker({ articleId }: { articleId?: string }) {
  const pathname = usePathname();
  const { apercu } = useAuth();

  useEffect(() => {
    // Le site lancé en local (`next dev`) lit la base de production : ses
    // visites ne doivent pas gonfler les statistiques réelles.
    if (process.env.NODE_ENV !== 'production') return;
    // L'administration regarde le site comme un lecteur : ce n'est pas une visite.
    if (apercu) return;
    // Debounce - don't track if navigating quickly
    const timeout = setTimeout(() => {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          page_path: pathname,
          article_id: articleId || null,
          referrer: document.referrer || null,
        }),
      }).catch(() => {}); // Never block on tracking
    }, 1000);

    return () => clearTimeout(timeout);
  }, [pathname, articleId, apercu]);

  return null;
}
