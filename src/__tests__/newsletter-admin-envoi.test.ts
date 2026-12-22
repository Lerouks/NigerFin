import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { FausseBase } from './helpers/fausse-base';

/**
 * Les routes d'administration d'un numéro du Relevé NFI : l'enregistrer, le
 * programmer, l'envoyer, et le passage de chaque matin.
 */

const base = new FausseBase();
const { envoyer, admin } = vi.hoisted(() => ({ envoyer: vi.fn(), admin: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => base) }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: admin }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined) }));
vi.mock('@/lib/corbeille', () => ({ mettreALaCorbeille: vi.fn() }));
vi.mock('@/lib/newsletter/send', async (original) => ({ ...(await original<object>()), sendNewsletterIssue: envoyer }));

import * as Sentry from '@sentry/nextjs';
import { logAuditEvent } from '@/lib/audit';
import { briefVide } from '@/emails/brief/types';
import { EchecEnvoi } from '@/lib/newsletter/send';
import { PATCH } from '@/app/api/admin/newsletter/[id]/route';
import { POST } from '@/app/api/admin/newsletter/[id]/send/route';
import { GET as matin } from '@/app/api/cron/send-scheduled-newsletters/route';

const NUMERO = '00000000-0000-4000-8000-000000000001';
const DEMAIN = new Date(Date.now() + 86_400_000).toISOString();
const HIER = new Date(Date.now() - 86_400_000).toISOString();
const ctx = { params: Promise.resolve({ id: NUMERO }) };

const numero = () => base.lignes('newsletter_issues')[0]!;
const modifier = async (corps: unknown) =>
  (await PATCH(new NextRequest(`https://nfireport.com/api/admin/newsletter/${NUMERO}`, { method: 'PATCH', body: JSON.stringify(corps) }), ctx))!;
const lancer = async () => (await POST(new NextRequest(`https://nfireport.com/api/admin/newsletter/${NUMERO}/send`, { method: 'POST' }), ctx))!;

beforeEach(() => {
  vi.clearAllMocks();
  admin.mockResolvedValue({ user: { id: 'admin' }, serviceClient: base });
  const brief = briefVide();
  brief.info.titre = 'L’info de la semaine';
  base.panne = () => null;
  base.tables = { newsletter_issues: [{ id: NUMERO, number: 1, slug: '001', subject: 'Le premier numéro', audience: 'all', status: 'draft', scheduled_at: null, content: { brief } }] };
});

describe('programmer un numéro', () => {
  it('la date et le statut partent ensemble', async () => {
    const reponse = await modifier({ status: 'scheduled', scheduled_at: DEMAIN });
    expect(reponse.status).toBe(200);
    expect(numero()).toMatchObject({ status: 'scheduled', scheduled_at: DEMAIN });
  });

  it.each([
    ['sans date', { status: 'scheduled' }, 400],
    ['à une date passée', { status: 'scheduled', scheduled_at: HIER }, 400],
    ['à une date illisible', { status: 'scheduled', scheduled_at: 'demain' }, 400],
    ['sans objet', { status: 'scheduled', scheduled_at: DEMAIN, subject: ' ' }, 422],
    ['sans info de la semaine', { status: 'scheduled', scheduled_at: DEMAIN, content: { brief: briefVide() } }, 422],
  ])('%s : refusé, le numéro reste un brouillon', async (_cas, corps, statut) => {
    expect((await modifier(corps)).status).toBe(statut);
    expect(numero()).toMatchObject({ status: 'draft', scheduled_at: null });
  });

  it('un numéro programmé ne peut pas perdre sa date sans qu’on le sache', async () => {
    Object.assign(numero(), { status: 'scheduled', scheduled_at: DEMAIN });
    expect((await modifier({ scheduled_at: null })).status).toBe(400);
    expect((await modifier({ scheduled_at: null, status: 'draft' })).status).toBe(200);
    expect(numero()).toMatchObject({ status: 'draft', scheduled_at: null });
  });

  it('le matin du départ, avant le passage, on peut encore corriger le texte', async () => {
    Object.assign(numero(), { status: 'scheduled', scheduled_at: HIER });
    expect((await modifier({ subject: 'Corrigé', scheduled_at: HIER })).status).toBe(200);
    expect(numero()).toMatchObject({ subject: 'Corrigé', status: 'scheduled' });
  });
});

