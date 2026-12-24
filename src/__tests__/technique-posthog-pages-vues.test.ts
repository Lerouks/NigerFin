import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Mesure d'audience : le site change de page sans recharger (App Router).
 * Avec capture_pageview: true, PostHog ne comptait que la première page de
 * chaque visite. Avec 'history_change', il compte aussi les pages ouvertes
 * ensuite, et toujours seulement après l'accord du visiteur aux cookies
 * (constat du 23/12/2026).
 */

const posthog = vi.hoisted(() => ({
  init: vi.fn(),
  __loaded: false,
}));

vi.mock('posthog-js', () => ({ default: posthog }));

/** Une fenêtre dont le choix des cookies est `choix`. */
function fenetreAvecChoix(choix: 'accepted' | 'rejected' | null) {
  return {
    localStorage: { getItem: (cle: string) => (cle === 'nfi_cookie_consent' ? choix : null), setItem: () => undefined },
    dispatchEvent: () => true,
  };
}

/** Laisse le chargement différé de PostHog aller au bout. */
const chargementTermine = () => new Promise((fin) => setTimeout(fin, 0));

beforeEach(() => {
  vi.resetModules();
  posthog.init.mockClear();
  process.env.NEXT_PUBLIC_POSTHOG_KEY = 'cle-de-test';
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
});

describe('PostHog compte les pages vues de toute la visite', () => {
  it('après l’accord, compte aussi les pages ouvertes sans rechargement', async () => {
    vi.stubGlobal('window', fenetreAvecChoix('accepted'));
    const { initPostHog } = await import('@/lib/posthog');
    initPostHog();
    await chargementTermine();
    expect(posthog.init).toHaveBeenCalledTimes(1);
    expect(posthog.init.mock.calls[0]?.[0]).toBe('cle-de-test');
    expect(posthog.init.mock.calls[0]?.[1]).toMatchObject({ capture_pageview: 'history_change' });
  });

  it.each([['refusé', 'rejected'], ['pas encore choisi', null]] as const)(
    'cookies %s : PostHog ne démarre pas, aucune page n’est comptée',
    async (_nom, choix) => {
      vi.stubGlobal('window', fenetreAvecChoix(choix));
      const { initPostHog } = await import('@/lib/posthog');
      initPostHog();
      await chargementTermine();
      expect(posthog.init).not.toHaveBeenCalled();
    },
  );
});
