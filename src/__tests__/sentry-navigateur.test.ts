/**
 * Sentry dans le navigateur (étape 9 du site, vitesse depuis le Niger,
 * 05/12/2026) : le SDK ne se télécharge que chez les lecteurs qui ont accepté
 * les cookies.
 * 1. Sans consentement, rien n'est chargé ni envoyé ; avec, Sentry démarre une
 *    seule fois, avec les mêmes réglages qu'avant, et reçoit chaque erreur.
 * 2. Garde-fou : aucun fichier du navigateur des pages publiques n'importe
 *    `@sentry/nextjs` autrement que pour ses types, sinon le SDK reviendrait
 *    dans le JavaScript commun de toutes les pages.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock('@sentry/nextjs', () => sentry);

import {
  demarrerSentry,
  reinitialiserPourTests,
  signalerErreur,
  transitionDeRoute,
} from '@/lib/sentry-navigateur';

function consentement(valeur: string | null) {
  vi.stubGlobal('window', {
    localStorage: { getItem: (cle: string) => (cle === 'nfi_cookie_consent' ? valeur : null) },
  });
}

/** Réglages passés au démarrage de Sentry (premier appel de `init`). */
type EvenementNettoye = { user?: Record<string, unknown>; extra?: Record<string, unknown>; request?: { cookies?: unknown } };
function reglages(): Record<string, unknown> & { beforeSend: (e: unknown, h: unknown) => EvenementNettoye } {
  const appel = sentry.init.mock.calls[0];
  if (!appel) throw new Error('Sentry n’a pas démarré');
  return appel[0];
}

/** Laisse se terminer le chargement et les envois en attente. */
async function laisserFinir() {
  await demarrerSentry();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

afterEach(() => {
  vi.unstubAllGlobals();
  reinitialiserPourTests();
  vi.clearAllMocks();
});

describe('Sentry chargé seulement avec le consentement', () => {
  it('sans réponse au bandeau, rien ne se charge ni ne part', async () => {
    consentement(null);
    signalerErreur(new Error('panne'));
    await laisserFinir();
    expect(await demarrerSentry()).toBeNull();
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('cookies refusés : rien ne se charge ni ne part', async () => {
    consentement('rejected');
    signalerErreur(new Error('panne'));
    await laisserFinir();
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('côté serveur (pas de navigateur), rien ne se charge', async () => {
    signalerErreur(new Error('panne'));
    await laisserFinir();
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('cookies acceptés : un seul démarrage, mêmes réglages, chaque erreur transmise', async () => {
    consentement('accepted');
    const erreur = new Error('panne');
    signalerErreur(erreur, { tags: { context: 'auth-get-session' } });
    signalerErreur(erreur);
    await laisserFinir();
    expect(sentry.init).toHaveBeenCalledTimes(1);
    expect(reglages()).toMatchObject({
      tracesSampleRate: 0.1,
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,
      debug: false,
      sendDefaultPii: false,
    });
    expect(typeof reglages().beforeSend).toBe('function');
    expect(sentry.captureException).toHaveBeenCalledTimes(2);
    expect(sentry.captureException).toHaveBeenNthCalledWith(1, erreur, { tags: { context: 'auth-get-session' } });
  });

  it('les changements de page ne sont relayés qu’une fois Sentry démarré', async () => {
    consentement('accepted');
    transitionDeRoute('/finance', 'push');
    expect(sentry.captureRouterTransitionStart).not.toHaveBeenCalled();
    await laisserFinir();
    transitionDeRoute('/niger', 'push');
    expect(sentry.captureRouterTransitionStart).toHaveBeenCalledWith('/niger', 'push');
  });

  it('le nettoyage des données personnelles est gardé', async () => {
    consentement('accepted');
    await laisserFinir();
    const { beforeSend } = reglages();
    const evenement = beforeSend(
      {
        user: { id: 'u1', email: 'lecteur@exemple.ne', ip_address: '1.2.3.4' },
        extra: { email: 'lecteur@exemple.ne', page: '/finance' },
        request: { cookies: { sb: 'x' } },
      },
      {},
    );
    expect(evenement.user).toMatchObject({ id: '[redacted-uid]', email: undefined, ip_address: undefined });
    expect(evenement.extra).toEqual({ email: '[redacted]', page: '/finance' });
    expect(evenement.request?.cookies).toBeUndefined();
  });
});

describe('Garde-fou : pas de Sentry dans le JavaScript commun des pages publiques', () => {
  const racine = process.cwd();
  const IMPORT_ORDINAIRE = /^\s*import\s+(?!type\b)[^;]*?from\s+['"]@sentry\/nextjs['"]/m;

  function fichiers(dossier: string): string[] {
    return readdirSync(dossier).flatMap((nom) => {
      const chemin = join(dossier, nom);
      if (statSync(chemin).isDirectory()) return fichiers(chemin);
      return /\.(ts|tsx)$/.test(nom) ? [chemin] : [];
    });
  }

  it('aucun fichier du navigateur hors de l’admin n’importe @sentry/nextjs', () => {
    const fautifs = fichiers(join(racine, 'src'))
      .map((chemin) => relative(racine, chemin).split(sep).join('/'))
      .filter((rel) => !rel.startsWith('src/__tests__/') && !rel.startsWith('src/app/admin/'))
      .filter((rel) => {
        const texte = readFileSync(join(racine, rel), 'utf8');
        return /^\s*['"]use client['"]/.test(texte) && IMPORT_ORDINAIRE.test(texte);
      });
    expect(fautifs).toEqual([]);
  });

  it('le fichier des fonctions de Sentry ne se charge qu’à part, par sentry-navigateur', () => {
    const fautifs = [...fichiers(join(racine, 'src')), join(racine, 'instrumentation-client.ts')]
      .map((chemin) => relative(racine, chemin).split(sep).join('/'))
      .filter((rel) => !['src/lib/sentry-navigateur.ts', 'src/lib/sentry-charge.ts'].includes(rel))
      .filter((rel) => !rel.startsWith('src/__tests__/'))
      .filter((rel) =>
        /(from\s+|import\s*\(\s*|require\s*\(\s*)['"][^'"]*sentry-charge['"]/.test(readFileSync(join(racine, rel), 'utf8')),
      );
    expect(fautifs).toEqual([]);
    const relais = readFileSync(join(racine, 'src/lib/sentry-navigateur.ts'), 'utf8');
    expect(relais).toMatch(/import\('\.\/sentry-charge'\)/);
    expect(relais).not.toMatch(/^\s*import\s+(?!type\b)[^;]*from\s+['"]\.\/sentry-charge['"]/m);
  });

  it('le démarrage du site dans le navigateur n’importe pas Sentry directement', () => {
    const texte = readFileSync(join(racine, 'instrumentation-client.ts'), 'utf8');
    expect(IMPORT_ORDINAIRE.test(texte)).toBe(false);
  });
});
