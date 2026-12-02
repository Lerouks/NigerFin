'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

/**
 * Erreur dans la mise en page elle-même : la page remplace tout, en-tête et
 * pied de page compris, sans Tailwind ni polices du site. Même parti que la
 * page d'erreur (maquette A du 02/12/2026) : alignée à gauche, « Page
 * indisponible », une phrase par ligne, sans « 500 » ni promesse.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="fr">
      <body style={{ margin: 0, backgroundColor: '#fafafa', color: '#111', fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif' }}>
        <main style={{ maxWidth: 1280, margin: '0 auto', padding: '80px 16px 96px' }}>
          <h1 style={{ fontSize: 36, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.15, margin: '0 0 12px' }}>Page indisponible</h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, color: '#4b5563', margin: '0 0 24px' }}>
            <span style={{ display: 'block' }}>Elle n’a pas pu s’afficher.</span>
            <span style={{ display: 'block' }}>Réessayez dans un instant.</span>
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{ minHeight: 44, backgroundColor: '#111', color: '#fff', padding: '12px 24px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 500 }}
            >
              Réessayer
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- global error boundary renders outside Next.js context */}
            <a
              href="/"
              style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', color: '#1a1a1a', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}
            >
              Retour à l’accueil →
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
