import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * POST /api/payment/verify (07/12/2026) : l'admin n'ouvre plus un accès « à la
 * main ». « Interroger iPay » demande l'état réel du paiement ; l'accès ne
 * s'ouvre que si iPay le confirme, pour cette demande et le bon montant.
 */

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
const taches: Array<() => unknown> = [];
vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return { ...actual, after: vi.fn((tache: () => unknown) => { taches.push(tache); }) };
});

const mockVerify = vi.fn();
vi.mock('@/lib/ipaymoney', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ipaymoney')>();
  return { ...actual, verifyIPayPayment: mockVerify };
});

const mockActiver = vi.fn();
const mockConfirmation = vi.fn(async () => true);
vi.mock('@/lib/paiement/activation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/paiement/activation')>();
  return { ...actual, activerPaiementConfirme: mockActiver, envoyerConfirmationDePaiement: mockConfirmation };
});

const mockAudit = vi.fn(async () => {});
vi.mock('@/lib/audit', () => ({ logAuditEvent: mockAudit }));
const mockEnvoi = vi.fn(async () => ({ id: 'mail-1' }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: mockEnvoi }));
vi.mock('@/lib/emails/overrides', () => ({
  applyOverridesTo: vi.fn(async (_cle: string, mail: { subject: string; html: string }) => mail),
}));

let demande: Record<string, unknown> | null;
let rejetee: Record<string, unknown> | null;
const filtres: Array<[string, unknown]> = [];

function builder(table: string) {
  const b: Record<string, unknown> = {};
  Object.assign(b, {
    select: () => b,
    eq: () => b,
    update: () => b,
    in: (colonne: string, valeurs: unknown) => { filtres.push([colonne, valeurs]); return b; },
    single: async () => (table === 'payment_requests'
      ? { data: demande, error: demande ? null : { message: 'absent' } }
      : { data: { email: 'lecteur@exemple.test', full_name: 'Aïcha Moussa' }, error: null }),
    maybeSingle: async () => ({ data: rejetee, error: null }),
  });
  return b;
}
const service = { from: (table: string) => builder(table) };

vi.mock('@/lib/admin-auth', () => ({
  requireAdmin: vi.fn(async () => ({ user: { id: 'admin-1', email: 'admin@exemple.test' }, serviceClient: service })),
}));

const ID = '3f2a9c1b-0d4e-4f60-8a1b-2c3d4e5f6a7b';

async function appeler(corps: Record<string, unknown>) {
  const { POST } = await import('@/app/api/payment/verify/route');
  const reponse = await POST(new NextRequest(new Request('http://localhost/api/payment/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentRequestId: ID, ...corps }),
  })));
  if (!reponse) throw new Error('la route n’a rien répondu');
  return { res: reponse, json: await reponse.json() };
}

beforeEach(() => {
  vi.clearAllMocks();
  taches.length = 0;
  filtres.length = 0;
  rejetee = { id: ID };
  demande = {
    id: ID,
    user_id: 'user-1',
    tier: 'premium',
    billing_cycle: 'yearly',
    amount: 50_000,
    payment_method: 'ipaymoney',
    transaction_number: 'NFI-1',
    status: 'abandoned',
    reference_ipay: null,
  };
  mockActiver.mockResolvedValue({
    etat: 'active',
    user_id: 'user-1',
    debut: '2026-12-07T10:00:00.000Z',
    fin: '2027-12-07T10:00:00.000Z',
    prolonge: false,
    billing_cycle: 'yearly',
    montant: 50_000,
    statut_precedent: 'abandoned',
    transaction_number: 'NFI-1',
  });
});

