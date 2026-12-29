import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const poses: { name: string; value: string; options: { maxAge?: number; httpOnly?: boolean } }[] = [];
const recus: { name: string; value: string }[] = [];
vi.mock('next/headers', () => ({
  cookies: async () => ({
    getAll: () => recus,
    set: (name: string, value: string, options: { maxAge?: number; httpOnly?: boolean }) => poses.push({ name, value, options }),
  }),
}));
const compte = { user: { id: 'u1', factors: [] as { status: string }[] } as { id: string; factors: { status: string }[] } | null, jeton: '' };
vi.mock('@/lib/supabase', () => ({
  createServiceClient: () => null,
  createServerSupabaseClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: compte.user } }),
      getSession: async () => ({ data: { session: compte.jeton ? { access_token: compte.jeton } : null } }),
    },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'u1', role: 'reader' } }) }) }) }),
  }),
}));
const { creer } = vi.hoisted(() => ({ creer: vi.fn() }));
vi.mock('@supabase/ssr', async (original) => ({ ...(await original<typeof import('@supabase/ssr')>()), createServerClient: creer }));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));

import { GET } from '@/app/api/user/profile/route';
import { cookiesDurables } from '@/lib/session-durable';
import { proxy } from '@/proxy';

/**
 * Safari efface après quelques jours sans visite un cookie écrit par la page. La lecture
 * du profil, juste après la connexion, renvoie la session avec sa vraie durée.
 */

const MAINTENANT = Date.parse('2026-12-29T10:00:00Z');
const jetonDe = (age: number, aal = 'aal1') =>
  ['e30', Buffer.from(JSON.stringify({ iat: MAINTENANT / 1000 - age, aal })).toString('base64url'), 's'].join('.');
const COOKIES = [
  { name: 'sb-exemple-auth-token.0', value: 'base64-aaa' },
  { name: 'sb-exemple-auth-token.1', value: 'bbb' },
  { name: 'sb-exemple-auth-token-code-verifier', value: 'secret' },
  { name: 'nfi_consentement', value: 'oui' },
];
const UN_AN = 365 * 24 * 3600;

describe('les cookies à renvoyer', () => {
  const lire = (age: number, options: { aal?: string; deuxEtapes?: boolean } = {}) =>
    cookiesDurables({ cookies: COOKIES, jeton: jetonDe(age, options.aal), deuxEtapes: options.deuxEtapes ?? false, maintenant: MAINTENANT });

  it('la session toute neuve, tous ses morceaux tels quels et rien d’autre, pour plus d’un an', () => {
    const sortie = lire(2);
    expect(sortie.map(({ name, value }) => ({ name, value }))).toEqual(COOKIES.slice(0, 2));
    for (const { options } of sortie) {
      expect(options.maxAge).toBeGreaterThan(UN_AN);
      // Le navigateur doit pouvoir la lire et la renouveler, comme avant.
      expect(options).toMatchObject({ path: '/', sameSite: 'lax', httpOnly: false });
    }
  });

  it('jamais une session de plus de cinq minutes : le navigateur a pu la remplacer', () => {
    expect(lire(299)).toHaveLength(2);
    expect(lire(301)).toEqual([]);
  });

  it('jamais celle d’un compte en deux étapes qui n’a pas donné son code', () => {
    expect(lire(2, { deuxEtapes: true })).toEqual([]);
    expect(lire(2, { deuxEtapes: true, aal: 'aal2' })).toHaveLength(2);
  });

  it('rien sans jeton lisible', () => {
    for (const jeton of [undefined, '', 'pas-un-jeton', 'a.b.c']) expect(cookiesDurables({ cookies: COOKIES, jeton, deuxEtapes: false, maintenant: MAINTENANT })).toEqual([]);
  });
});

describe('la lecture du profil', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: MAINTENANT, toFake: ['Date'] });
    poses.length = 0;
    recus.splice(0, recus.length, ...COOKIES);
    compte.user = { id: 'u1', factors: [] };
  });
  afterEach(() => vi.useRealTimers());

  it('juste après la connexion, renvoie la session avec sa vraie durée', async () => {
    compte.jeton = jetonDe(1);
    expect((await GET()).status).toBe(200);
    expect(poses.map((c) => c.name)).toEqual(['sb-exemple-auth-token.0', 'sb-exemple-auth-token.1']);
  });

  it('plus tard, ou sans compte, ne touche à aucun cookie', async () => {
    compte.jeton = jetonDe(1800);
    expect((await GET()).status).toBe(200);
    compte.user = null;
    compte.jeton = jetonDe(1);
    expect((await GET()).status).toBe(401);
    expect(poses).toEqual([]);
  });
});

describe('une session renouvelée par le proxy', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('part au navigateur et arrive à la page, à la place de l’ancienne', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://exemple.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'cle');
    type Options = { cookies: { setAll: (c: { name: string; value: string; options?: object }[]) => void } };
    creer.mockImplementation((_url: string, _cle: string, { cookies }: Options) => ({
      auth: {
        getUser: async () => {
          cookies.setAll([{ name: 'sb-exemple-auth-token', value: 'neuve', options: { path: '/', maxAge: UN_AN } }]);
          return { data: { user: { id: 'u1' } } };
        },
      },
    }));
    const reponse = await proxy(new NextRequest('https://nfireport.com/api/health', { headers: { cookie: 'autre=1; sb-exemple-auth-token=ancienne' } }));
    expect(reponse.headers.get('set-cookie')).toContain('sb-exemple-auth-token=neuve');
    const transmis = reponse.headers.get('x-middleware-request-cookie');
    expect(transmis).toContain('sb-exemple-auth-token=neuve');
    expect(transmis).toContain('autre=1');
    expect(transmis).not.toContain('ancienne');
  });
});
