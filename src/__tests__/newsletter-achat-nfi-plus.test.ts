import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Un achat NFI+ inscrit le lecteur à la newsletter, mais ne réinscrit jamais
 * une adresse qui s'en est retirée, qui a rebondi ou qui s'est plainte : payer
 * n'est pas redemander la newsletter (07/12/2026).
 */

let existante: Record<string, unknown> | null;
const toutes: Array<{ table: string; op: 'insert' | 'update'; valeur: unknown }> = [];
/** Les écritures sur la liste des abonnés seulement (le profil suit à part). */
const ecritures = () => toutes.filter((e) => e.table === 'newsletter_subscribers').map(({ op, valeur }) => ({ op, valeur }));

function builder(table: string) {
  const b: Record<string, unknown> = {};
  Object.assign(b, {
    select: () => b,
    eq: () => b,
    limit: () => b,
    maybeSingle: async () => ({ data: table === 'newsletter_subscribers' ? existante : null, error: null }),
    insert: (valeur: unknown) => { toutes.push({ table, op: 'insert', valeur }); return b; },
    update: (valeur: unknown) => { toutes.push({ table, op: 'update', valeur }); return b; },
    single: async () => ({ data: { id: 'nouvel-abonne' }, error: null }),
    then: (ok: (v: unknown) => void) => ok({ data: null, error: null }),
  });
  return b;
}

vi.mock('@/lib/supabase', () => ({ createServiceClient: () => ({ from: (table: string) => builder(table) }) }));

describe('upsertNewsletterSubscriber après un achat NFI+', () => {
  beforeEach(() => {
    toutes.length = 0;
    existante = null;
  });

  it.each(['unsubscribed', 'bounced', 'complained'])('une adresse « %s » n’est pas réinscrite', async (status) => {
    existante = { id: 'abonne-1', status, unsubscribed_at: '2026-11-01T00:00:00Z', source: 'footer' };
    const { upsertNewsletterSubscriber } = await import('@/lib/newsletter/subscribers');
    const resultat = await upsertNewsletterSubscriber({ email: 'lecteur@exemple.test', source: 'premium_upgrade', userId: 'u-1' });
    expect(resultat).toEqual({ id: 'abonne-1', isNew: false, reactivated: false });
    expect(toutes).toHaveLength(0);
  });

  it('une adresse inconnue est inscrite', async () => {
    const { upsertNewsletterSubscriber } = await import('@/lib/newsletter/subscribers');
    const resultat = await upsertNewsletterSubscriber({ email: 'Lecteur@Exemple.test', source: 'premium_upgrade', userId: 'u-1' });
    expect(resultat.isNew).toBe(true);
    expect(ecritures()).toEqual([{ op: 'insert', valeur: expect.objectContaining({ email: 'lecteur@exemple.test', source: 'premium_upgrade' }) }]);
  });

  it('un désabonné qui se réinscrit lui-même par le formulaire revient', async () => {
    existante = { id: 'abonne-1', status: 'unsubscribed', unsubscribed_at: '2026-11-01T00:00:00Z', source: 'footer' };
    const { upsertNewsletterSubscriber } = await import('@/lib/newsletter/subscribers');
    const resultat = await upsertNewsletterSubscriber({ email: 'lecteur@exemple.test', source: 'footer' });
    expect(resultat.reactivated).toBe(true);
    expect(ecritures()[0]).toEqual({ op: 'update', valeur: expect.objectContaining({ status: 'active' }) });
  });
});
