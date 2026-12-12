'use client';

import { createContext, useContext } from 'react';

/**
 * Vrai quand la page affichée est une page restée ouverte pendant le
 * pré-lancement (pages légales, connexion, désabonnement) et que le lecteur
 * n'est pas reconnu comme admin : la page porte alors son propre habillage
 * (HabillagePreLancement), sans le menu du site. Fixé par HabillageDuSite.
 */
export const ContexteHabillageVisiteur = createContext(false);

export function useHabillageVisiteur(): boolean {
  return useContext(ContexteHabillageVisiteur);
}
