'use client';

import { useEffect, useRef } from 'react';

/**
 * Turnstile, le contrôle anti-robots de Cloudflare (décision du propriétaire,
 * 26/11/2026). Gratuit, il reste invisible pour presque tout le monde et ne
 * pose une question qu'en cas de doute.
 *
 * Il ne s'active que si la clé du site (NEXT_PUBLIC_TURNSTILE_SITE_KEY) existe :
 * sans elle, le composant ne dessine rien et les formulaires marchent comme
 * avant. Chaque jeton ne sert qu'une fois : après un envoi, le formulaire
 * redemande un jeton en changeant `tour`.
 */

const CLE_DU_SITE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export const turnstileActif = CLE_DU_SITE.length > 0;

/** Ce que lit le lecteur qui envoie un formulaire avant la fin du contrôle anti-robots. */
export const PAS_PRET = 'La vérification anti-robots n’est pas encore prête. Patientez une seconde, puis réessayez.';

/**
 * Le format « flexible » de Cloudflare fait au moins 300 px de large. Dans un
 * bloc plus étroit (petits téléphones, cartes à marges), la case débordait et
 * la page bougeait de gauche à droite (relevé en production le 03/12/2026) :
 * le format compact, 150 px de large, tient partout. Largeur inconnue (bloc
 * masqué, mesure à 0) : on garde le format flexible, comme avant.
 */
const LARGEUR_MIN_FLEXIBLE = 300;

export function formatDeLaCase(largeur: number): 'flexible' | 'compact' {
  return largeur > 0 && largeur < LARGEUR_MIN_FLEXIBLE ? 'compact' : 'flexible';
}

/** Largeur que prendra la case. Vide, le conteneur est masqué : il est
 * affiché le temps de la mesure, trop court pour que l'écran le dessine. */
export function largeurDuConteneur(element: HTMLElement): number {
  const avant = element.style.display;
  element.style.display = 'block';
  const largeur = element.getBoundingClientRect().width;
  element.style.display = avant;
  return largeur;
}

interface ApiTurnstile {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: ApiTurnstile;
  }
}

let chargement: Promise<ApiTurnstile> | null = null;

function chargerTurnstile(): Promise<ApiTurnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (chargement) return chargement;
  chargement = new Promise<ApiTurnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile absent')));
    script.onerror = () => {
      chargement = null;
      reject(new Error('turnstile injoignable'));
    };
    document.head.appendChild(script);
  });
  return chargement;
}

export function Turnstile({ onJeton, tour = 0, action }: {
  /** Reçoit le jeton, ou null quand il expire ou qu'il faut en redemander un. */
  onJeton: (jeton: string | null) => void;
  /** Change après chaque envoi : le jeton déjà utilisé est remplacé. */
  tour?: number;
  /** Le nom du formulaire, visible dans les statistiques de Cloudflare. */
  action?: string;
}) {
  const conteneur = useRef<HTMLDivElement>(null);
  const idWidget = useRef<string | null>(null);
  const rappel = useRef(onJeton);

  useEffect(() => {
    rappel.current = onJeton;
  }, [onJeton]);

  useEffect(() => {
    if (!turnstileActif || !conteneur.current) return;
    let annule = false;
    chargerTurnstile()
      .then((api) => {
        if (annule || !conteneur.current || idWidget.current) return;
        idWidget.current = api.render(conteneur.current, {
          sitekey: CLE_DU_SITE,
          action,
          language: 'fr',
          appearance: 'interaction-only',
          size: formatDeLaCase(largeurDuConteneur(conteneur.current)),
          callback: (jeton: string) => rappel.current(jeton),
          'expired-callback': () => rappel.current(null),
          'error-callback': () => rappel.current(null),
        });
      })
      .catch(() => rappel.current(null));
    return () => {
      annule = true;
      if (idWidget.current && window.turnstile) window.turnstile.remove(idWidget.current);
      idWidget.current = null;
    };
  }, [action]);

  useEffect(() => {
    if (!tour || !idWidget.current || !window.turnstile) return;
    rappel.current(null);
    window.turnstile.reset(idWidget.current);
  }, [tour]);

  if (!turnstileActif) return null;
  return <div ref={conteneur} className="min-h-0 [&:empty]:hidden" />;
}
