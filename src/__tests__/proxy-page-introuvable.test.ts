import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { cspStatique } from '@/lib/politique-securite';

/**
 * « /compte/xyz » n'existe pas : la page introuvable, gardée en cache, est servie
 * à sa place, sans nonce sur ses scripts. Avec la politique à nonce de la
 * section, elle s'affichait mais son menu ne répondait plus (31/12/2026).
 */
const VERS_LA_PAGE = 'x-middleware-request-content-security-policy';

describe('adresse inconnue d’une section sensible, site ouvert', () => {
  let visite: (chemin: string) => Promise<Response>;

  beforeEach(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://essai.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'essai');
    vi.stubGlobal('fetch', async () => Response.json({ prelaunch_enabled: false }));
    vi.resetModules();
    const { proxy } = await import('@/proxy');
    visite = (chemin) => proxy(new NextRequest(`https://nfireport.com${chemin}`, { headers: { host: 'nfireport.com' } }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('reçoit la politique fixe des pages gardées en cache, sans nonce', async () => {
    for (const chemin of ['/compte/xyz', '/connexion/xyz', '/inscription/xyz', '/paiement/xyz', '/auth/xyz', '/newsletter/desabonnement/xyz', '/admin/xyz']) {
      const reponse = await visite(chemin);
      expect(reponse.headers.get('content-security-policy'), chemin).toBe(cspStatique(false));
      expect(reponse.headers.get(VERS_LA_PAGE), chemin).toBeNull();
    }
  });

  it('ne retire le nonce à aucune vraie page', async () => {
    for (const chemin of ['/compte', '/compte/factures', '/connexion', '/connexion/verification', '/inscription', '/paiement', '/newsletter/desabonnement', '/admin/newsletter/abc-123/edit']) {
      const reponse = await visite(chemin);
      expect(reponse.headers.get('content-security-policy'), chemin).toMatch(/'nonce-[^']+' 'strict-dynamic'/);
      expect(reponse.headers.get(VERS_LA_PAGE), chemin).toBe(reponse.headers.get('content-security-policy'));
    }
  });
});
