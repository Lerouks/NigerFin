import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined), SYSTEM_AUDIT_ID: '00000000-0000-0000-0000-000000000000', AUTEUR_SYSTEME: { admin_id: null, par_le_systeme: true } }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: vi.fn(async () => undefined) }));

import * as Sentry from '@sentry/nextjs';
import ExcelJS from 'exceljs';
import { admin, baseFactice, filtre, rendue, type Demande } from './admin-contenu-base-factice';

/**
 * Lot admin-textes : les routes de l'admin parlent français (A18), leurs
 * exports traduisent les codes de la base (A19), leurs chiffres suivent le
 * calendrier de Niamey et la typographie française (A31), et la signature par
 * défaut d'un article est la marque, NFI REPORT (X1).
 */

const requete = (chemin: string, methode = 'GET', corps?: unknown) =>
  new NextRequest(new Request(`http://localhost${chemin}`, {
    method: methode,
    headers: corps === undefined ? {} : { 'Content-Type': 'application/json' },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  }));

beforeEach(() => {
  vi.mocked(Sentry.captureException).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function lignesDuClasseur(reponse: Response): Promise<unknown[][]> {
  const classeur = new ExcelJS.Workbook();
  await classeur.xlsx.load(await reponse.arrayBuffer());
  const feuille = classeur.worksheets[0]!;
  const lignes: unknown[][] = [];
  feuille.eachRow((ligne) => {
    lignes.push((ligne.values as unknown[]).slice(1));
  });
  return lignes;
}

describe('export Excel', () => {
  const route = () => import('@/app/api/admin/export/route');

  it('en-têtes et valeurs en français, dates à l’heure de Niamey', async () => {
    const base = baseFactice((d: Demande) => d.table === 'payment_requests'
      ? {
          data: [{
            id: 'p1',
            tier: 'premium',
            billing_cycle: 'quarterly',
            amount: 13500,
            payment_method: 'nita',
            transaction_number: 'TX1',
            status: 'verified',
            // 23 h 30 à Paris ou à Londres, déjà le 1er décembre à Niamey.
            created_at: '2026-11-30T23:30:00Z',
            verified_at: null,
            user_profiles: { email: 'lecteur@exemple.test', full_name: 'Un lecteur' },
          }],
        }
      : undefined);
    admin(base.client);
    const { GET } = await route();
    const reponse = await rendue(GET(requete('/api/admin/export?type=payments')));
    expect(reponse.status).toBe(200);
    const [entetes, ligne] = await lignesDuClasseur(reponse);
    expect(entetes).toEqual(['Identifiant', 'Nom', 'E-mail', 'Offre', 'Durée', 'Montant (FCFA)', 'Moyen de paiement', 'N° de transaction', 'Statut', 'Date', 'Validé le']);
    expect(ligne?.slice(0, 9)).toEqual(['p1', 'Un lecteur', 'lecteur@exemple.test', 'NFI+', '3 mois', 13500, 'Nita', 'TX1', 'Validé']);
    expect(String(ligne?.[9])).toContain('01/12/2026');
    expect(String(ligne?.[9])).toContain('00:30');
    expect(JSON.stringify(ligne)).not.toMatch(/premium|verified|quarterly/);
  });

  it('les comptes : rôle, accès et droit de commenter en mots', async () => {
    const base = baseFactice((d: Demande) => d.table === 'user_profiles'
      ? { data: [{ id: 'u1', email: 'a@exemple.test', full_name: '', role: 'reader', subscription_status: null, billing_cycle: null, blocked: true, created_at: '2026-12-01T10:00:00Z' }] }
      : undefined);
    admin(base.client);
    const { GET } = await route();
    const [entetes, ligne] = await lignesDuClasseur(await rendue(GET(requete('/api/admin/export?type=users'))));
    expect(entetes).toContain('Commentaires interdits');
    expect(entetes).not.toContain('Bloqué');
    expect(ligne?.slice(3, 7)).toEqual(['Lecteur', 'Aucun', '', 'Oui']);
  });

  it('les articles : rubriques du menu et accès NFI+', async () => {
    const base = baseFactice((d: Demande) => d.table === 'articles'
      ? { data: [{ id: 'a1', title: 'Titre', slug: 'titre', category: 'marches', sections: ['marches', 'economie'], status: 'published', content_type: 'premium', author_name: 'NFI REPORT', published_at: null, created_at: '2026-12-01T10:00:00Z' }] }
      : undefined);
    admin(base.client);
    const { GET } = await route();
    const [, ligne] = await lignesDuClasseur(await rendue(GET(requete('/api/admin/export?type=articles'))));
    expect(ligne?.slice(3, 7)).toEqual(['Bourse', 'Bourse, Économie', 'Publié', 'NFI+']);
  });

  it('une lecture en échec est dite, en texte simple, jamais « No data »', async () => {
    admin(baseFactice(() => ({ error: { message: 'connection refused' } })).client);
    const { GET } = await route();
    const reponse = await rendue(GET(requete('/api/admin/export?type=messages')));
    expect(reponse.status).toBe(500);
    expect(reponse.headers.get('content-type')).toContain('text/plain');
    expect(await reponse.text()).toBe('L’export n’a pas pu lire les données. Fermez cet onglet, puis réessayez dans un instant.');
    expect(Sentry.captureException).toHaveBeenCalled();
  });

  it('un type inconnu est refusé en français', async () => {
    admin(baseFactice().client);
    const { GET } = await route();
    const reponse = await rendue(GET(requete('/api/admin/export?type=inconnu')));
    expect(reponse.status).toBe(400);
    expect(await reponse.text()).toBe('Type d’export inconnu.');
  });
});

describe('articles', () => {
  const route = () => import('@/app/api/admin/articles/route');
  const ID = '00000000-0000-4000-8000-000000000123';

  it('un article supprimé depuis répond 404, en français', async () => {
    admin(baseFactice(() => ({ data: null })).client);
    const { GET } = await route();
    const reponse = await rendue(GET(requete(`/api/admin/articles?id=${ID}`)));
    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: 'Cet article n’existe plus.' });
  });

  it('un identifiant mal formé répond 400 sans interroger la base', async () => {
    const base = baseFactice();
    admin(base.client);
    const { GET } = await route();
    const reponse = await rendue(GET(requete('/api/admin/articles?id=pas-un-identifiant')));
    expect(reponse.status).toBe(400);
    expect(base.demandes).toHaveLength(0);
  });

  it('sans signature, un article est signé NFI REPORT', async () => {
    const base = baseFactice((d: Demande) => d.operation === 'insert'
      ? { data: { id: ID, ...(d.valeurs as Record<string, unknown>) } }
      : undefined);
    admin(base.client);
    const { POST } = await route();
    const reponse = await rendue(POST(requete('/api/admin/articles', 'POST', { title: 'Un titre d’essai', status: 'draft' })));
    expect(reponse.status).toBe(200);
    const insertion = base.demandes.find((d) => d.operation === 'insert');
    expect((insertion?.valeurs as Record<string, unknown>).author_name).toBe('NFI REPORT');
  });
});

