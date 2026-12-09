import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Secrets présents AVANT le chargement de la route (lus au top-level du module).
process.env.IPAYMONEY_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.IPAYMONEY_SECRET_KEY = 'sk_test_secret';

/**
 * Le retour d'iPay (07/12/2026) : la route ne fait plus que vérifier le
 * paiement auprès d'iPay, puis confie l'ouverture de l'accès à la fonction
 * SQL activer_paiement_confirme (testée dans paiements-sql.test.ts, dates et
 * prolongation comprises). Ici on vérifie les verrous de la route : secret,
 * référence, montant, idempotence, et ce qu'elle fait de chaque réponse de la
 * fonction.
 */

// ─── Mock Supabase : un builder chaînable réutilisé pour chaque .from() ──────
function createBuilder() {
  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
  };
}
let builder: ReturnType<typeof createBuilder>;
const mockServiceClient = { from: vi.fn(() => builder) };

vi.mock('@/lib/supabase', () => ({
  createServiceClient: vi.fn(() => mockServiceClient),
  createServerSupabaseClient: vi.fn(async () => mockServiceClient),
}));

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async () => ({ limited: false, remaining: 20, resetAt: new Date() })),
  getClientIP: vi.fn(() => '127.0.0.1'),
  RATE_LIMITS: { paymentCallback: { limit: 20, windowMs: 60_000 } },
}));

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

// Les tâches confiées à after() s'exécutent après la réponse : on les garde
// pour vérifier qu'elles sont programmées, puis on les lance à la main.
const taches: Array<() => unknown> = [];
vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return { ...actual, after: vi.fn((tache: () => unknown) => { taches.push(tache); }) };
});

// On mocke UNIQUEMENT l'appel réseau verifyIPayPayment ; les prédicats
// isIPaySucceeded/isIPayFailed restent les vrais (logique testée telle quelle).
const mockVerify = vi.fn();
vi.mock('@/lib/ipaymoney', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ipaymoney')>();
  return { ...actual, verifyIPayPayment: mockVerify };
});

const mockActiver = vi.fn();
const mockConfirmation = vi.fn(async () => true);
vi.mock('@/lib/paiement/activation', () => ({
  activerPaiementConfirme: mockActiver,
  envoyerConfirmationDePaiement: mockConfirmation,
}));

const mockAudit = vi.fn<(contexte: unknown, action: string, type?: string, id?: string, details?: unknown) => Promise<void>>(
  async () => {},
);
vi.mock('@/lib/audit', () => ({ logAuditEvent: mockAudit }));

// ─── Helpers ────────────────────────────────────────────────────────────────
const AUTH = { 'x-ipaymoney-secret': 'test-webhook-secret' };

function ipayRequest(body: unknown, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(
    new Request('http://localhost/api/ipaymoney/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
  );
}

function rawRequest(body: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(
    new Request('http://localhost/api/ipaymoney/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
    }),
  );
}

const RETOUR_PAYE = { data: { external_reference: 'NFI-1', reference: 'ipayref', status: 'succeeded' } };
// getIPayChargeAmount(50 000) = 48 543 : ce qu'iPay encaisse pour un an payé 50 000 FCFA.
const IPAY_PAYE = { external_reference: 'NFI-1', reference: 'ipayref', status: 'succeeded', amount: 48543 };

const ACTIVE = {
  etat: 'active',
  user_id: 'user-1',
  debut: '2026-12-07T10:00:00.000Z',
  fin: '2027-12-07T10:00:00.000Z',
  prolonge: false,
  billing_cycle: 'yearly',
  montant: 50_000,
  statut_precedent: 'pending',
  transaction_number: 'NFI-1',
};

function auditCalledWith(action: string): boolean {
  return mockAudit.mock.calls.some((c) => c[1] === action);
}

/** Les écritures faites sur la demande, dans l'ordre. */
function ecritures(): Record<string, unknown>[] {
  return builder.update.mock.calls.map((c) => c[0] as Record<string, unknown>);
}

let paymentRow: Record<string, unknown> | null;

async function appeler(body: unknown = RETOUR_PAYE, headers: Record<string, string> = AUTH) {
  const { POST } = await import('@/app/api/ipaymoney/callback/route');
  const res = await POST(ipayRequest(body, headers));
  return { res, json: await res.json() };
}

