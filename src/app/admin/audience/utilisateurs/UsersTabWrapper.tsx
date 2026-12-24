'use client';

import { Suspense, useCallback } from 'react';
import { UsersTab } from '../../UsersTab';

export function UsersTabWrapper() {
  const handleStatsRefresh = useCallback(() => {
    // Le tableau de bord global se rafraîchit seul (relecture régulière de
    // /api/admin/overview). Le rappel reste pour les actions de UsersTab qui
    // l'appellent après une écriture.
  }, []);

  // UsersTab lit « ?user= » dans l'adresse (lien vers la fiche d'un compte).
  // L'admin est rendu à chaque requête (layout en force-dynamic) : la limite
  // Suspense ne suspend jamais, elle protège seulement la construction du site
  // si la page devenait statique un jour.
  return (
    <Suspense fallback={null}>
      <UsersTab onStatsRefresh={handleStatsRefresh} />
    </Suspense>
  );
}
