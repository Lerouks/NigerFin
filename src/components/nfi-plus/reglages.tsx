'use client';

import { createContext, useContext, useMemo } from 'react';
import { useAuth } from '@/lib/auth-context';
import { reglagesDuDepart } from '@/lib/apercu';
import { lireReglages, type Reglages } from '@/lib/nfi-plus/reglages';

/**
 * Ce que l'administration a changé aux fenêtres et aux murs, tel que la base le
 * garde, posé par le layout (HabillageDuSite). Vide le plus souvent : les
 * réglages d'origine sont dans le code.
 */
const Contexte = createContext<unknown>(null);
export const ReglagesNfiPlus = Contexte.Provider;

/** Les réglages des fenêtres et des murs ; en aperçu, ceux de l'écran de réglage, enregistrés ou non. */
export function useReglages(): Reglages {
  const enLigne = useContext(Contexte);
  const { apercu } = useAuth();
  return useMemo(() => lireReglages((apercu && reglagesDuDepart()) ?? enLigne), [apercu, enLigne]);
}
