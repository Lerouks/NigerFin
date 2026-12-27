import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient, type Session, type User } from '@supabase/supabase-js';
import type { UserProfile } from '@/types';

vi.mock('@supabase/ssr', () => ({ createServerClient: vi.fn(), createBrowserClient: (_url: string, _cle: string, options: unknown) => options }));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));

import { compteEnApercu, envoiEnApercu, profilDesCookies, PROFILS, RIEN_NE_PART } from '@/lib/apercu';
import { phraseErreurAuth } from '@/lib/auth/messages';
import { proxy } from '@/proxy';

/**
 * « Voir le site comme » : l'administration a les droits du lecteur choisi, et
 * rien de ce qu'elle touche ne part (mail, commentaire, paiement).
 */

const MAINTENANT = Date.parse('2026-12-27T10:00:00Z');
const REEL = {
  user: { id: 'u' } as User,
  session: { access_token: 't' } as Session,
  profile: { id: 'u', full_name: 'Aïcha Moussa', role: 'admin', newsletter_subscribed: true } as unknown as UserProfile,
};
const vu = (cle: (typeof PROFILS)[number]['cle']) => compteEnApercu(cle, REEL, MAINTENANT);

describe('le compte tel que le site le voit', () => {
  it('un visiteur n’a ni session, ni compte, ni profil', () => {
    expect(vu('visiteur')).toEqual({ user: null, session: null, profile: null });
  });

  it('un compte gratuit ne reçoit pas Le Relevé NFI et n’a rien payé', () => {
    expect(vu('gratuit').profile).toMatchObject({ role: 'reader', newsletter_subscribed: false, subscription_status: 'inactive', subscription_end: null });
  });

  it('un abonné du Relevé NFI n’est pas membre', () => {
    expect(vu('abonne').profile).toMatchObject({ role: 'reader', newsletter_subscribed: true, subscription_status: 'inactive' });
  });

  it('un membre NFI+ a une durée en cours', () => {
    const { profile } = vu('membre');
    expect(profile).toMatchObject({ role: 'premium', subscription_status: 'active' });
    expect(Date.parse(profile!.subscription_end!)).toBeGreaterThan(MAINTENANT);
  });

  it('aucun profil ne garde le rôle d’administration, ni ne change le vrai compte', () => {
    for (const { cle } of PROFILS) expect(vu(cle).profile?.role).not.toBe('admin');
    expect(REEL.profile.role).toBe('admin');
  });
});

describe('le cookie', () => {
  it('ne nomme que les quatre lecteurs prévus', () => {
    expect(profilDesCookies('a=1; nfi_apercu=membre; b=2')).toBe('membre');
    expect(profilDesCookies('nfi_apercu=visiteur')).toBe('visiteur');
    for (const cookies of ['', 'nfi_apercu=', 'nfi_apercu=admin', 'autre_nfi_apercu=membre']) expect(profilDesCookies(cookies), cookies).toBeNull();
  });
});

describe('ce qui ne part pas', () => {
  it('tout envoi du site, sauf ceux du Cockpit', () => {
    for (const chemin of ['/api/newsletter', '/api/comments', '/api/ipaymoney/checkout', '/api/contact', '/api/user/profile', '/api/track']) {
      expect(envoiEnApercu('POST', chemin, 'visiteur'), chemin).toBe(true);
    }
    expect(envoiEnApercu('DELETE', '/api/likes', 'gratuit')).toBe(true);
    expect(envoiEnApercu('PUT', '/api/admin/nfi-plus', 'visiteur')).toBe(false);
  });

  it('les lectures passent, et un lecteur ordinaire n’est jamais concerné', () => {
    expect(envoiEnApercu('GET', '/api/articles/x/content', 'membre')).toBe(false);
    expect(envoiEnApercu('POST', '/api/newsletter', undefined)).toBe(false);
    expect(envoiEnApercu('POST', '/articles/x', 'visiteur')).toBe(false);
  });
});

describe('le client Supabase du navigateur', () => {
  const partis: string[] = [];
  const client = async (cookies: string) => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://exemple.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'cle');
    vi.stubGlobal('document', { cookie: cookies });
    vi.stubGlobal('fetch', async (adresse: string) => {
      partis.push(adresse);
      return Response.json({});
    });
    const { createBrowserSupabaseClient } = await import('@/lib/supabase-browser');
    return (createBrowserSupabaseClient() as unknown as { global: { fetch: typeof fetch } }).global.fetch;
  };

  afterEach(() => {
    partis.length = 0;
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('en aperçu, aucun mail ni connexion ne part, et la phrase est celle du proxy', async () => {
    const demander = await client('nfi_apercu=visiteur');
    for (const chemin of ['recover', 'signup', 'resend', 'token?grant_type=password', 'user']) {
      const reponse = await demander(`https://exemple.supabase.co/auth/v1/${chemin}`, { method: 'POST' });
      expect(reponse.status, chemin).toBe(400);
      expect(await reponse.json()).toEqual({ error_code: 'apercu', msg: RIEN_NE_PART });
    }
    expect(partis).toEqual([]);
    expect(phraseErreurAuth({ message: 'x', code: 'apercu' })).toBe(RIEN_NE_PART);
  });

  it('la session de l’administration se lit et se renouvelle, et un lecteur ordinaire envoie tout', async () => {
    let demander = await client('nfi_apercu=visiteur');
    await demander('https://exemple.supabase.co/auth/v1/user');
    await demander('https://exemple.supabase.co/auth/v1/token?grant_type=refresh_token', { method: 'POST' });
    demander = await client('');
    await demander('https://exemple.supabase.co/auth/v1/recover', { method: 'POST' });
    expect(partis).toHaveLength(3);
  });
});

describe('le proxy', () => {
  it('refuse l’envoi avec la phrase de l’aperçu, avant de toucher à la base', async () => {
    const reponse = await proxy(
      new NextRequest('https://nfireport.com/api/newsletter', { method: 'POST', headers: { cookie: 'nfi_apercu=visiteur' } }),
    );
    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: RIEN_NE_PART });
    expect(reponse.headers.get('cache-control')).toBe('private, no-store');
    expect(createServerClient).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
  });
});