describe('fiches entreprises', () => {
  const route = () => import('@/app/api/admin/strategic-enterprises/route');

  it('le champ refusé est nommé comme dans le formulaire', async () => {
    const base = baseFactice();
    admin(base.client);
    const { POST } = await route();
    const reponse = await rendue(POST(requete('/api/admin/strategic-enterprises', 'POST', { name: '  ', sector: 'Mines' })));
    expect(reponse.status).toBe(400);
    const { error } = await reponse.json() as { error: string };
    expect(error).toBe('Données invalides\u00a0: le champ «\u202fNom\u202f» est obligatoire.');
    expect(base.demandes).toHaveLength(0);
  });

  it('une année hors limites est dite comme une valeur, pas comme un texte trop long', async () => {
    admin(baseFactice().client);
    const { POST } = await route();
    const reponse = await rendue(POST(requete('/api/admin/strategic-enterprises', 'POST', { name: 'SOMAÏR', sector: 'Mines', display_order: 100000 })));
    const { error } = await reponse.json() as { error: string };
    expect(error).toBe('Données invalides\u00a0: la valeur de «\u202fOrdre d’affichage\u202f» est trop grande.');
  });
});

describe('santé du site', () => {
  const route = () => import('@/app/api/admin/site-health/route');

  function baseDeSante(paiementsValides: unknown[] | null, erreurPaiements = false) {
    return baseFactice((d: Demande) => {
      if (d.table === 'payment_requests') {
        if (erreurPaiements) return { error: { message: 'permission denied' } };
        return filtre(d, 'eq', 'status') === 'verified' ? { data: paiementsValides } : { count: 0 };
      }
      if (d.table === 'api_health_log') return d.options?.head ? { count: 0 } : { data: null };
      return { count: 1 };
    });
  }

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })));
  });

  it('accorde le nombre de paiements et le soude à son nom', async () => {
    const valides = [1, 2, 3].map(() => ({ created_at: null, verified_at: '2026-12-20T10:00:00Z', payment_method: 'ipaymoney' }));
    admin(baseDeSante(valides).client);
    const { GET } = await route();
    const corps = await (await rendue(GET())).json() as { ipaymoney: { message: string; status: string } };
    expect(corps.ipaymoney.message).toBe('3\u00a0paiements validés sur 7\u00a0jours.');

    admin(baseDeSante(valides.slice(0, 1)).client);
    const seul = await (await rendue(GET())).json() as { ipaymoney: { message: string } };
    expect(seul.ipaymoney.message).toBe('1\u00a0paiement validé sur 7\u00a0jours.');
  });

  it('une lecture refusée n’est jamais « aucun paiement à analyser »', async () => {
    admin(baseDeSante(null, true).client);
    const { GET } = await route();
    const corps = await (await rendue(GET())).json() as { ipaymoney: { message: string; status: string } };
    expect(corps.ipaymoney.status).toBe('warn');
    expect(corps.ipaymoney.message).toBe('Les paiements n’ont pas pu être lus. Réessayez dans un instant.');
  });
});

