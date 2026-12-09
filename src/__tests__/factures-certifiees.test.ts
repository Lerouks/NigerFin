import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Les factures certifiées e-SECeF (07/12/2026) : l'équipe dépose le PDF
 * certifié d'une vente, le site le range dans le compte du lecteur et le lui
 * envoie par mail, PDF joint.
 */

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
const mockEnvoi = vi.fn<(m: Record<string, unknown>) => Promise<unknown>>(async () => ({ id: 'mail-1' }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: mockEnvoi }));
vi.mock('@/lib/emails/overrides', () => ({
  applyOverridesTo: vi.fn(async (_cle: string, mail: { subject: string; html: string }) => mail),
}));

const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');

interface Base {
  paiement: Record<string, unknown> | null;
  facture: Record<string, unknown> | null;
  profil: Record<string, unknown> | null;
}
let base: Base;
const journal = {
  inserts: [] as Record<string, unknown>[],
  updates: [] as Array<{ table: string; valeur: Record<string, unknown> }>,
  depots: [] as Array<{ chemin: string; options: Record<string, unknown> }>,
};

function client() {
  return {
    from(table: string) {
      let op: 'select' | 'insert' | 'update' = 'select';
      let charge: Record<string, unknown> = {};
      const b: Record<string, unknown> = {};
      Object.assign(b, {
        select: () => b,
        eq: () => b,
        insert: (valeur: Record<string, unknown>) => { op = 'insert'; charge = valeur; return b; },
        update: (valeur: Record<string, unknown>) => {
          op = 'update';
          journal.updates.push({ table, valeur });
          if (table === 'invoices' && base.facture) Object.assign(base.facture, valeur);
          return b;
        },
        maybeSingle: async () => {
          if (table === 'payment_requests') return { data: base.paiement, error: null };
          if (table === 'invoices') return { data: base.facture, error: null };
          if (table === 'user_profiles') return { data: base.profil, error: null };
          return { data: null, error: null };
        },
        single: async () => {
          if (op === 'insert' && table === 'invoices') {
            journal.inserts.push(charge);
            base.facture = { id: 'fac-1', ...charge, email_sent_at: null };
            return { data: { id: 'fac-1' }, error: null };
          }
          return { data: null, error: null };
        },
        then: (ok: (v: unknown) => void) => ok({ data: null, error: null }),
      });
      return b;
    },
    storage: {
      from: () => ({
        upload: async (chemin: string, _octets: Buffer, options: Record<string, unknown>) => {
          journal.depots.push({ chemin, options });
          return { error: null };
        },
        download: async () => ({ data: new Blob([PDF]), error: null }),
      }),
    },
  };
}

type Service = Parameters<typeof import('@/lib/factures/certifiee').deposerFactureCertifiee>[0];

beforeEach(() => {
  vi.clearAllMocks();
  journal.inserts.length = 0;
  journal.updates.length = 0;
  journal.depots.length = 0;
  base = {
    paiement: {
      id: 'pr-1',
      user_id: 'user-1',
      billing_cycle: 'quarterly',
      amount: 13_500,
      transaction_number: 'NFI-ABCDEF0123456789',
      reference_ipay: 'ipay-42',
      payment_method: 'ipaymoney',
      status: 'verified',
      verified_at: '2026-12-07T13:32:00Z',
      subscription_expires_at: '2027-03-07T13:32:00Z',
    },
    facture: null,
    profil: {
      email: 'lecteur@exemple.test',
      full_name: 'Aïcha Moussa',
      first_name: 'Aïcha',
      last_name: 'Moussa',
      civility: 'Mme',
      phone: '+227 90 00 00 00',
      address: 'Rue 12',
      city: 'Niamey',
      country: 'Niger',
    },
  };
});

describe('outils', () => {
  it('reconnaît un PDF à sa signature « %PDF- »', async () => {
    const { estUnPdf } = await import('@/lib/factures/certifiee');
    expect(estUnPdf(PDF)).toBe(true);
    expect(estUnPdf(Buffer.from('<html>pas un pdf</html>'))).toBe(false);
    expect(estUnPdf(Buffer.from('%PD'))).toBe(false);
  });

  it('TVA de 19 % comprise dans les trois prix', async () => {
    const { tvaComprise } = await import('@/lib/factures/certifiee');
    expect(tvaComprise(13_500)).toEqual({ ht: 11_345, tva: 2_155 });
    expect(tvaComprise(5_000)).toEqual({ ht: 4_202, tva: 798 });
    expect(tvaComprise(50_000)).toEqual({ ht: 42_017, tva: 7_983 });
  });
});

