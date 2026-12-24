import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));

import { requireAdmin } from '@/lib/admin-auth';
import { getIPayChargeAmount } from '@/config/pricing';
import { definie } from './helpers/routes-factices';
import { baseFactice, type Appel, type Ligne } from './admin-gestion-base-factice';

/**
 * Les chiffres du Cockpit, d'Argent, d'Audience et des Statistiques
 * (constats A14, A15, A16, A36 et A37 du 23/12/2026) : plus de 1 000 vues
 * comptées, jours et mois de Niamey, une seule définition de l'encaissé du
 * mois, aucune évolution inventée depuis zéro.
 */

const MAINTENANT = new Date('2026-12-23T12:00:00.000Z');

function vues(nombre: number, instant: string, article: string | null, depuis: number): Ligne[] {
  return Array.from({ length: nombre }, (_, i) => ({
    id: `vue-${String(depuis + i).padStart(5, '0')}`,
    viewed_at: instant,
    article_id: article,
    page_path: article ? `/articles/${article}` : '/',
  }));
}

function paiement(id: string, montant: number, methode: string, statut: string, validation: string): Ligne {
  return {
    id,
    user_id: null,
    amount: montant,
    billing_cycle: 'monthly',
    payment_method: methode,
    status: statut,
    created_at: validation,
    verified_at: statut === 'verified' ? validation : null,
    subscription_expires_at: null,
  };
}

function tables(): Record<string, Ligne[]> {
  return {
    page_views: [
      // Le 20 décembre : 800 vues du premier article.
      ...vues(800, '2026-12-20T10:00:00.000Z', 'article-1', 0),
      // 23 h 30 UTC le 22 décembre : 0 h 30 le 23 à Niamey. 1 200 vues du second.
      ...vues(1200, '2026-12-22T23:30:00.000Z', 'article-2', 800),
      ...vues(10, '2026-12-23T11:00:00.000Z', null, 2000),
      // En octobre : hors du mois et des 30 jours.
      ...vues(300, '2026-10-01T10:00:00.000Z', 'article-1', 2010),
    ],
    payment_requests: [
      paiement('p1', 5000, 'ipaymoney', 'verified', '2026-12-10T09:00:00.000Z'),
      paiement('p2', 13500, 'nita', 'verified', '2026-12-15T09:00:00.000Z'),
      // 23 h 30 UTC le 30 novembre : 0 h 30 le 1er décembre à Niamey.
      paiement('p3', 5000, 'ipaymoney', 'verified', '2026-11-30T23:30:00.000Z'),
      paiement('p4', 50000, 'ipaymoney', 'verified', '2026-11-12T09:00:00.000Z'),
      paiement('p5', 5000, 'ipaymoney', 'pending', '2026-12-12T09:00:00.000Z'),
    ],
    user_profiles: [
      ...Array.from({ length: 50 }, (_, i) => ({ id: `ancien-${i}`, created_at: '2026-10-15T10:00:00.000Z', subscription_status: 'inactive' })),
      ...Array.from({ length: 4 }, (_, i) => ({ id: `decembre-${i}`, created_at: '2026-12-05T10:00:00.000Z', subscription_status: 'inactive' })),
      ...Array.from({ length: 3 }, (_, i) => ({
        id: `membre-${i}`,
        created_at: '2026-12-06T10:00:00.000Z',
        subscription_status: 'active',
        subscription_start: '2026-12-10T10:00:00.000Z',
        subscription_end: '2027-01-10T10:00:00.000Z',
      })),
      // Inscrits aujourd'hui à Niamey, la veille à l'heure UTC.
      ...Array.from({ length: 2 }, (_, i) => ({ id: `aujourdhui-${i}`, created_at: '2026-12-22T23:30:00.000Z', subscription_status: 'inactive' })),
    ],
    articles: [
      { id: 'article-1', title: 'Le franc CFA', status: 'published', published_at: '2026-11-02T10:00:00.000Z' },
      { id: 'article-2', title: 'La BRVM', status: 'published', published_at: '2026-12-02T10:00:00.000Z' },
    ],
  };
}

function connecter(erreur?: (appel: Appel) => unknown) {
  const base = baseFactice(tables(), { erreur });
  vi.mocked(requireAdmin).mockResolvedValue({ user: { id: 'admin' }, serviceClient: base.service } as never);
  return base;
}