describe('le statut d’un numéro parti ne se change pas à la main', () => {
  it.each(['sent', 'sending'])('%s : refusé, il partirait deux fois', async (statut) => {
    numero().status = statut;
    expect((await modifier({ status: 'draft' })).status).toBe(409);
    expect((await modifier({ status: 'scheduled', scheduled_at: DEMAIN })).status).toBe(409);
    expect(numero().status).toBe(statut);
  });

  it.each(['sent', 'sending'])('%s : le texte ne se retouche plus, il ne serait plus celui que les lecteurs ont reçu', async (statut) => {
    numero().status = statut;
    const reponse = await modifier({ subject: 'Un autre objet' });
    expect(reponse.status).toBe(409);
    expect((await reponse.json()).error).toContain('Rechargez la page');
    expect(numero()).toMatchObject({ status: statut, subject: 'Le premier numéro' });
  });

  it('« envoyé » et « envoi en cours » ne se posent pas à la main', async () => {
    await modifier({ status: 'sent' });
    await modifier({ status: 'sending' });
    expect(numero().status).toBe('draft');
  });
});

describe('envoyer', () => {
  it('rend le nombre de destinataires et l’écrit au journal', async () => {
    envoyer.mockResolvedValue({ recipientsCount: 12, refuses: 1, dejaEnvoye: false });
    expect(await (await lancer()).json()).toEqual({ success: true, recipientsCount: 12, refuses: 1, dejaEnvoye: false });
    expect(logAuditEvent).toHaveBeenCalledWith('admin', 'newsletter.send', 'newsletter', NUMERO, { recipientsCount: 12, refuses: 1 });
  });

  it('un échec arrive en clair jusqu’à l’admin, au lieu de « Erreur serveur »', async () => {
    envoyer.mockRejectedValue(new EchecEnvoi('Resend ne répond pas. Rien n’est parti.', 502));
    const reponse = await lancer();
    expect(reponse.status).toBe(502);
    expect(await reponse.json()).toEqual({ error: 'Resend ne répond pas. Rien n’est parti.' });
    expect(logAuditEvent).not.toHaveBeenCalled();
  });

  it('un visiteur ne peut rien envoyer', async () => {
    admin.mockResolvedValue({ error: NextResponse.json({ error: 'Non autorisé' }, { status: 401 }) });
    expect((await lancer()).status).toBe(401);
    expect(envoyer).not.toHaveBeenCalled();
  });
});

describe('le passage de chaque matin', () => {
  const passer = (secret = 'secret-du-matin') => {
    process.env.CRON_SECRET = 'secret-du-matin';
    return matin(new NextRequest('https://nfireport.com/api/cron/send-scheduled-newsletters', { headers: { authorization: `Bearer ${secret}` } }));
  };

  it('n’envoie que les numéros programmés dont l’heure est arrivée', async () => {
    envoyer.mockResolvedValue({ recipientsCount: 3, refuses: 0, dejaEnvoye: false });
    const n = (id: string, status: string, scheduled_at: string | null) => ({ ...numero(), id, status, scheduled_at });
    base.tables.newsletter_issues = [n('a', 'scheduled', HIER), n('b', 'scheduled', DEMAIN), n('c', 'draft', HIER), n('d', 'sending', HIER), n('e', 'sent', HIER)];
    await passer();
    expect(envoyer.mock.calls).toEqual([['a']]);
  });

  it('un échec est signalé', async () => {
    Object.assign(numero(), { status: 'scheduled', scheduled_at: HIER });
    envoyer.mockRejectedValue(new EchecEnvoi('Resend ne répond pas. Rien n’est parti.', 502));
    expect(await (await passer()).json()).toMatchObject({ results: [{ success: false }] });
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it('refuse un appel sans le bon secret', async () => {
    expect((await passer('autre')).status).toBe(403);
    expect(envoyer).not.toHaveBeenCalled();
  });
});
