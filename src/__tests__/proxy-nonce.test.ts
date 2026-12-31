import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';

/**
 * Le nonce doit arriver à la page par la requête (31/12/2026) : posé seulement
 * sur la réponse, il laissait la connexion, le compte et le paiement sans un
 * seul script autorisé dès que l'hébergeur ne le recopiait plus.
 */
const VERS_LA_PAGE = 'x-middleware-request-content-security-policy';
const nonceDe = (politique: string | null) => /'nonce-([^']+)'/.exec(politique ?? '')?.[1] ?? null;
const visite = (chemin: string, entetes: Record<string, string> = {}) =>
  proxy(new NextRequest(`https://nfireport.com${chemin}`, { headers: { host: 'nfireport.com', ...entetes } }));

describe('nonce transmis à la page', () => {
  beforeEach(() => {
    // Sans base, le site se croit en pré-lancement : aucun appel réseau.
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
  });

  it('donne à la page de connexion le même nonce que le navigateur, neuf à chaque visite', async () => {
    const vus = new Set<string>();
    for (const chemin of ['/connexion', '/connexion/nouveau-mot-de-passe', '/connexion']) {
      const reponse = await visite(chemin);
      const nonce = nonceDe(reponse.headers.get('content-security-policy'));
      expect(nonce, chemin).toBeTruthy();
      expect(nonceDe(reponse.headers.get(VERS_LA_PAGE)), chemin).toBe(nonce);
      vus.add(nonce!);
    }
    expect(vus.size).toBe(3);
  });

  it('n’en donne pas à la page d’attente ni aux pages gardées en cache', async () => {
    for (const chemin of ['/compte', '/', '/cgv']) {
      const reponse = await visite(chemin);
      expect(nonceDe(reponse.headers.get('content-security-policy')), chemin).toBeNull();
      expect(reponse.headers.get(VERS_LA_PAGE), chemin).toBeNull();
    }
  });

  it('écarte celui qu’un visiteur enverrait lui-même', async () => {
    const faux = { 'content-security-policy': "script-src 'nonce-faux'", 'content-security-policy-report-only': "script-src 'nonce-faux'" };
    const publique = await visite('/cgv', faux);
    expect(publique.headers.get('x-middleware-override-headers') ?? '').not.toContain('content-security-policy');
    expect(publique.headers.get(VERS_LA_PAGE)).toBeNull();
    const connexion = await visite('/connexion', faux);
    expect(connexion.headers.get(VERS_LA_PAGE)).not.toContain('faux');
    expect(connexion.headers.get('x-middleware-override-headers')).not.toContain('report-only');
  });
});
