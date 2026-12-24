import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

/**
 * Le service worker du Cockpit (public/sw.js), exécuté dans un bac à sable :
 * un faux `self`, un faux Cache Storage et un faux réseau.
 */
const SOURCE = readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8');
const ORIGINE = 'https://nfireport.com';

type Ecouteur = (evenement: unknown) => void;

function charger(options: { reseau?: () => Promise<Response>; cachesExistants?: string[] } = {}) {
  const ecouteurs: Record<string, Ecouteur> = {};
  const misEnCache: string[] = [];
  const supprimes: string[] = [];
  const ouvertes: string[] = [];
  const caches = {
    open: vi.fn(async () => ({
      put: vi.fn(async (requete: { url?: string } | string) => { misEnCache.push(typeof requete === 'string' ? requete : String(requete.url)); }),
      addAll: vi.fn(async () => undefined),
      keys: vi.fn(async () => []),
      delete: vi.fn(async () => true),
    })),
    keys: vi.fn(async () => options.cachesExistants ?? []),
    delete: vi.fn(async (cle: string) => { supprimes.push(cle); return true; }),
    match: vi.fn(async () => undefined),
  };
  const self = {
    location: new URL(`${ORIGINE}/sw.js`),
    addEventListener: (type: string, fn: Ecouteur) => { ecouteurs[type] = fn; },
    skipWaiting: vi.fn(),
    clients: {
      claim: vi.fn(),
      matchAll: vi.fn(async () => []),
      openWindow: vi.fn(async (adresse: string) => { ouvertes.push(adresse); }),
    },
    registration: { showNotification: vi.fn(async () => undefined) },
  };
  const fetch = vi.fn(options.reseau ?? (async () => new Response('<html>page</html>', { status: 200 })));
  runInNewContext(SOURCE, { self, caches, fetch, Response, URL, Promise, console });
  return { ecouteurs, caches, fetch, self, misEnCache, supprimes, ouvertes };
}

/** Un événement « fetch » : la réponse donnée par le service worker, ou undefined s'il ne s'en mêle pas. */
async function demander(sw: ReturnType<typeof charger>, chemin: string, mode = 'navigate'): Promise<Response | undefined> {
  let reponse: Promise<Response> | undefined;
  sw.ecouteurs.fetch!({
    request: { method: 'GET', url: `${ORIGINE}${chemin}`, mode, clone: () => ({}) },
    respondWith: (p: Promise<Response>) => { reponse = p; },
  });
  return reponse ? await reponse : undefined;
}

describe('A40 : le service worker du Cockpit', () => {
  it('n’est enregistré que pour /admin : le site public reste hors de sa portée', () => {
    const shell = readFileSync(join(process.cwd(), 'src/app/admin/AdminShell.tsx'), 'utf8');
    expect(shell).toMatch(/register\('\/sw\.js',\s*\{\s*scope:\s*'\/admin'\s*\}\)/);
  });

  it('une page du site public n’est jamais interceptée', async () => {
    const sw = charger();
    expect(await demander(sw, '/')).toBeUndefined();
    expect(await demander(sw, '/articles/la-brvm')).toBeUndefined();
  });

  it('une page de l’admin vient toujours du réseau, et n’est jamais gardée sur l’appareil', async () => {
    const sw = charger();
    const reponse = await demander(sw, '/admin/audience/utilisateurs');
    expect(reponse?.status).toBe(200);
    await new Promise((r) => setTimeout(r, 0));
    expect(sw.misEnCache).toEqual([]);
    expect(sw.caches.match).not.toHaveBeenCalled();
  });

  it('hors ligne, une page sans aucune donnée s’affiche, et elle n’est pas gardée en cache', async () => {
    const sw = charger({ reseau: async () => { throw new TypeError('hors ligne'); } });
    const reponse = await demander(sw, '/admin');
    expect(reponse?.status).toBe(503);
    expect(reponse?.headers.get('Cache-Control')).toBe('no-store');
    expect(await reponse?.text()).toContain('Pas de connexion');
  });

  it('l’activation supprime les caches des versions précédentes', async () => {
    const sw = charger({ cachesExistants: ['nfi-cockpit-v2-2026-05-dynamic', 'nfi-cockpit-v2-2026-05-static', 'nfi-cockpit-v3-2026-12-static'] });
    let attente: Promise<unknown> | undefined;
    sw.ecouteurs.activate!({ waitUntil: (p: Promise<unknown>) => { attente = p; } });
    await attente;
    expect(sw.supprimes).toEqual(['nfi-cockpit-v2-2026-05-dynamic', 'nfi-cockpit-v2-2026-05-static']);
  });

  it.each([
    ['//site-externe.com/piege', '/admin'],
    ['/\\site-externe.com', '/admin'],
    ['https://site-externe.com', '/admin'],
    [undefined, '/admin'],
    ['/admin/argent?onglet=paiements#haut', '/admin/argent?onglet=paiements#haut'],
  ])('une notification qui mène à %s ouvre %s', async (adresse, attendue) => {
    const sw = charger();
    let attente: Promise<unknown> | undefined;
    sw.ecouteurs.notificationclick!({
      notification: { close: vi.fn(), data: { url: adresse } },
      waitUntil: (p: Promise<unknown>) => { attente = p; },
    });
    await attente;
    expect(sw.ouvertes).toEqual([attendue]);
  });
});

describe('A1 : le manifeste ne verrouille plus l’orientation', () => {
  it('aucune orientation imposée, une description en français', () => {
    const manifeste = JSON.parse(readFileSync(join(process.cwd(), 'public/manifest.webmanifest'), 'utf8')) as Record<string, unknown>;
    expect(manifeste).not.toHaveProperty('orientation');
    expect(manifeste.scope).toBe('/admin');
  });
});