describe('deposerFactureCertifiee', () => {
  it('range le PDF dans le compte, crée la facture et l’envoie au lecteur, PDF joint', async () => {
    const { deposerFactureCertifiee } = await import('@/lib/factures/certifiee');
    const resultat = await deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: PDF });

    expect(resultat).toEqual({ factureId: 'fac-1', reference: 'NFI-ABCDEF0123456789', mailEnvoye: true, remplacee: false });
    expect(journal.depots).toEqual([
      { chemin: 'user-1/NFI-ABCDEF0123456789.pdf', options: { contentType: 'application/pdf', upsert: true } },
    ]);
    expect(journal.inserts[0]).toEqual(expect.objectContaining({
      invoice_number: 'NFI-ABCDEF0123456789',
      payment_request_id: 'pr-1',
      user_id: 'user-1',
      amount_xof: 13_500,
      description: 'NFI+, 3 mois',
      billing_cycle: 'quarterly',
      status: 'paid',
      pdf_path: 'user-1/NFI-ABCDEF0123456789.pdf',
    }));

    const mail = mockEnvoi.mock.calls[0]![0];
    expect(mail.to).toBe('lecteur@exemple.test');
    expect(mail.emailType).toBe('invoice');
    expect(mail.attachments).toEqual([
      expect.objectContaining({ filename: 'facture-certifiee-NFI-ABCDEF0123456789.pdf', contentType: 'application/pdf' }),
    ]);
    expect(journal.updates).toContainEqual({ table: 'invoices', valeur: { email_sent_at: expect.any(String) } });
  });

  it('refuse un fichier qui n’est pas un PDF, sans rien ranger', async () => {
    const { deposerFactureCertifiee, DepotRefuse } = await import('@/lib/factures/certifiee');
    await expect(
      deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: Buffer.from('<html></html>') }),
    ).rejects.toBeInstanceOf(DepotRefuse);
    expect(journal.depots).toHaveLength(0);
  });

  it('refuse un paiement qui n’est pas validé', async () => {
    base.paiement = { ...base.paiement!, status: 'pending' };
    const { deposerFactureCertifiee } = await import('@/lib/factures/certifiee');
    await expect(deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: PDF })).rejects.toThrow(/pas validé/);
    expect(journal.depots).toHaveLength(0);
  });

  it('refuse un paiement dont le compte a été supprimé', async () => {
    base.paiement = { ...base.paiement!, user_id: null };
    const { deposerFactureCertifiee } = await import('@/lib/factures/certifiee');
    await expect(deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: PDF })).rejects.toThrow(/supprimé/);
  });

  it('refuse un second dépôt, sauf demande de remplacement', async () => {
    base.facture = { id: 'fac-1', pdf_path: 'user-1/NFI-ABCDEF0123456789.pdf', user_id: 'user-1', invoice_number: 'NFI-ABCDEF0123456789', amount_xof: 13_500, billing_cycle: 'quarterly', paid_at: '2026-12-07T13:32:00Z', email_sent_at: '2026-12-07T15:00:00Z' };
    const { deposerFactureCertifiee } = await import('@/lib/factures/certifiee');
    await expect(deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: PDF })).rejects.toThrow(/déjà déposée/);

    const resultat = await deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: PDF, remplacer: true });
    expect(resultat.remplacee).toBe(true);
    expect(journal.inserts).toHaveLength(0);
    expect(journal.updates[0]).toEqual({ table: 'invoices', valeur: { pdf_path: 'user-1/NFI-ABCDEF0123456789.pdf', email_sent_at: null } });
    expect(mockEnvoi).toHaveBeenCalledTimes(1);
  });

  it('si le mail échoue, la facture reste rangée et marquée « mail à renvoyer »', async () => {
    mockEnvoi.mockResolvedValueOnce(null);
    const { deposerFactureCertifiee } = await import('@/lib/factures/certifiee');
    const resultat = await deposerFactureCertifiee(client() as unknown as Service, { demandeId: 'pr-1', pdf: PDF });
    expect(resultat.mailEnvoye).toBe(false);
    expect(base.facture?.email_sent_at).toBeNull();
  });
});