const recu = getIPayChargeAmount;
const ENCAISSE_DECEMBRE = recu(5000) + 13500 + recu(5000);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MAINTENANT);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('les Statistiques (/api/admin/views)', () => {
  async function lire() {
    const { GET } = await import('@/app/api/admin/views/route');
    const reponse = definie(await GET());
    return { statut: reponse.status, corps: await reponse.json() };
  }

  it('compte toutes les vues des 30 jours, au-delà de 1 000, chacune à son jour de Niamey', async () => {
    connecter();
    const { statut, corps } = await lire();
    expect(statut).toBe(200);
    expect(corps.views).toEqual({ total: 2310, today: 1210, week: 2010, month: 2010 });
    expect(corps.dailyViews).toHaveLength(30);
    const parJour = Object.fromEntries(corps.dailyViews.map((j: { date: string; views: number }) => [j.date, j.views]));
    expect(parJour['2026-12-20']).toBe(800);
    expect(parJour['2026-12-22']).toBe(0);
    expect(parJour['2026-12-23']).toBe(1210);
    const somme = corps.dailyViews.reduce((s: number, j: { views: number }) => s + j.views, 0);
    expect(somme).toBe(corps.views.month);
  });

  it('classe les articles sur toutes leurs vues, pas sur les 1 000 premières', async () => {
    connecter();
    const { corps } = await lire();
    expect(corps.topArticles.slice(0, 2)).toEqual([
      { id: 'article-2', title: 'La BRVM', views: 1200 },
      { id: 'article-1', title: 'Le franc CFA', views: 800 },
    ]);
  });

  it('« Encaissé ce mois » : paiements validés à Niamey, frais d’iPay déduits', async () => {
    connecter();
    const { corps } = await lire();
    expect(corps.revenueThisMonth).toBe(ENCAISSE_DECEMBRE);
    expect(corps.users).toEqual({ total: 59, newThisMonth: 9, premiumActive: 3, conversionRate: 5.1 });
  });

  it('une lecture refusée fait échouer la réponse au lieu d’afficher des zéros', async () => {
    connecter((appel) => (appel.table === 'page_views' && appel.head ? { code: '57014', message: 'timeout' } : null));
    const { statut, corps } = await lire();
    expect(statut).toBe(500);
    expect(corps.error).toBe("Les statistiques n'ont pas pu être lues. Réessayez dans un instant.");
  });

  it('une page de vues refusée au milieu de la lecture fait aussi échouer la réponse', async () => {
    connecter((appel) => (appel.table === 'page_views' && !appel.head && (appel.plage?.[0] ?? 0) >= 1000 ? { code: '57014' } : null));
    const { statut } = await lire();
    expect(statut).toBe(500);
  });
});

describe('le Cockpit, Argent et Audience (/api/admin/overview)', () => {
  async function lire() {
    const { GET } = await import('@/app/api/admin/overview/route');
    const reponse = definie(await GET());
    return { statut: reponse.status, corps: await reponse.json() };
  }

  it('le même encaissé du mois que les Statistiques, et son évolution sur le mois dernier', async () => {
    connecter();
    const { statut, corps } = await lire();
    expect(statut).toBe(200);
    expect(corps.thisMonthRevenue).toBe(ENCAISSE_DECEMBRE);
    expect(corps.lastMonthRevenue).toBe(recu(50000));
    expect(corps.revenueGrowthPercent).toBe(Math.round(((ENCAISSE_DECEMBRE - recu(50000)) / recu(50000)) * 100));
    expect(corps.totalRevenue).toBe(ENCAISSE_DECEMBRE + recu(50000));
    expect(corps.monthlyRevenue.at(-1)).toEqual({ month: 'déc. 26', revenue: ENCAISSE_DECEMBRE });
  });

  it('aucune évolution inventée depuis zéro : null, pas « +100 % »', async () => {
    connecter();
    const { corps } = await lire();
    // Aucune vue en novembre, aucune hier, aucun inscrit en novembre ni hier.
    expect(corps.viewsLastMonth).toBe(0);
    expect(corps.viewsGrowthPercent).toBeNull();
    expect(corps.viewsTodayGrowthPercent).toBeNull();
    expect(corps.newUsersGrowthPercent).toBeNull();
    expect(corps.newUsersTodayGrowthPercent).toBeNull();
    expect(corps.revenueTodayGrowthPercent).toBeNull();
  });

  it('aujourd’hui et ce mois se comptent à Niamey', async () => {
    connecter();
    const { corps } = await lire();
    expect(corps.viewsToday).toBe(1210);
    expect(corps.viewsThisMonth).toBe(2010);
    expect(corps.newUsersToday).toBe(2);
    expect(corps.newUsersThisMonth).toBe(9);
    expect(corps.newPremiumThisMonth).toBe(3);
    expect(corps.viewsSparkline).toEqual([0, 0, 0, 800, 0, 0, 1210]);
  });

  it('l’article qui monte est le plus lu du mois, toutes ses vues comptées', async () => {
    connecter();
    const { corps } = await lire();
    expect(corps.topArticle).toEqual({ id: 'article-2', title: 'La BRVM', views: 1200 });
  });

  it('un nombre illisible fait échouer la réponse', async () => {
    connecter((appel) => (appel.table === 'user_profiles' && appel.head ? { code: '57014', message: 'timeout' } : null));
    const { statut, corps } = await lire();
    expect(statut).toBe(500);
    expect(corps.error).toBe("Les chiffres n'ont pas pu être lus. Réessayez dans un instant.");
  });
});
