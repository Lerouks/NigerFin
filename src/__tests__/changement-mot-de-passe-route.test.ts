import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Changer son mot de passe depuis « Mon compte » (23/12/2026). L'actuel est
// vérifié à part, puis le nouveau s'écrit avec la session du lecteur : le
// serveur d'authentification de Supabase garde alors cette session et ferme
// les autres. Écrit avec la clé de service, il les fermerait toutes, et le
// lecteur serait déconnecté juste après avoir lu « mis à jour ».

const updateUser = vi.fn(async (_attributs: unknown): Promise<{ data: object; error: { code?: string; message: string } | null }> => ({ data: {}, error: null }));
const updateUserById = vi.fn(async (_id: string, _attributs: unknown) => ({ data: {}, error: null }));
const signOut = vi.fn(async () => ({ error: null }));
const motDePasseCorrect = vi.fn(async () => true);
let utilisateur: Record<string, unknown>;

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: utilisateur } }), updateUser, signOut } }),
}));
vi.mock('@/lib/supabase', () => ({ createServiceClient: () => ({ auth: { admin: { updateUserById } } }) }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => ({ limited: false }) }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined) }));
vi.mock('@/lib/auth/verifier-mot-de-passe', () => ({ motDePasseCorrect }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: vi.fn(async () => ({ id: 'mail' })) }));
vi.mock('@/lib/emails/overrides', () => ({ applyOverridesTo: async (_cle: string, modele: unknown) => modele }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

const demande = (corps: unknown) =>
  new NextRequest(new Request('http://localhost/api/user/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  }));

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exemple.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'cle-anonyme';
  motDePasseCorrect.mockResolvedValue(true);
  utilisateur = {
    id: 'u1',
    email: 'lectrice@exemple.test',
    identities: [{ provider: 'email' }],
    app_metadata: {},
    user_metadata: { full_name: 'Aïcha Moussa' },
    last_sign_in_at: new Date().toISOString(),
  };
});

describe('POST /api/user/change-password', () => {
  it('écrit le nouveau mot de passe avec la session du lecteur, jamais avec la clé de service', async () => {
    const { POST } = await import('@/app/api/user/change-password/route');
    const res = await POST(demande({ currentPassword: 'ancien-Mot-2026', newPassword: 'nouveau-Mot-2027' }));
    expect(res.status).toBe(200);
    expect(updateUser).toHaveBeenCalledWith({ password: 'nouveau-Mot-2027' });
    expect(updateUserById).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith({ scope: 'others' });
  });

  it('ne change rien si le mot de passe actuel est faux', async () => {
    motDePasseCorrect.mockResolvedValue(false);
    const { POST } = await import('@/app/api/user/change-password/route');
    const res = await POST(demande({ currentPassword: 'faux-Mot-2026', newPassword: 'nouveau-Mot-2027' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Le mot de passe actuel est incorrect.');
    expect(updateUserById).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('dit clairement un refus de Supabase qui tient au mot de passe choisi', async () => {
    updateUser.mockResolvedValueOnce({ data: {}, error: { code: 'weak_password', message: 'Password is known to be weak' } });
    const { POST } = await import('@/app/api/user/change-password/route');
    const res = await POST(demande({ currentPassword: 'ancien-Mot-2026', newPassword: 'nouveau-Mot-2027' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Ce mot de passe est trop facile à deviner. Choisissez-en un autre.');
  });

  it('compte protégé par le code à six chiffres : dit où taper le code, jamais « session expirée »', async () => {
    // Relecture finale du 24/12/2026 : Supabase répond 401 insufficient_aal à
    // une session sans le code ; transmis tel quel, l'écran lisait « session
    // expirée », et « Réessayez » ne servait à rien.
    const refus = { code: 'insufficient_aal', message: 'AAL2 session is required to update email or password when MFA is enabled.' };
    updateUser.mockResolvedValueOnce({ data: {}, error: refus });
    const { POST } = await import('@/app/api/user/change-password/route');
    const res = await POST(demande({ currentPassword: 'ancien-Mot-2026', newPassword: 'nouveau-Mot-2027' }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('Ouvrez le Cockpit et tapez votre code à six chiffres, puis revenez changer votre mot de passe.');
    expect(updateUserById).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();

    utilisateur = { ...utilisateur, identities: [{ provider: 'google' }] };
    updateUser.mockResolvedValueOnce({ data: {}, error: refus });
    const creation = await POST(demande({ newPassword: 'nouveau-Mot-2027' }));
    expect(creation.status).toBe(403);
    expect((await creation.json()).error).toBe('Ouvrez le Cockpit et tapez votre code à six chiffres, puis revenez créer votre mot de passe.');
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('compte ouvert avec Google : le premier mot de passe passe par la session, le repère seul par la clé de service', async () => {
    utilisateur = { ...utilisateur, identities: [{ provider: 'google' }] };
    const { POST } = await import('@/app/api/user/change-password/route');
    const res = await POST(demande({ newPassword: 'nouveau-Mot-2027' }));
    expect(res.status).toBe(200);
    expect(updateUser).toHaveBeenCalledWith({ password: 'nouveau-Mot-2027' });
    expect(updateUserById).toHaveBeenCalledWith('u1', { app_metadata: { mot_de_passe_cree: true } });
    const attributs = updateUserById.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(attributs).not.toHaveProperty('password');
  });
});