describe('POST /api/ipaymoney/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    taches.length = 0;
    builder = createBuilder();
    paymentRow = {
      id: 'pr-1',
      user_id: 'user-1',
      tier: 'premium',
      billing_cycle: 'yearly',
      amount: 50_000,
      payment_method: 'ipaymoney',
      transaction_number: 'NFI-1',
      status: 'pending',
      reference_ipay: null,
      confirmation_envoyee_at: null,
    };
    builder.maybeSingle.mockImplementation(async () => ({ data: paymentRow, error: null }));
    mockActiver.mockResolvedValue(ACTIVE);
  });

  // ─── Authenticité et corps ────────────────────────────────────────────────

  it('rejette un secret webhook invalide (401)', async () => {
    const { res } = await appeler(RETOUR_PAYE, { 'x-ipaymoney-secret': 'WRONG' });
    expect(res.status).toBe(401);
    expect(mockVerify).not.toHaveBeenCalled();
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('rejette un header secret totalement absent (401)', async () => {
    const { res } = await appeler(RETOUR_PAYE, {});
    expect(res.status).toBe(401);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('rejette un corps JSON malformé (400) après authentification', async () => {
    const { POST } = await import('@/app/api/ipaymoney/callback/route');
    const res = await POST(rawRequest('{pas du json', AUTH));
    expect(res.status).toBe(400);
  });

  it('rejette un corps sans external_reference (400)', async () => {
    const { res } = await appeler({ data: { reference: 'ipayref', status: 'succeeded' } });
    expect(res.status).toBe(400);
  });

  // ─── Demande locale ───────────────────────────────────────────────────────

  it('404 si la transaction est introuvable', async () => {
    paymentRow = null;
    const { res } = await appeler();
    expect(res.status).toBe(404);
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('500 (iPay réessaie) si la lecture de la base échoue vraiment', async () => {
    builder.maybeSingle.mockImplementation(async () => ({ data: null, error: { message: 'down' } }));
    const { res } = await appeler();
    expect(res.status).toBe(500);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('garde la référence iPay dès son arrivée, pour l’admin et la tâche de nuit', async () => {
    mockVerify.mockResolvedValue(null);
    await appeler();
    expect(ecritures()).toContainEqual({ reference_ipay: 'ipayref' });
    expect(builder.is).toHaveBeenCalledWith('reference_ipay', null);
  });

  it('ne réécrit pas une référence iPay déjà gardée', async () => {
    paymentRow = { ...paymentRow!, reference_ipay: 'ipayref' };
    mockVerify.mockResolvedValue(null);
    await appeler();
    expect(ecritures().some((e) => 'reference_ipay' in e)).toBe(false);
  });

  it('laisse en attente si aucune référence iPay (vérification impossible)', async () => {
    const { res, json } = await appeler({ data: { external_reference: 'NFI-1', status: 'succeeded' } });
    expect(res.status).toBe(200);
    expect(json.pending).toBe(true);
    expect(mockVerify).not.toHaveBeenCalled();
    expect(mockActiver).not.toHaveBeenCalled();
  });

  // ─── Vérification auprès d'iPay ───────────────────────────────────────────

  it('n’ouvre rien et demande un réessai (503) si iPay ne répond pas', async () => {
    mockVerify.mockResolvedValue(null);
    const { res, json } = await appeler();
    expect(res.status).toBe(503);
    expect(json.retry).toBe(true);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('demande un réessai (503) si iPay répond « pending »', async () => {
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, status: 'pending' });
    const { res } = await appeler();
    expect(res.status).toBe(503);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('anti-contrefaçon : le webhook dit payé mais iPay dit échoué, la demande passe en échec', async () => {
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, status: 'failed' });
    const { res } = await appeler();
    expect(res.status).toBe(200);
    expect(mockActiver).not.toHaveBeenCalled();
    expect(ecritures()).toContainEqual(expect.objectContaining({ status: 'rejected', rejection_reason: 'iPayMoney: failed' }));
    // Seule une demande qui attend encore peut passer en échec.
    expect(builder.in).toHaveBeenCalledWith('status', ['pending', 'abandoned']);
    expect(auditCalledWith('ipaymoney_payment_failed')).toBe(true);
  });

  it('refuse un external_reference renvoyé par iPay qui n’est pas le nôtre', async () => {
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, external_reference: 'NFI-AUTRE' });
    const { res } = await appeler();
    expect(res.status).toBe(400);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('laisse en attente si iPay confirme sans external_reference (rien ne lie le paiement à la demande)', async () => {
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, external_reference: undefined });
    const { res, json } = await appeler();
    expect(res.status).toBe(200);
    expect(json.pending).toBe(true);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  // ─── Montants ─────────────────────────────────────────────────────────────

  it('refuse d’ouvrir si le lecteur a payé MOINS que dû, et classe la demande en échec', async () => {
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, amount: 100 });
    const { res } = await appeler();
    expect(res.status).toBe(400);
    expect(mockActiver).not.toHaveBeenCalled();
    expect(ecritures()).toContainEqual(expect.objectContaining({ status: 'rejected' }));
    expect(auditCalledWith('ipaymoney_underpayment')).toBe(true);
  });

  it('n’ouvre rien (503, réessai) si iPay confirme sans montant', async () => {
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, amount: undefined });
    const { res } = await appeler();
    expect(res.status).toBe(503);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('refuse un montant enregistré sous le prix de la formule', async () => {
    paymentRow = { ...paymentRow!, amount: 1_000 };
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, amount: 48543 });
    const { res } = await appeler();
    expect(res.status).toBe(400);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('refuse un montant enregistré aberrant, au-dessus du plafond', async () => {
    paymentRow = { ...paymentRow!, amount: 10_000_001 };
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, amount: 10_000_001 });
    const { res } = await appeler();
    expect(res.status).toBe(400);
    expect(mockActiver).not.toHaveBeenCalled();
  });

  it('accepte le nouveau prix de 3 mois : 13 500 FCFA, soit 13 106 encaissés par iPay', async () => {
    paymentRow = { ...paymentRow!, billing_cycle: 'quarterly', amount: 13_500 };
    mockVerify.mockResolvedValue({ ...IPAY_PAYE, amount: 13106 });
    mockActiver.mockResolvedValue({ ...ACTIVE, billing_cycle: 'quarterly', montant: 13_500 });
    const { res } = await appeler();
    expect(res.status).toBe(200);
    expect(mockActiver).toHaveBeenCalledTimes(1);
  });

  // ─── Ouverture de l'accès ─────────────────────────────────────────────────

  it('ouvre l’accès quand iPay confirme le paiement et le montant, puis programme le mail', async () => {
    mockVerify.mockResolvedValue(IPAY_PAYE);
    const { res, json } = await appeler();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockActiver).toHaveBeenCalledWith(mockServiceClient, 'pr-1', { referenceIpay: 'ipayref' });
    expect(auditCalledWith('ipaymoney_payment_verified')).toBe(true);

    // Le mail « paiement reçu » part après la réponse, pas avant.
    expect(mockConfirmation).not.toHaveBeenCalled();
    expect(taches).toHaveLength(1);
    await taches[0]!();
    expect(mockConfirmation).toHaveBeenCalledWith(mockServiceClient, 'pr-1');
  });

  it('un paiement arrivé après le classement « abandonnée » ouvre quand même l’accès', async () => {
    paymentRow = { ...paymentRow!, status: 'abandoned' };
    mockVerify.mockResolvedValue(IPAY_PAYE);
    mockActiver.mockResolvedValue({ ...ACTIVE, statut_precedent: 'abandoned' });
    const { res } = await appeler();
    expect(res.status).toBe(200);
    expect(mockActiver).toHaveBeenCalledTimes(1);
  });

  it('500 (iPay réessaie) si la fonction d’ouverture échoue, et aucun mail', async () => {
    mockVerify.mockResolvedValue(IPAY_PAYE);
    mockActiver.mockRejectedValue(new Error('base indisponible'));
    const { res } = await appeler();
    expect(res.status).toBe(500);
    expect(taches).toHaveLength(0);
    expect(auditCalledWith('ipaymoney_payment_verified')).toBe(false);
  });

  it('compte supprimé avant la confirmation : rien à ouvrir, la demande est marquée « à rembourser »', async () => {
    mockVerify.mockResolvedValue(IPAY_PAYE);
    mockActiver.mockResolvedValue({ etat: 'sans_compte', transaction_number: 'NFI-1' });
    const { res, json } = await appeler();
    expect(res.status).toBe(200);
    expect(json.refund).toBe(true);
    expect(ecritures()).toContainEqual(
      expect.objectContaining({ status: 'rejected', rejection_reason: 'Payé après la suppression du compte : à rembourser' }),
    );
    expect(auditCalledWith('ipaymoney_paiement_sans_compte')).toBe(true);
    expect(taches).toHaveLength(0);
  });

  it('deux retours au même instant : le second trouve l’accès déjà ouvert, sans second journal', async () => {
    mockVerify.mockResolvedValue(IPAY_PAYE);
    mockActiver.mockResolvedValue({
      etat: 'deja_active',
      user_id: 'user-1',
      fin: ACTIVE.fin,
      billing_cycle: 'yearly',
      montant: 50_000,
      transaction_number: 'NFI-1',
    });
    const { res } = await appeler();
    expect(res.status).toBe(200);
    expect(auditCalledWith('ipaymoney_payment_verified')).toBe(false);
    // Le mail reste programmé : la fonction d'envoi sait s'il est déjà parti.
    expect(taches).toHaveLength(1);
  });

  // ─── Idempotence ──────────────────────────────────────────────────────────

  it('demande déjà validée : 200 sans redemander à iPay ni rouvrir', async () => {
    paymentRow = { ...paymentRow!, status: 'verified', reference_ipay: 'ipayref', confirmation_envoyee_at: '2026-12-07T10:00:05Z' };
    const { res, json } = await appeler();
    expect(res.status).toBe(200);
    expect(json.message).toBe('Déjà traité');
    expect(mockVerify).not.toHaveBeenCalled();
    expect(mockActiver).not.toHaveBeenCalled();
    expect(taches).toHaveLength(0);
  });

  it('demande déjà validée dont le mail n’est jamais parti : le mail est reprogrammé', async () => {
    paymentRow = { ...paymentRow!, status: 'verified', reference_ipay: 'ipayref', confirmation_envoyee_at: null };
    const { res } = await appeler();
    expect(res.status).toBe(200);
    expect(mockActiver).not.toHaveBeenCalled();
    expect(taches).toHaveLength(1);
  });
});