describe('détail du revenu', () => {
  const route = () => import('@/app/api/admin/revenue/route');

  const paiement = (montant: number, valide: string) => ({
    user_id: 'u1', amount: montant, tier: 'premium', billing_cycle: 'monthly', payment_method: 'nita',
    created_at: valide, verified_at: valide, subscription_expires_at: null,
  });

  function baseDuRevenu(lignes: unknown[], erreur = false) {
    return baseFactice((d: Demande) => {
      if (d.table !== 'payment_requests') return undefined;
      if (erreur) return { error: { message: 'timeout' } };
      if (d.options?.head) return { count: filtre(d, 'eq', 'status') === 'verified' ? lignes.length : 2 };
      return { data: lignes };
    });
  }

  it('compte les mois à l’heure de Niamey, sans plafond de lecture', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'));
    // Validé le 30 novembre à 23 h 30 UTC : le 1er décembre à 0 h 30 à Niamey.
    const lignes = [paiement(5000, '2026-11-30T23:30:00Z'), paiement(13500, '2026-11-15T10:00:00Z')];
    const base = baseDuRevenu(lignes);
    admin(base.client);
    const { GET } = await route();
    const corps = await (await rendue(GET())).json() as {
      thisMonth: number; lastMonth: number; growthPercent: number | null; totalRevenue: number;
      monthly: { month: string; revenue: number }[]; totalPayments: number; pendingCount: number;
    };
    expect(corps.thisMonth).toBe(5000);
    expect(corps.lastMonth).toBe(13500);
    expect(corps.totalRevenue).toBe(18500);
    expect(corps.growthPercent).toBe(-63);
    expect(corps.monthly).toHaveLength(12);
    expect(corps.monthly.slice(-2)).toEqual([{ month: '2026-11', revenue: 13500 }, { month: '2026-12', revenue: 5000 }]);
    expect(corps.totalPayments).toBe(2);
    expect(corps.pendingCount).toBe(2);
    // La lecture passe par pages bornées, jamais une lecture unique plafonnée à 1 000 lignes.
    expect(base.demandes.some((d) => d.filtres.some(([m]) => m === 'range'))).toBe(true);
  });

  it('sans encaissement le mois précédent, aucune évolution inventée', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T09:00:00Z'));
    admin(baseDuRevenu([paiement(5000, '2026-12-05T10:00:00Z')]).client);
    const { GET } = await route();
    const corps = await (await rendue(GET())).json() as { growthPercent: number | null };
    expect(corps.growthPercent).toBeNull();
  });

  it('une lecture en échec répond une erreur, jamais 0 FCFA', async () => {
    admin(baseDuRevenu([], true).client);
    const { GET } = await route();
    const reponse = await rendue(GET());
    expect(reponse.status).toBe(500);
    expect(await reponse.json()).toEqual({ error: 'Le revenu n’a pas pu être lu. Réessayez dans un instant.' });
    expect(Sentry.captureException).toHaveBeenCalled();
  });
});
