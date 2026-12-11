import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// La double vérification des admins (étape 11, 11/12/2026). Une session admin
// ouverte avec le seul mot de passe (aal1) n'agit plus en admin : il faut le
// code à six chiffres (aal2), ou être l'app NFI du Mac, qui se présente avec
// son secret.

let utilisateur: { id: string; email: string } | null;
let niveau: 'aal1' | 'aal2' | undefined;
let role: string;
let entetes: Record<string, string>;
const SECRET = 'a'.repeat(64);

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers(entetes)),
}));

vi.mock('@/lib/supabase', () => {
  const service = {
    from: (table: string) => {
      const chaine = {
        select: () => chaine,
        eq: () => chaine,
        single: async () => ({ data: table === 'user_profiles' ? { role } : null, error: null }),
        insert: async () => ({ data: null, error: null }),
      };
      return chaine;
    },
  };
  return {
    createServerSupabaseClient: vi.fn(async () => ({
      auth: {
        getUser: async () => ({ data: { user: utilisateur } }),
        getClaims: async () => ({ data: niveau ? { claims: { aal: niveau } } : null, error: null }),
      },
    })),
    createServiceClient: vi.fn(() => service),
  };
});

beforeEach(() => {
  utilisateur = { id: '00000000-0000-4000-8000-000000000001', email: 'admin@exemple.test' };
  niveau = 'aal1';
  role = 'admin';
  entetes = {};
  vi.stubEnv('COCKPIT_SECRET', SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('requireAdmin', () => {
  it('refuse l’admin qui n’a donné que son mot de passe', async () => {
    const { requireAdmin } = await import('@/lib/admin-auth');
    const garde = await requireAdmin();
    expect(garde.error?.status).toBe(403);
    expect((await garde.error?.json())?.code).toBe('verification_requise');
  });

  it('laisse passer l’admin qui a tapé son code', async () => {
    niveau = 'aal2';
    const { requireAdmin } = await import('@/lib/admin-auth');
    const garde = await requireAdmin();
    expect(garde.error).toBeUndefined();
  });

  it('laisse passer l’app du Mac qui présente son secret', async () => {
    entetes = { 'x-nfi-app': SECRET };
    const { requireAdmin } = await import('@/lib/admin-auth');
    expect((await requireAdmin()).error).toBeUndefined();
  });

  it('refuse un secret faux, ou un secret trop court configuré par erreur', async () => {
    const { requireAdmin } = await import('@/lib/admin-auth');
    entetes = { 'x-nfi-app': 'b'.repeat(64) };
    expect((await requireAdmin()).error?.status).toBe(403);
    vi.stubEnv('COCKPIT_SECRET', 'court');
    entetes = { 'x-nfi-app': 'court' };
    expect((await requireAdmin()).error?.status).toBe(403);
  });

  it('refuse toujours un lecteur, même vérifié ou muni du secret', async () => {
    role = 'reader';
    niveau = 'aal2';
    entetes = { 'x-nfi-app': SECRET };
    const { requireAdmin } = await import('@/lib/admin-auth');
    const garde = await requireAdmin();
    expect(garde.error?.status).toBe(403);
  });

  it('refuse un visiteur sans session', async () => {
    utilisateur = null;
    const { requireAdmin } = await import('@/lib/admin-auth');
    const garde = await requireAdmin();
    expect(garde.error?.status).toBe(401);
  });
});
