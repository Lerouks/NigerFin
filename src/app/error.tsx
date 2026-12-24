'use client';

import { useEffect } from 'react';
import { signalerErreur } from '@/lib/sentry-navigateur';
import { PageErreur } from '@/components/secours/PageErreur';

/** Le moment du dernier rechargement automatique, pour cet onglet. */
const CLE_RECHARGEMENT = 'nfi_rechargement_apres_mise_en_ligne';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // ChunkLoadError : du JavaScript périmé après une mise en ligne. On recharge
    // une seule fois par minute. Le repère vit dans sessionStorage : un repère en
    // mémoire (useRef) repart à zéro à chaque rechargement, et un fichier bloqué
    // pour de bon (réseau, bloqueur) faisait recharger la page sans fin (vu en
    // local le 07/12/2026). Sans stockage, on ne recharge pas : la page d'erreur
    // et son bouton restent.
    if (
      error.name === 'ChunkLoadError' ||
      error.message?.includes('Loading chunk') ||
      error.message?.includes('Failed to fetch dynamically imported module')
    ) {
      let recharger = false;
      try {
        const dernier = Number(sessionStorage.getItem(CLE_RECHARGEMENT)) || 0;
        if (Date.now() - dernier > 60_000) {
          sessionStorage.setItem(CLE_RECHARGEMENT, String(Date.now()));
          recharger = true;
        }
      } catch {
        recharger = false;
      }
      if (recharger) {
        window.location.reload();
        return;
      }
    }

    signalerErreur(error);
  }, [error]);

  // Maquette A, choisie par le propriétaire le 02/12/2026 (src/components/secours/PageErreur.tsx).
  return <PageErreur reset={reset} />;
}
