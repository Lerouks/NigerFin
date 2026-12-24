import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Le retour du lecteur après la fenêtre iPay (GET du callback) : il ne fait que
// lire la demande. Avant le 23/12/2026, une annulation ou une erreur menait à
// /pricing, une ancienne adresse, sans aucun message.

let demande: { status: string; billing_cycle: string | null } | null = null;

vi.mock('@/lib/supabase', () => ({
  createServiceClient: vi.fn(() => ({
    from: () => {
      const chaine = {
        select: () => chaine,
        eq: () => chaine,
        single: async () => ({ data: demande, error: demande ? null : { code: 'PGRST116' } }),
      };
      return chaine;
    },
  })),
  createServerSupabaseClient: vi.fn(async () => null),
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/config', () => ({ SITE_URL: 'https://nfireport.com' }));

const revenir = (ref?: string) =>
  new NextRequest(new Request(`http://localhost/api/ipaymoney/callback${ref ? `?ref=${ref}` : ''}`));

beforeEach(() => {
  demande = null;
});

describe('GET /api/ipaymoney/callback (retour du lecteur)', () => {
  it('sans référence : la page de paiement dit que le paiement a été annulé', async () => {
    const { GET } = await import('@/app/api/ipaymoney/callback/route');
    const res = await GET(revenir());
    expect(res.headers.get('location')).toBe('https://nfireport.com/paiement?paiement=annule');
  });

  it('demande introuvable : la page de paiement le dit', async () => {
    const { GET } = await import('@/app/api/ipaymoney/callback/route');
    const res = await GET(revenir('NFI-1'));
    expect(res.headers.get('location')).toBe('https://nfireport.com/paiement?paiement=erreur');
  });

  it('demande validée : « Mon compte » avec l’avis du paiement reçu', async () => {
    demande = { status: 'verified', billing_cycle: 'yearly' };
    const { GET } = await import('@/app/api/ipaymoney/callback/route');
    expect((await GET(revenir('NFI-1'))).headers.get('location')).toBe('https://nfireport.com/compte?checkout=success');
  });

  it('demande refusée : la page de paiement, sur la même durée, dit qu’il n’a pas abouti', async () => {
    demande = { status: 'rejected', billing_cycle: 'quarterly' };
    const { GET } = await import('@/app/api/ipaymoney/callback/route');
    expect((await GET(revenir('NFI-1'))).headers.get('location')).toBe('https://nfireport.com/paiement?paiement=echec&cycle=quarterly');
  });

  it('demande encore en attente : « Mon compte », qui attend la confirmation', async () => {
    demande = { status: 'pending', billing_cycle: 'monthly' };
    const { GET } = await import('@/app/api/ipaymoney/callback/route');
    expect((await GET(revenir('NFI-1'))).headers.get('location')).toBe('https://nfireport.com/compte?checkout=pending&ref=NFI-1');
  });
});
