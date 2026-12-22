import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { FausseBase } from './helpers/fausse-base';
import { FauxResend } from './helpers/faux-resend';

/**
 * Les avis de Resend sur un numéro du Relevé NFI (/api/webhooks/resend) : reçu,
 * ouvert, rebond, indésirable, et les désabonnements faits avec le bouton de
 * Gmail ou de l'iPhone. Les formes suivent la documentation de Resend du
 * 20/12/2026.
 */

const base = new FausseBase();
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => base) }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

const { SECRET } = vi.hoisted(() => {
  const SECRET = `whsec_${Buffer.from('un secret d’essai').toString('base64')}`;
  process.env.RESEND_WEBHOOK_SIGNING_SECRET = SECRET;
  return { SECRET };
});

import { POST } from '@/app/api/webhooks/resend/route';

const NUMERO = '00000000-0000-4000-8000-000000000001';
const ENVOI_PLUS = '8b146471-e88e-4322-86af-016cd36fd216';
const ENVOI_GRATUIT = '9c146471-e88e-4322-86af-016cd36fd217';

let resend: FauxResend;

function recevoir(type: string, data: Record<string, unknown>, avisId: string = crypto.randomUUID()) {
  const corps = JSON.stringify({ type, created_at: new Date().toISOString(), data });
  const heure = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac('sha256', Buffer.from(SECRET.slice(6), 'base64')).update(`${avisId}.${heure}.${corps}`).digest('base64');
  return POST(new NextRequest('https://nfireport.com/api/webhooks/resend', {
    method: 'POST',
    body: corps,
    headers: { 'svix-id': avisId, 'svix-timestamp': heure, 'svix-signature': `v1,${signature}` },
  }));
}
const avisDuNumero = (type: string, plus: Record<string, unknown> = {}, avisId?: string) =>
  recevoir(type, { broadcast_id: ENVOI_GRATUIT, email_id: 'mail-1', to: ['lecteur@exemple.test'], subject: 'Le numéro', ...plus }, avisId);

const abonne = () => base.lignes('newsletter_subscribers')[0]!;
const numero = () => base.lignes('newsletter_issues')[0]!;
const evenements = () => base.lignes('newsletter_events');

beforeEach(() => {
  vi.clearAllMocks();
  resend = new FauxResend();
  vi.stubGlobal('fetch', vi.fn(resend.fetch));
  process.env.RESEND_API_KEY = 're_essai';
  base.panne = () => null;
  base.uniques = { newsletter_events: ['avis_id'] };
  base.tables = {
    newsletter_issues: [{ id: NUMERO, envoi_premium_id: ENVOI_PLUS, envoi_free_id: ENVOI_GRATUIT, delivered_count: 0, opened_count: 0, clicked_count: 0, bounced_count: 0 }],
    newsletter_subscribers: [{ id: 's1', email: 'lecteur@exemple.test', status: 'active', user_id: 'u1' }],
    user_profiles: [{ id: 'u1', newsletter_subscribed: true }],
    newsletter_events: [],
    transactional_email_events: [],
  };
});

afterEach(() => {
  delete process.env.RESEND_API_KEY;
  vi.unstubAllGlobals();
});

describe('le suivi d’un numéro', () => {
  it('un mail reçu est rangé sur son numéro et son abonné, sans recopier l’adresse', async () => {
    const reponse = await avisDuNumero('email.delivered');
    expect(await reponse.json()).toMatchObject({ ok: true, kind: 'newsletter', resultat: 'enregistre' });
    expect(evenements()).toEqual([expect.objectContaining({
      issue_id: NUMERO, subscriber_id: 's1', event_type: 'delivered', meta: { resend_id: 'mail-1', version: 'free' },
    })]);
    expect(JSON.stringify(evenements())).not.toContain('exemple.test');
    expect(numero().delivered_count).toBe(1);
  });

  it('la version NFI+ est reconnue à son propre envoi', async () => {
    await avisDuNumero('email.opened', { broadcast_id: ENVOI_PLUS });
    expect(evenements()[0]).toMatchObject({ event_type: 'opened', meta: { version: 'premium' } });
  });

  it('le même avis livré deux fois ne compte qu’une fois', async () => {
    await avisDuNumero('email.opened', {}, 'msg_1');
    const second = await avisDuNumero('email.opened', {}, 'msg_1');
    expect(await second.json()).toMatchObject({ resultat: 'doublon' });
    expect(evenements()).toHaveLength(1);
    expect(numero().opened_count).toBe(1);
  });

  it('un lien cliqué est gardé sans son jeton personnel', async () => {
    await avisDuNumero('email.clicked', { click: { link: 'https://nfireport.com/api/newsletter/unsubscribe?token=secret' } });
    expect(evenements()[0]!.meta).toMatchObject({ lien: 'https://nfireport.com/api/newsletter/unsubscribe' });
    expect(numero().clicked_count).toBe(1);
  });

  it('un lecteur qui n’est plus en base compte quand même dans les chiffres du numéro', async () => {
    base.tables.newsletter_subscribers = [];
    await avisDuNumero('email.delivered');
    expect(evenements()[0]).toMatchObject({ issue_id: NUMERO, subscriber_id: null });
  });

  it('un envoi groupé qui n’est pas un de nos numéros est ignoré', async () => {
    const reponse = await avisDuNumero('email.opened', { broadcast_id: crypto.randomUUID() });
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toMatchObject({ resultat: 'inconnu' });
    expect(evenements()).toHaveLength(0);
    await avisDuNumero('email.opened', { broadcast_id: 'x),id.eq.1' });
    expect(evenements()).toHaveLength(0);
  });

  it('la base refuse : réponse 500, pour que Resend redonne l’avis', async () => {
    base.panne = (t) => (t === 'ranger_avis_newsletter' ? { code: 'XX000', message: 'panne' } : null);
    expect((await avisDuNumero('email.opened')).status).toBe(500);
    expect(numero().opened_count).toBe(0);
  });

  it('un avis non signé est refusé', async () => {
    const reponse = await POST(new NextRequest('https://nfireport.com/api/webhooks/resend', { method: 'POST', body: '{}' }));
    expect(reponse.status).toBe(403);
  });

  it('l’ancien secret partagé n’ouvre plus la porte : un avis sans identifiant compterait deux fois', async () => {
    process.env.RESEND_WEBHOOK_SECRET = 'ancien-secret';
    try {
      const corps = JSON.stringify({ type: 'email.opened', created_at: new Date().toISOString(), data: { broadcast_id: ENVOI_GRATUIT, to: ['lecteur@exemple.test'] } });
      for (const entete of [{ 'x-webhook-secret': 'ancien-secret' }, { authorization: 'Bearer ancien-secret' }] as Record<string, string>[]) {
        const reponse = await POST(new NextRequest('https://nfireport.com/api/webhooks/resend', { method: 'POST', body: corps, headers: entete }));
        expect(reponse.status).toBe(403);
      }
      expect(evenements()).toHaveLength(0);
    } finally {
      delete process.env.RESEND_WEBHOOK_SECRET;
    }
  });
});

