import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Liste d'attente du pré-lancement : la page promet « Votre adresse ne sert
 * qu'à vous prévenir de l'ouverture ». Ces adresses ne reçoivent donc pas la
 * newsletter, sauf si la personne s'y abonne elle-même ensuite (décision du
 * propriétaire, 23/11/2026).
 */

let existant: Record<string, unknown> | null = null;
const majs: Record<string, unknown>[] = [];

// Aucune de ces adresses n'a de compte : la recherche du compte de l'adresse
// (table user_profiles) ne trouve rien et ne doit rien écrire.
const service = {
  from: (table: string) =>
    table === 'user_profiles'
      ? {
          select: () => ({ eq: () => ({ limit: async () => ({ data: [], error: null }) }) }),
          update: () => {
            throw new Error('aucun compte ne doit être touché');
          },
        }
      : {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: existant, error: null }) }),
          }),
          update: (valeurs: Record<string, unknown>) => ({
            eq: async () => {
              majs.push(valeurs);
              return { error: null };
            },
          }),
          insert: () => ({ select: () => ({ single: async () => ({ data: { id: 'nouveau' }, error: null }) }) }),
        },
};

vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => service) }));

import {
  abonnementParJeton,
  lienDesinscription,
  reabonnerParJeton,
  recoitLaNewsletter,
  SOURCE_LISTE_ATTENTE,
  unsubscribeBy,
  upsertNewsletterSubscriber,
} from '@/lib/newsletter/subscribers';

beforeEach(() => {
  existant = null;
  majs.length = 0;
});

describe('qui reçoit la newsletter', () => {
  it('pas une adresse venue seulement de la page d’attente', () => {
    expect(SOURCE_LISTE_ATTENTE).toBe('prelaunch');
    expect(recoitLaNewsletter('prelaunch')).toBe(false);
  });

  it('les autres inscriptions, y compris sans source connue', () => {
    expect(recoitLaNewsletter('form_home')).toBe(true);
    expect(recoitLaNewsletter('signup')).toBe(true);
    expect(recoitLaNewsletter(null)).toBe(true);
    expect(recoitLaNewsletter(undefined)).toBe(true);
  });
});

describe('une personne de la liste d’attente qui s’abonne ensuite à la newsletter', () => {
  it('son choix est enregistré : elle reçoit la newsletter et le mail de bienvenue', async () => {
    existant = { id: 'a1', status: 'active', unsubscribed_at: null, source: 'prelaunch' };
    const r = await upsertNewsletterSubscriber({ email: 'lecteur@exemple.test', source: 'form_home' });
    expect(r).toEqual({ id: 'a1', isNew: false, reactivated: true });
    expect(majs).toHaveLength(1);
    expect(majs[0]).toMatchObject({ source: 'form_home' });
    expect(typeof majs[0]!.opt_in_at).toBe('string');
  });

  it('une nouvelle inscription sur la page d’attente ne change rien', async () => {
    existant = { id: 'a1', status: 'active', unsubscribed_at: null, source: 'prelaunch' };
    const r = await upsertNewsletterSubscriber({ email: 'lecteur@exemple.test', source: 'prelaunch' });
    expect(r).toEqual({ id: 'a1', isNew: false, reactivated: false });
    expect(majs).toHaveLength(0);
  });

  it('une adresse qui nous a classés en indésirable n’est jamais réinscrite, même des mois après', async () => {
    const ilYaUnAn = new Date(Date.now() - 365 * 24 * 3600 * 1000).toISOString();
    existant = { id: 'c3', status: 'complained', unsubscribed_at: ilYaUnAn, source: 'form_home' };
    for (const source of ['prelaunch', 'form_home']) {
      const r = await upsertNewsletterSubscriber({ email: 'plainte@exemple.test', source });
      expect(r).toEqual({ id: 'c3', isNew: false, reactivated: false });
    }
    expect(majs).toHaveLength(0);
  });

  it('une adresse en rebond attend 30 jours avant d’être réinscrite', async () => {
    const ilYaDixJours = new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString();
    existant = { id: 'd4', status: 'bounced', unsubscribed_at: ilYaDixJours, source: 'prelaunch' };
    expect(await upsertNewsletterSubscriber({ email: 'rebond@exemple.test', source: 'prelaunch' }))
      .toEqual({ id: 'd4', isNew: false, reactivated: false });
    expect(majs).toHaveLength(0);

    existant = { ...existant, unsubscribed_at: new Date(Date.now() - 40 * 24 * 3600 * 1000).toISOString() };
    expect(await upsertNewsletterSubscriber({ email: 'rebond@exemple.test', source: 'prelaunch' }))
      .toEqual({ id: 'd4', isNew: false, reactivated: true });
    expect(majs[0]).toMatchObject({ status: 'active' });
  });

  it('un abonné de la newsletter qui passe par la page d’attente reste abonné', async () => {
    existant = { id: 'b2', status: 'active', unsubscribed_at: null, source: 'form_home' };
    const r = await upsertNewsletterSubscriber({ email: 'abonne@exemple.test', source: 'prelaunch' });
    expect(r).toEqual({ id: 'b2', isNew: false, reactivated: false });
    expect(majs).toHaveLength(0);
  });
});

