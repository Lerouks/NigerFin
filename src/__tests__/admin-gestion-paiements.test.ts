import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: vi.fn(async () => ({ id: 'mail-1' })) }));
vi.mock('@/lib/emails/overrides', () => ({ applyOverridesTo: vi.fn(async (_cle: string, mail: unknown) => mail) }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn(), sessionVerifiee: vi.fn(async () => true) }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));

import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { listerVentesACertifier } from '@/lib/factures/certifiee';
import { requete } from './helpers/routes-factices';
import { baseFactice, type Ligne } from './admin-gestion-base-factice';

/**
 * Les Paiements de l'admin (constats A4 et A17 du 23/12/2026) : la liste se
 * lit par pages avec son vrai total et dit quelles ventes ont déjà leur
 * facture certifiée ; la file « À certifier » lit toutes les ventes, même
 * au-delà de 500 ou de 1 000.
 */

beforeEach(() => {
  vi.clearAllMocks();
});

describe('la liste des paiements (/api/payment/list)', () => {
  function connecter(service: ReturnType<typeof baseFactice>) {
    const session = baseFactice({ user_profiles: [{ id: 'admin-1', role: 'admin' }] });
    const client = Object.assign(session.service, {
      auth: { getUser: async () => ({ data: { user: { id: 'admin-1' } } }) },
    });
    vi.mocked(createServerSupabaseClient).mockResolvedValue(client as never);
    vi.mocked(createServiceClient).mockReturnValue(service.service as never);
  }

  const demande = (id: string, statut: string, creation: string): Ligne => ({
    id,
    status: statut,
    created_at: creation,
    amount: 5000,
    transaction_number: `NFI-${id}`,
  });

  it('dit pour chaque vente validée si sa facture certifiée est déjà déposée', async () => {
    const service = baseFactice({
      payment_requests: [
        demande('a-avec-facture', 'verified', '2026-12-10T09:00:00.000Z'),
        demande('b-sans-facture', 'verified', '2026-12-11T09:00:00.000Z'),
        // Même seconde que la précédente : l'identifiant départage.
        demande('c-sans-facture', 'verified', '2026-12-11T09:00:00.000Z'),
        demande('d-en-attente', 'pending', '2026-12-12T09:00:00.000Z'),
      ],
      invoices: [{ id: 'facture-1', payment_request_id: 'a-avec-facture' }],
    });
    connecter(service);
    const { GET } = await import('@/app/api/payment/list/route');
    const reponse = await GET(requete('/api/payment/list?status=verified&page=1&limit=50'));
    const corps = await reponse.json();

    expect(reponse.status).toBe(200);
    expect(corps.pagination).toMatchObject({ total: 3, page: 1, limit: 50, hasMore: false });
    expect(corps.data.map((p: { id: string; facture_certifiee: boolean }) => [p.id, p.facture_certifiee])).toEqual([
      ['c-sans-facture', false],
      ['b-sans-facture', false],
      ['a-avec-facture', true],
    ]);
  });

  it('un total illisible fait échouer la réponse au lieu de faire croire la liste complète', async () => {
    const service = baseFactice(
      { payment_requests: [demande('a', 'verified', '2026-12-10T09:00:00.000Z')] },
      { erreur: (appel) => (appel.head ? { code: '57014', message: 'timeout' } : null) },
    );
    connecter(service);
    const { GET } = await import('@/app/api/payment/list/route');
    const reponse = await GET(requete('/api/payment/list?page=1&limit=50'));
    expect(reponse.status).toBe(500);
  });
});

describe('la file « À certifier »', () => {
  /** 1 200 ventes validées, 150 lecteurs ; les 1 000 plus anciennes ont leur facture. */
  function base() {
    const ventes: Ligne[] = Array.from({ length: 1200 }, (_, i) => ({
      id: `vente-${String(i).padStart(4, '0')}`,
      user_id: `compte-${String(i % 150).padStart(3, '0')}`,
      billing_cycle: 'monthly',
      amount: 5000,
      transaction_number: `NFI-${i}`,
      status: 'verified',
      verified_at: new Date(Date.UTC(2026, 5, 1) + i * 3_600_000).toISOString(),
    }));
    const factures: Ligne[] = [
      ...ventes.slice(0, 1000).map((v, i) => ({ id: `facture-${String(i).padStart(4, '0')}`, payment_request_id: v.id })),
      // Des factures sans demande de paiement : elles ne certifient aucune vente.
      ...Array.from({ length: 3 }, (_, i) => ({ id: `facture-libre-${i}`, payment_request_id: null })),
    ];
    const profils: Ligne[] = Array.from({ length: 150 }, (_, i) => ({
      id: `compte-${String(i).padStart(3, '0')}`,
      email: `compte${i}@exemple.test`,
      full_name: `Compte ${i}`,
    }));
    return baseFactice({ payment_requests: ventes, invoices: factures, user_profiles: profils });
  }

  it('liste les ventes récentes sans facture, même passé 1 000 ventes certifiées', async () => {
    const factice = base();
    const file = await listerVentesACertifier(factice.service);
    expect(file).toHaveLength(200);
    expect(file[0]!.demandeId).toBe('vente-1000');
    expect(file.at(-1)!.demandeId).toBe('vente-1199');
    expect(file[0]!.client).toMatchObject({ nom: 'Compte 100', email: 'compte100@exemple.test' });
  });

  it('lit les profils par lots de 100 identifiants au plus', async () => {
    const factice = base();
    const file = await listerVentesACertifier(factice.service);
    const lectures = factice.appels.filter((a) => a.table === 'user_profiles');
    expect(lectures.length).toBe(2);
    for (const lecture of lectures) {
      const filtre = lecture.filtres.find((f) => f.op === 'in');
      expect((filtre?.valeur as unknown[]).length).toBeLessThanOrEqual(100);
    }
    // Chaque vente de la file a retrouvé son lecteur.
    expect(file.every((v) => v.client.email)).toBe(true);
  });

  it('une lecture refusée fait échouer la file au lieu de la montrer vide', async () => {
    const factice = baseFactice(
      { payment_requests: [], invoices: [] },
      { erreur: (appel) => (appel.table === 'invoices' ? { code: '57014', message: 'timeout' } : null) },
    );
    await expect(listerVentesACertifier(factice.service)).rejects.toMatchObject({ code: '57014' });
  });
});
