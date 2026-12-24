'use client';

import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { EnTetePage } from '@/components/page/EnTetePage';
import { ListeRubriques } from './ListeRubriques';

/**
 * Page d'erreur (maquette A, 02/12/2026) : « Réessayer », puis les rubriques.
 * En-tête centré comme la 404 depuis le 04/12/2026 (choix du propriétaire).
 * Elle ne lit rien en base, pour s'afficher même quand la base ne répond pas.
 * Plus de « 500 » ni de promesse (« notre équipe travaille à résoudre le
 * problème ») : Sentry n'est prévenu que si le lecteur a accepté les cookies.
 */
export function PageErreur({ reset }: { reset: () => void }) {
  return (
    <div className="min-h-[70vh] bg-background">
      <EnTetePage centre titre="Page indisponible" phrase={['Elle n\'a pas pu s\'afficher.', 'Réessayez dans un instant.']}>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#111] px-6 py-3 text-[14px] font-medium text-white hover:bg-[#333] transition-colors"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Réessayer
          </button>
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-[#1a1a1a] underline-offset-4 hover:underline">
            Retour à l’accueil <span aria-hidden="true">→</span>
          </Link>
        </div>
      </EnTetePage>
      <ListeRubriques />
    </div>
  );
}