describe('une adresse qui ne doit plus rien recevoir', () => {
  it.each([
    ['email.bounced', { bounce: { type: 'Permanent', subType: 'General' } }, 'bounced'],
    ['email.complained', {}, 'complained'],
  ])('%s la retire de la liste et du compte', async (type, plus, statut) => {
    await avisDuNumero(type, plus);
    expect(abonne()).toMatchObject({ status: statut });
    expect(base.lignes('user_profiles')[0]).toMatchObject({ newsletter_subscribed: false });
  });

  it.each(['Temporary', 'Transient', 'Undetermined', undefined])('un rebond %s (boîte pleine, cause inconnue) ne retire personne, mais compte', async (type) => {
    await avisDuNumero('email.bounced', { bounce: { type } });
    expect(abonne()).toMatchObject({ status: 'active' });
    expect(evenements()).toHaveLength(1);
    expect(numero().bounced_count).toBe(1);
  });

  it('une plainte l’emporte sur un désabonnement, un rebond ne l’efface jamais', async () => {
    abonne().status = 'unsubscribed';
    await avisDuNumero('email.complained');
    expect(abonne().status).toBe('complained');
    await avisDuNumero('email.bounced', { bounce: { type: 'Permanent' } });
    expect(abonne().status).toBe('complained');
  });
});

describe('un désabonnement fait avec le bouton de la messagerie', () => {
  const contact = (unsubscribed: boolean) => {
    const c = resend.poserContact('lecteur@exemple.test', null, unsubscribed);
    return recevoir('contact.updated', { id: c.id, email: 'Lecteur@Exemple.test', unsubscribed, segment_ids: [] });
  };

  it('désabonne en base, puis efface le contact chez Resend', async () => {
    expect((await contact(true)).status).toBe(200);
    expect(abonne()).toMatchObject({ status: 'unsubscribed' });
    expect(abonne().unsubscribed_at).toBeTruthy();
    expect(base.lignes('user_profiles')[0]).toMatchObject({ newsletter_subscribed: false });
    expect(resend.contacts).toHaveLength(0);
  });

  it('n’efface jamais une plainte', async () => {
    abonne().status = 'complained';
    await contact(true);
    expect(abonne().status).toBe('complained');
  });

  it('un contact mis à jour par nos propres envois ne change rien', async () => {
    expect(await (await contact(false)).json()).toEqual({ ignored: true });
    expect(abonne().status).toBe('active');
    expect(resend.contacts).toHaveLength(1);
  });

  it('Resend ne répond pas : le lecteur est désabonné, et l’avis reviendra pour le contact', async () => {
    resend.panne = (d) => (d.startsWith('DELETE') ? { quand: 'avant', quoi: 'coupure' } : null);
    expect((await contact(true)).status).toBe(500);
    expect(abonne().status).toBe('unsubscribed');
    expect(resend.nombreDe(/^DELETE/)).toBe(1);
  });
});

it('les mails du site gardent leur propre suivi', async () => {
  const reponse = await recevoir('email.delivered', { email_id: 'm', to: ['lecteur@exemple.test'], tags: { nfi_email_type: 'facture', nfi_user_id: 'u1' } });
  expect(await reponse.json()).toEqual({ ok: true, kind: 'transactional' });
  expect(base.lignes('transactional_email_events')[0]).toMatchObject({ email_type: 'facture', user_id: 'u1', event_type: 'delivered' });
  expect(evenements()).toHaveLength(0);
});
