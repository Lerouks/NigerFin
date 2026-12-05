/**
 * Sentry dans le navigateur, téléchargé seulement chez les lecteurs qui ont
 * accepté les cookies.
 *
 * Jusqu'au 05/12/2026, le SDK partait avec le JavaScript commun de toutes les
 * pages, chez tous les visiteurs, alors qu'il ne démarrait qu'avec ce
 * consentement (étape 9 du site, la vitesse depuis le Niger). Il est désormais
 * chargé à part, une seule fois, et seulement si le lecteur a accepté : les
 * autres ne le téléchargent plus.
 *
 * Les composants du navigateur passent par `signalerErreur` au lieu
 * d'importer `@sentry/nextjs` : un seul import ordinaire suffirait à remettre
 * le SDK dans le paquet commun (garde-fou : src/__tests__/sentry-navigateur.test.ts).
 * Les imports de types, effacés à la compilation, restent permis. Le fichier
 * chargé à part, src/lib/sentry-charge.ts, ne nomme que les fonctions utiles :
 * importer tout `@sentry/nextjs` ajoutait 103 Ko chez ceux qui acceptent.
 */
import type { ErrorEvent, EventHint } from '@sentry/nextjs';
import { hasAcceptedConsent } from '@/lib/consent';

type ModuleSentry = typeof import('./sentry-charge');
type OptionsSignalement = Parameters<ModuleSentry['captureException']>[1];
type ArgumentsTransition = Parameters<ModuleSentry['captureRouterTransitionStart']>;

const PII_KEYS = new Set(['email', 'userId', 'user_id', 'phone', 'phone_number', 'ip', 'ip_address']);

function scrubObject(obj: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (PII_KEYS.has(key)) {
      cleaned[key] = '[redacted]';
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

/**
 * Sec H-4, même nettoyage que côté serveur : retire de chaque erreur envoyée
 * les données personnelles (courriel, adresse IP, identifiants, téléphone).
 */
export function beforeSend(event: ErrorEvent, _hint: EventHint): ErrorEvent | null {
  if (event.user) {
    event.user = {
      ...event.user,
      email: undefined,
      ip_address: undefined,
      username: event.user.id ? '[redacted-uid]' : undefined,
      id: event.user.id ? '[redacted-uid]' : undefined,
    };
  }
  if (event.extra) event.extra = scrubObject(event.extra);
  if (event.tags) event.tags = scrubObject(event.tags) as Record<string, string>;
  if (event.contexts) {
    const contexts: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(event.contexts)) {
      contexts[k] = v && typeof v === 'object' ? scrubObject(v as Record<string, unknown>) : v;
    }
    event.contexts = contexts as ErrorEvent['contexts'];
  }
  if (event.request?.cookies) delete event.request.cookies;
  return event;
}

let chargement: Promise<ModuleSentry | null> | null = null;
let sentry: ModuleSentry | null = null;

/**
 * Télécharge et démarre Sentry une seule fois, si le lecteur a accepté les
 * cookies ; sinon ne télécharge rien et répond null. Un échec du
 * téléchargement (réseau coupé, nouvelle version en ligne) laisse retenter au
 * signalement suivant.
 */
export function demarrerSentry(): Promise<ModuleSentry | null> {
  if (!hasAcceptedConsent()) return Promise.resolve(null);
  if (!chargement) {
    chargement = import('./sentry-charge')
      .then((module) => {
        module.init({
          dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
          tracesSampleRate: 0.1,
          replaysSessionSampleRate: 0.1,
          replaysOnErrorSampleRate: 1.0,
          debug: false,
          beforeSend,
          sendDefaultPii: false,
        });
        sentry = module;
        return module;
      })
      .catch(() => {
        chargement = null;
        return null;
      });
  }
  return chargement;
}

/** Signale une erreur à Sentry, seulement si le lecteur a accepté les cookies. */
export function signalerErreur(erreur: unknown, options?: OptionsSignalement): void {
  void demarrerSentry().then((module) => {
    module?.captureException(erreur, options);
  });
}

/** Relais de `onRouterTransitionStart` (instrumentation-client.ts), actif une fois Sentry démarré. */
export function transitionDeRoute(...args: ArgumentsTransition): void {
  sentry?.captureRouterTransitionStart(...args);
}

/** Pour les tests seulement : oublie le Sentry déjà chargé. */
export function reinitialiserPourTests(): void {
  chargement = null;
  sentry = null;
}
