import type { PostHog } from 'posthog-js';
import { hasAcceptedConsent } from './consent';

let initialized = false;

/**
 * PostHog n'est téléchargé qu'après l'accord du visiteur (audit du
 * 04/12/2026) : importé d'office, il coûtait 122 Ko à chaque visiteur, même à
 * celui qui refuse, et un téléchargement coupé par une connexion faible
 * pouvait remplacer la page par « Page indisponible ». Un échec de chargement
 * est ignoré : la mesure d'audience ne doit jamais gêner la lecture.
 */
let chargement: Promise<PostHog | null> | null = null;

function chargerPostHog(): Promise<PostHog | null> {
  chargement ??= import('posthog-js')
    .then((module) => module.default)
    .catch(() => {
      chargement = null;
      return null;
    });
  return chargement;
}

/** PostHog s'il est déjà chargé et démarré, sinon rien (sans le télécharger). */
async function posthogDemarre(): Promise<PostHog | null> {
  if (!chargement) return null;
  const posthog = await chargement;
  return posthog?.__loaded ? posthog : null;
}

/**
 * Initialise PostHog **uniquement** si l'utilisateur a donné son
 * consentement RGPD. Peut être rappelée à tout moment, elle est idempotente.
 *
 * Active les feature flags via `bootstrap` pour qu'ils soient disponibles
 * dès le chargement de la page (sans flash de contenu non-flaggé).
 */
export function initPostHog() {
  if (initialized) return;
  if (typeof window === 'undefined') return;
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  if (!hasAcceptedConsent()) return;
  const cle = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  initialized = true;

  void chargerPostHog().then((posthog) => {
    if (!posthog) {
      initialized = false;
      return;
    }
    posthog.init(cle, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com',
      // Le site change de page sans recharger (App Router) : avec « true »,
      // seule la première page de chaque visite était comptée. Avec
      // « history_change », PostHog compte aussi chaque page ouverte ensuite
      // quand l'adresse change de chemin, toujours après l'accord du visiteur
      // seulement, puisque PostHog n'est chargé qu'à ce moment (constat du
      // 23/12/2026).
      capture_pageview: 'history_change',
      capture_pageleave: true,
      persistence: 'localStorage+cookie',
      loaded: (ph) => {
        // Force le rechargement des flags après chaque init (utile si l'utilisateur
        // s'authentifie après avoir consenti).
        ph.reloadFeatureFlags();
      },
    });
  });
}

/**
 * Identifie l'utilisateur connecté auprès de PostHog pour permettre le
 * targeting des feature flags (par rôle, email, etc.).
 * No-op si PostHog n'est pas chargé.
 */
export function identifyPostHogUser(
  userId: string,
  properties?: { email?: string | null; role?: string | null }
): void {
  if (typeof window === 'undefined') return;
  void posthogDemarre().then((posthog) => {
    if (!posthog) return;
    posthog.identify(userId, {
      email: properties?.email ?? undefined,
      role: properties?.role ?? undefined,
    });
    posthog.reloadFeatureFlags();
  });
}

/**
 * Réinitialise l'identité PostHog (à appeler à la déconnexion).
 */
export function resetPostHogIdentity(): void {
  if (typeof window === 'undefined') return;
  void posthogDemarre().then((posthog) => posthog?.reset());
}

/** Arrête PostHog tout de suite quand le visiteur retire son accord (sans le télécharger s'il ne l'est pas). */
export function arreterPostHog(): void {
  if (typeof window === 'undefined') return;
  void posthogDemarre().then((posthog) => {
    if (!posthog) return;
    posthog.opt_out_capturing();
    posthog.reset();
  });
}
