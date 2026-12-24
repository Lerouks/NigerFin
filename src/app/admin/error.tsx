'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { signalerErreur } from '@/lib/sentry-navigateur';
import { paragrapheFr } from '@/lib/typographie-fr';

const PHRASE_ERREUR = paragrapheFr('Cette page de l’admin a rencontré une erreur.');
const PHRASE_SUITE = paragrapheFr('Réessayez, ou revenez au Cockpit.');

/**
 * Erreur dans une page de l'admin.
 *
 * Avant le 23/12/2026, la page affichait un « 500 » géant en filigrane (le code
 * n'est pas forcément 500), renvoyait vers l'accueil du site public et disait
 * qu'une équipe avait été prévenue : il n'y a pas d'équipe. Elle n'affirme
 * plus rien sur le signalement : une erreur du serveur part dans Sentry, mais
 * une erreur du navigateur n'y part qu'avec l'accord aux cookies. La référence
 * (digest), quand Next.js en donne une, permet de retrouver l'erreur du serveur.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    signalerErreur(error);
  }, [error]);

  return (
    <div className="min-h-[70vh] bg-background flex items-center justify-center">
      <div className="text-center px-5 max-w-md">
        <h1 className="text-2xl md:text-3xl font-bold mb-4">Erreur dans l’admin</h1>
        <p className="text-gray-500 text-[15px] leading-relaxed">{PHRASE_ERREUR}</p>
        <p className="text-gray-500 text-[15px] leading-relaxed">{PHRASE_SUITE}</p>
        {error.digest && (
          <p className="text-gray-500 text-[13px] mt-4">
            Référence de l’erreur&nbsp;: <span className="font-mono break-all">{error.digest}</span>
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 min-h-11 bg-[#111] text-white px-7 py-3 rounded-full hover:bg-[#333] transition-colors text-[14px]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Réessayer
          </button>
          <Link
            href="/admin"
            className="inline-flex items-center justify-center gap-2 min-h-11 border border-black/10 px-7 py-3 rounded-full hover:bg-black/5 transition-colors text-[14px]"
          >
            Retour au Cockpit
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
