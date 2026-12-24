import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Chaque lecteur, la bonne proposition (07/12/2026, « il faut que tu penses à
 * tout », le propriétaire).
 *
 * - Un lecteur connecté inscrit l'adresse de son compte d'un clic : elle
 *   passe par le compte, jamais par le formulaire public.
 * - Toute autre adresse passe par le formulaire public.
 * - Un désabonnement fait sur cet appareil efface « déjà inscrit » et le note :
 *   l'accueil repropose le formulaire, la fenêtre ne relance plus.
 *
 * Rien ne part ici : les appels au site sont simulés.
 */

import {
  desinscritIci,
  isNewsletterSubscribed,
  markNewsletterSubscribed,
  markNewsletterUnsubscribed,
} from '@/lib/newsletter/appareil';
import { inscrire, MESSAGES_ECHEC } from '@/lib/newsletter/inscription';

function faireStockage(): Storage {
  const valeurs = new Map<string, string>();
  return {
    get length() {
      return valeurs.size;
    },
    clear: () => valeurs.clear(),
    getItem: (cle: string) => valeurs.get(cle) ?? null,
    key: (i: number) => [...valeurs.keys()][i] ?? null,
    removeItem: (cle: string) => void valeurs.delete(cle),
    setItem: (cle: string, valeur: string) => void valeurs.set(cle, String(valeur)),
  };
}

type Appel = { url: string; methode: string; corps: unknown };
let appels: Appel[] = [];

/** Le site simulé : une réponse par route, et la trace de chaque appel. */
function simulerLeSite(reponses: Record<string, () => Response>) {
  appels = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      appels.push({ url, methode: init?.method ?? 'GET', corps: init?.body ? JSON.parse(String(init.body)) : null });
      const reponse = reponses[url];
      if (!reponse) throw new Error(`appel inattendu : ${url}`);
      return reponse();
    }),
  );
}

const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: faireStockage() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ce que cet appareil retient', () => {
  it('une inscription, puis un désabonnement, puis un retour', () => {
    expect(isNewsletterSubscribed()).toBe(false);
    expect(desinscritIci()).toBe(false);

    markNewsletterSubscribed();
    expect(isNewsletterSubscribed()).toBe(true);
    expect(desinscritIci()).toBe(false);

    markNewsletterUnsubscribed();
    expect(isNewsletterSubscribed()).toBe(false);
    expect(desinscritIci()).toBe(true);

    markNewsletterSubscribed();
    expect(isNewsletterSubscribed()).toBe(true);
    expect(desinscritIci()).toBe(false);
  });

  it('un stockage bloqué ne casse rien', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('stockage bloqué');
      },
    });
    expect(() => markNewsletterSubscribed()).not.toThrow();
    expect(() => markNewsletterUnsubscribed()).not.toThrow();
    expect(isNewsletterSubscribed()).toBe(false);
    expect(desinscritIci()).toBe(false);
  });
});

describe('le lecteur connecté inscrit son adresse d’un clic', () => {
  it('l’adresse du compte passe par le compte, même écrite autrement', async () => {
    simulerLeSite({ '/api/user/newsletter': () => json({ recoit: true, bloquee: false }) });

    const issue = await inscrire(' Lecteur@Exemple.Test ', 'popup_scroll', null, 'lecteur@exemple.test');

    expect(issue).toBe('inscrit');
    expect(appels).toEqual([{ url: '/api/user/newsletter', methode: 'PUT', corps: { recevoir: true } }]);
  });

  it('une autre adresse passe par le formulaire public, avec le contrôle anti-robots', async () => {
    simulerLeSite({ '/api/newsletter': () => json({ isNew: true, reactivated: false }) });

    const issue = await inscrire('ami@exemple.test', 'form_home', 'jeton', 'lecteur@exemple.test');

    expect(issue).toBe('inscrit');
    expect(appels).toEqual([
      { url: '/api/newsletter', methode: 'POST', corps: { email: 'ami@exemple.test', source: 'form_home', captchaToken: 'jeton' } },
    ]);
  });

  it('sans compte connecté, toujours le formulaire public', async () => {
    simulerLeSite({ '/api/newsletter': () => json({ isNew: false, reactivated: false }) });

    expect(await inscrire('visiteur@exemple.test', 'popup_scroll', 'jeton', null)).toBe('deja-inscrit');
    expect(appels.map((a) => a.url)).toEqual(['/api/newsletter']);
  });

  it('une session expirée retombe sur le formulaire public', async () => {
    simulerLeSite({
      '/api/user/newsletter': () => json({ error: 'Non authentifié' }, 401),
      '/api/newsletter': () => json({ isNew: true, reactivated: false }),
    });

    expect(await inscrire('lecteur@exemple.test', 'form_home', 'jeton', 'lecteur@exemple.test')).toBe('inscrit');
    expect(appels.map((a) => a.url)).toEqual(['/api/user/newsletter', '/api/newsletter']);
  });

  it('une adresse bloquée (rebond, plainte) le dit, avec les mots de « Mon compte »', async () => {
    simulerLeSite({ '/api/user/newsletter': () => json({ recoit: false, bloquee: true }) });

    expect(await inscrire('lecteur@exemple.test', 'form_home', null, 'lecteur@exemple.test')).toBe('adresse-bloquee');
    expect(MESSAGES_ECHEC['adresse-bloquee']).toBe(
      'L’envoi vers cette adresse ne peut pas être rétabli d’ici. Écrivez-nous à contact@nfireport.com.',
    );
  });

  it('trop de changements ou une panne : un message, aucune inscription annoncée', async () => {
    simulerLeSite({ '/api/user/newsletter': () => json({ error: 'Trop' }, 429) });
    expect(await inscrire('lecteur@exemple.test', 'form_home', null, 'lecteur@exemple.test')).toBe('trop-de-tentatives');

    simulerLeSite({ '/api/user/newsletter': () => json({ error: 'Panne' }, 500) });
    expect(await inscrire('lecteur@exemple.test', 'form_home', null, 'lecteur@exemple.test')).toBe('erreur');
  });
});