describe('interroger iPay', () => {
  it('demande la référence iPay quand le site ne l’a pas', async () => {
    const { res, json } = await appeler({ action: 'interroger' });
    expect(res.status).toBe(400);
    expect(json.referenceRequise).toBe(true);
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('l’ancienne action « verify » (valider à la main) n’existe plus', async () => {
    const { res } = await appeler({ action: 'verify' });
    expect(res.status).toBe(400);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('iPay dit « échoué » : rien n’est ouvert', async () => {
    mockVerify.mockResolvedValue({ status: 'failed', external_reference: 'NFI-1', amount: 48543 });
    const { res, json } = await appeler({ action: 'interroger', referenceIpay: 'ipay-42' });
    expect(res.status).toBe(200);
    expect(json).toEqual({ success: false, statutIpay: 'failed' });
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('refuse une référence iPay qui appartient à un autre paiement', async () => {
    mockVerify.mockResolvedValue({ status: 'succeeded', external_reference: 'NFI-AUTRE', amount: 48543 });
    const { res } = await appeler({ action: 'interroger', referenceIpay: 'ipay-42' });
    expect(res.status).toBe(409);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('refuse un paiement inférieur au prix', async () => {
    mockVerify.mockResolvedValue({ status: 'succeeded', external_reference: 'NFI-1', amount: 4854 });
    const { res } = await appeler({ action: 'interroger', referenceIpay: 'ipay-42' });
    expect(res.status).toBe(409);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('paiement confirmé par iPay : l’accès s’ouvre, l’admin est noté, le mail part après la réponse', async () => {
    mockVerify.mockResolvedValue({ status: 'succeeded', external_reference: 'NFI-1', amount: 48543 });
    const { res, json } = await appeler({ action: 'interroger', referenceIpay: ' ipay-42 ' });
    expect(res.status).toBe(200);
    expect(json).toEqual({ success: true, status: 'verified', expiresAt: '2027-12-07T10:00:00.000Z' });
    expect(mockVerify).toHaveBeenCalledWith('ipay-42');
    expect(mockActiver).toHaveBeenCalledWith(service, ID, { referenceIpay: 'ipay-42', validePar: 'admin-1' });
    expect(mockAudit).toHaveBeenCalledWith('admin-1', 'verify_payment', 'payment', ID, expect.objectContaining({ ipaymoney_ref: 'ipay-42' }));
    expect(taches).toHaveLength(1);
    await taches[0]!();
    expect(mockConfirmation).toHaveBeenCalledWith(service, ID);
  });

  it('utilise la référence iPay déjà gardée quand l’admin n’en colle pas', async () => {
    demande = { ...demande!, reference_ipay: 'ipay-garde' };
    mockVerify.mockResolvedValue({ status: 'succeeded', external_reference: 'NFI-1', amount: 48543 });
    await appeler({ action: 'interroger' });
    expect(mockVerify).toHaveBeenCalledWith('ipay-garde');
  });

  it('compte supprimé : rien à ouvrir, l’admin est prévenu qu’il faut rembourser', async () => {
    mockVerify.mockResolvedValue({ status: 'succeeded', external_reference: 'NFI-1', amount: 48543 });
    mockActiver.mockResolvedValue({ etat: 'sans_compte', transaction_number: 'NFI-1' });
    const { res, json } = await appeler({ action: 'interroger', referenceIpay: 'ipay-42' });
    expect(res.status).toBe(409);
    expect(json.error).toMatch(/rembourser/);
    expect(taches).toHaveLength(0);
  });

  it('un ancien transfert Nita ou Amana ne s’interroge pas auprès d’iPay', async () => {
    demande = { ...demande!, payment_method: 'nita' };
    const { res } = await appeler({ action: 'interroger', referenceIpay: 'ipay-42' });
    expect(res.status).toBe(400);
    expect(mockVerify).not.toHaveBeenCalled();
  });
});

describe('rejeter', () => {
  it('ne rejette qu’une demande en attente ou abandonnée, et prévient le lecteur', async () => {
    const { res } = await appeler({ action: 'reject', rejectionReason: 'Paiement non confirmé' });
    expect(res.status).toBe(200);
    expect(filtres).toContainEqual(['status', ['pending', 'abandoned']]);
    expect(mockEnvoi).toHaveBeenCalledTimes(1);
  });

  it('une demande déjà validée ne se rejette pas (409), et aucun mail ne part', async () => {
    rejetee = null;
    const { res } = await appeler({ action: 'reject' });
    expect(res.status).toBe(409);
    expect(mockEnvoi).not.toHaveBeenCalled();
  });
});
