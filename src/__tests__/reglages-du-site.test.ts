import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Réglages du site et bandeau flash (src/lib/site-data.ts), 23/12/2026 : une
// panne passagère de la base n'est plus gardée une heure en cache à la place
// du vrai réglage. La lecture lève, le dernier état connu de l'instance est
// rejoué, et la base n'est redemandée qu'une minute plus tard.

const reponses: Array<{ data: unknown; error: { message: string } | null }> = [];
const createClient = vi.fn(() => {
  const requete = {
    select: () => requete,
    eq: () => requete,
    order: () => requete,
    limit: () => requete,
    maybeSingle: async () => reponses.shift() ?? { data: null, error: { message: 'aucune réponse prévue' } },
  };
  return { from: () => requete };
});

vi.mock('@supabase/supabase-js', () => ({ createClient }));
// Le cache de Next est neutralisé : chaque appel relit la base.
vi.mock('next/cache', () => ({ unstable_cache: <T extends (...a: never[]) => unknown>(fn: T) => fn }));

async function module() {
  vi.resetModules();
  return import('@/lib/site-data');
}

beforeEach(() => {
  reponses.length = 0;
  createClient.mockClear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-23T12:00:00Z'));
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exemple.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'cle-publique';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getSiteFeatures', () => {
  it('ne contacte aucune base au build de contrôle (adresse factice)', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder';
    const { getSiteFeatures } = await module();
    const reglages = await getSiteFeatures();
    expect(createClient).not.toHaveBeenCalled();
    expect(reglages.marketTickerEnabled).toBe(true);
  });

  it('rejoue le dernier réglage connu pendant une panne, puis relit la base une minute après', async () => {
    const { getSiteFeatures } = await module();
    reponses.push({ data: { market_ticker_enabled: false, prelaunch_enabled: false }, error: null });
    expect(await getSiteFeatures()).toEqual({ marketTickerEnabled: false, prelaunchEnabled: false });

    reponses.push({ data: null, error: { message: 'fetch failed' } });
    expect(await getSiteFeatures()).toEqual({ marketTickerEnabled: false, prelaunchEnabled: false });
    expect(createClient).toHaveBeenCalledTimes(2);

    // Pendant la minute qui suit l'échec, la base n'est pas redemandée.
    expect(await getSiteFeatures()).toEqual({ marketTickerEnabled: false, prelaunchEnabled: false });
    expect(createClient).toHaveBeenCalledTimes(2);

    vi.setSystemTime(new Date('2026-12-23T12:01:01Z'));
    reponses.push({ data: { market_ticker_enabled: true, prelaunch_enabled: false }, error: null });
    expect(await getSiteFeatures()).toEqual({ marketTickerEnabled: true, prelaunchEnabled: false });
    expect(createClient).toHaveBeenCalledTimes(3);
  });
});

describe('getFlashBanner', () => {
  it('sans ligne en base, aucun bandeau ; une panne garde le dernier bandeau lu', async () => {
    const { getFlashBanner } = await module();
    reponses.push({ data: null, error: null });
    expect(await getFlashBanner()).toEqual({ enabled: false, items: [] });

    vi.setSystemTime(new Date('2026-12-23T12:05:00Z'));
    reponses.push({ data: { enabled: true, items: [{ tag: 'BRVM', text: 'Séance record' }, { tag: 3 }, { tag: 'UEMOA', text: '  ' }] }, error: null });
    expect(await getFlashBanner()).toEqual({ enabled: true, items: [{ tag: 'BRVM', text: 'Séance record' }] });

    reponses.push({ data: null, error: { message: 'fetch failed' } });
    expect(await getFlashBanner()).toEqual({ enabled: true, items: [{ tag: 'BRVM', text: 'Séance record' }] });
  });
});
