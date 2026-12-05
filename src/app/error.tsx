'use client';

import { useEffect, useRef } from 'react';
import { signalerErreur } from '@/lib/sentry-navigateur';
import { PageErreur } from '@/components/secours/PageErreur';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const reloadedRef = useRef(false);

  useEffect(() => {
    // ChunkLoadError: stale JS after a deploy. Auto-reload once.
    if (
      error.name === 'ChunkLoadError' ||
      error.message?.includes('Loading chunk') ||
      error.message?.includes('Failed to fetch dynamically imported module')
    ) {
      if (!reloadedRef.current) {
        reloadedRef.current = true;
        window.location.reload();
        return;
      }
    }

    signalerErreur(error);
  }, [error]);

  // Maquette A, choisie par Raouf le 02/12/2026 (src/components/secours/PageErreur.tsx).
  return <PageErreur reset={reset} />;
}
