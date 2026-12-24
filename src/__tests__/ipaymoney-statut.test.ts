import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// État d'un paiement au retour d'iPay (23/12/2026) : « Mon compte » n'annonce
// « Paiement reçu » qu'une fois la demande validée, et ne lit que les
// demandes du lecteur connecté.

const filtres: Array<[string, unknown]> = [];
let reponse: { data: { status: string } | null; error: { message: string } | null };
let utilisateur: { id: string } | null;

const requete = {
  select: () => requete,
  eq: (colonne: string, valeur: unknown) => { filtres.push([colonne, valeur]); return requete; },
  maybeSingle: async () => reponse,
};

vi.mock('@/lib/supabase', () => ({
  createServerSupabaseClient: async () => ({ auth: { getUser: async () => ({ data: { user: utilisateur } }) } }),
  createServiceClient: () => ({ from: () => requete }),
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const demander = async (ref?: string) => {
  const { GET } = await import('@/app/api/ipaymoney/statut/route');
  return GET(new NextRequest(`http://localhost/api/ipaymoney/statut${ref ? `?ref=${ref}` : ''}`));
};

beforeEach(() => {
  filtres.length = 0;
  utilisateur = { id: 'u1' };
  reponse = { data: { status: 'pending' }, error: null };
});

describe('GET /api/ipaymoney/statut', () => {
  it('rend « valide », « en_attente » ou « echoue » selon la demande', async () => {
    reponse = { data: { status: 'verified' }, error: null };
    expect(await (await demander('NFI-1')).json()).toEqual({ statut: 'valide' });
    reponse = { data: { status: 'pending' }, error: null };
    expect(await (await demander('NFI-1')).json()).toEqual({ statut: 'en_attente' });
    reponse = { data: { status: 'rejected' }, error: null };
    expect(await (await demander('NFI-1')).json()).toEqual({ statut: 'echoue' });
  });

  it('ne lit que les demandes du lecteur connecté', async () => {
    await demander('NFI-1');
    expect(filtres).toContainEqual(['user_id', 'u1']);
    expect(filtres).toContainEqual(['transaction_number', 'NFI-1']);
  });

  it('refuse sans session, et sans référence', async () => {
    utilisateur = null;
    expect((await demander('NFI-1')).status).toBe(401);
    utilisateur = { id: 'u1' };
    expect((await demander()).status).toBe(400);
  });

  it('une référence inconnue ou d’un autre compte répond « introuvable »', async () => {
    reponse = { data: null, error: null };
    expect((await demander('NFI-2')).status).toBe(404);
  });
});