const JETON = '11111111-2222-3333-4444-555555555555';

describe('se désabonner de la newsletter par le jeton d’un mail', () => {
  it('un abonné de la newsletter est désabonné', async () => {
    existant = { id: 'b2', status: 'active', user_id: null, source: 'form_home' };
    const r = await unsubscribeBy('unsubscribe_token', JETON);
    expect(r).toEqual({ found: true, alreadyUnsubscribed: false });
    expect(majs[0]).toMatchObject({ status: 'unsubscribed' });
  });

  it('la liste d’attente ne se quitte pas : son adresse est traitée comme inconnue', async () => {
    existant = { id: 'a1', status: 'active', user_id: null, source: 'prelaunch' };
    const r = await unsubscribeBy('unsubscribe_token', JETON);
    expect(r).toEqual({ found: false, alreadyUnsubscribed: false });
    expect(majs).toHaveLength(0);
  });

  it('un deuxième désabonnement ne change rien', async () => {
    existant = { id: 'b2', status: 'unsubscribed', user_id: null, source: 'form_home' };
    const r = await unsubscribeBy('unsubscribe_token', JETON);
    expect(r).toEqual({ found: true, alreadyUnsubscribed: true });
    expect(majs).toHaveLength(0);
  });

  it('la page lit l’adresse et l’état d’un abonné de la newsletter, jamais ceux de la liste d’attente', async () => {
    existant = { email: 'lecteur@exemple.test', status: 'active', source: 'form_home' };
    expect(await abonnementParJeton(JETON)).toEqual({ email: 'lecteur@exemple.test', status: 'active' });
    existant = { email: 'attente@exemple.test', status: 'active', source: 'prelaunch' };
    expect(await abonnementParJeton(JETON)).toBeNull();
    existant = null;
    expect(await abonnementParJeton(JETON)).toBeNull();
  });
});

describe('se réabonner depuis la page (« Vous changez d’avis ? »)', () => {
  it('une adresse désabonnée par elle-même revient, sans aucun mail', async () => {
    existant = { id: 'b2', status: 'unsubscribed', user_id: null, source: 'form_home' };
    expect(await reabonnerParJeton(JETON)).toEqual({ found: true, reabonne: true });
    expect(majs[0]).toMatchObject({ status: 'active', unsubscribed_at: null });
    expect(typeof majs[0]!.opt_in_at).toBe('string');
  });

  it('jamais une adresse qui nous a classés en indésirable, ni une adresse en rebond', async () => {
    for (const status of ['complained', 'bounced']) {
      existant = { id: 'c3', status, user_id: null, source: 'form_home' };
      expect(await reabonnerParJeton(JETON)).toEqual({ found: true, reabonne: false });
    }
    expect(majs).toHaveLength(0);
  });

  it('rien pour une adresse déjà abonnée, ni pour une adresse de la liste d’attente', async () => {
    existant = { id: 'b2', status: 'active', user_id: null, source: 'form_home' };
    expect(await reabonnerParJeton(JETON)).toEqual({ found: true, reabonne: false });
    existant = { id: 'a1', status: 'unsubscribed', user_id: null, source: 'prelaunch' };
    expect(await reabonnerParJeton(JETON)).toEqual({ found: false, reabonne: false });
    expect(majs).toHaveLength(0);
  });

  it('le lien de désinscription d’une adresse porte son jeton', async () => {
    existant = { unsubscribe_token: '11111111-2222-3333-4444-555555555555' };
    expect(await lienDesinscription('a1')).toMatch(/\/api\/newsletter\/unsubscribe\?token=11111111-2222-3333-4444-555555555555$/);
    existant = null;
    expect(await lienDesinscription('a1')).toBeUndefined();
  });
});
