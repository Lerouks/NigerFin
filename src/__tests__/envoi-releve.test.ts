import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Resend } from 'resend';
import { FausseBase, type Ligne } from './helpers/fausse-base';
import { FauxResend } from './helpers/faux-resend';

/**
 * L'envoi d'un numéro du Relevé NFI, du bouton de l'admin jusqu'à la boîte de
 * chaque lecteur : la vraie bibliothèque de Resend parle à une fausse API
 * (helpers/faux-resend), la base est en mémoire. Aucun mail ne part.
 */

const base = new FausseBase();
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => base) }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

import * as Sentry from '@sentry/nextjs';
import { briefVide } from '@/emails/brief/types';
import { emptyContent } from '@/lib/newsletter/issues';
import { ApiResend } from '@/lib/newsletter/resend-api';
import { EchecEnvoi, sendNewsletterIssue } from '@/lib/newsletter/send';

const NUMERO = '00000000-0000-4000-8000-000000000001';
const MEMBRES = /membres NFI\+/;
const GRATUITS = /lecteurs gratuits/;

let resend: FauxResend;
let heure: number;

/** Le temps avance d'un coup : les attentes ne durent rien. */
const api = () => new ApiResend(new Resend('re_essai'), {
  maintenant: () => heure,
  attendre: async (ms) => { heure += ms; },
});
const envoyer = () => sendNewsletterIssue(NUMERO, api());
const echecDe = async (promesse: Promise<unknown>): Promise<EchecEnvoi> => {
  const erreur = await promesse.then(() => null, (e: unknown) => e);
  expect(erreur).toBeInstanceOf(EchecEnvoi);
  return erreur as EchecEnvoi;
};

const numero = () => base.lignes('newsletter_issues')[0]!;
const recus = (nom: RegExp) => resend.livraisons.filter((l) => nom.test(l.nom)).map((l) => l.email).sort();

function abonne(n: number, email: string, plus: Ligne = {}): Ligne {
  return { id: `abonne-${String(n).padStart(5, '0')}`, email, status: 'active', source: 'form_home', user_id: null, unsubscribe_token: `jeton-${n}`, ...plus };
}

beforeEach(() => {
  vi.clearAllMocks();
  resend = new FauxResend();
  heure = Date.UTC(2026, 11, 21, 7, 0);
  vi.stubGlobal('fetch', vi.fn(resend.fetch));
  vi.useFakeTimers({ now: heure, toFake: ['Date'] });

  const brief = briefVide();
  brief.info.titre = 'L’info de la semaine';
  brief.info.parties[0]!.texte = 'Les faits de la semaine.';
  // Le prochain numéro est celui d'un lundi : il porte la citation.
  brief.citation.texte = 'La citation du lundi';
  base.panne = () => null;
  base.tables = {
    newsletter_issues: [{
      id: NUMERO, number: 1, slug: '001-essai', subject: 'Le premier numéro', preheader: 'Aperçu', audience: 'all',
      content: { ...emptyContent('001-essai', 1), subject: 'Le premier numéro', brief },
      status: 'draft', scheduled_at: null, sent_at: null, recipients_count: 0,
      envoi_premium_id: null, envoi_free_id: null, envoi_debut_at: null, envoi_erreur: null,
    }],
    user_profiles: [
      { id: 'u-membre', email: 'membre@exemple.test', role: 'premium', newsletter_subscribed: true },
      { id: 'u-lecteur', email: 'lecteur@exemple.test', role: 'reader', newsletter_subscribed: true },
    ],
    newsletter_subscribers: [
      abonne(1, 'membre@exemple.test', { user_id: 'u-membre' }),
      abonne(2, 'lecteur@exemple.test', { user_id: 'u-lecteur' }),
      abonne(3, 'visiteur@exemple.test'),
      abonne(4, 'attente@exemple.test', { source: 'prelaunch' }),
      abonne(5, 'parti@exemple.test', { status: 'unsubscribed' }),
    ],
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('un envoi qui se passe bien', () => {
  it('donne la version complète aux membres, la version gratuite aux autres, rien à la liste d’attente', async () => {
    expect(await envoyer()).toEqual({ recipientsCount: 3, refuses: 0, dejaEnvoye: false });

    expect(recus(/version complète/)).toEqual(['membre@exemple.test']);
    expect(recus(/version gratuite/)).toEqual(['lecteur@exemple.test', 'visiteur@exemple.test']);
    expect(resend.livraisons).toHaveLength(3);
    expect(numero()).toMatchObject({ status: 'sent', recipients_count: 3, envoi_debut_at: null, envoi_erreur: null });
    expect(numero().sent_at).toBeTruthy();
  });

  it('chaque lecteur a son propre lien de désabonnement, dans le mail et dans sa version texte', async () => {
    await envoyer();
    for (const { email, html, text } of resend.livraisons) {
      const { unsubscribe_token } = base.lignes('newsletter_subscribers').find((a) => a.email === email)!;
      const lien = `/api/newsletter/unsubscribe?token=${unsubscribe_token}`;
      expect(html).toContain(`${lien}"`);
      expect(text).toContain(lien);
      expect(html + text).not.toContain('{{{');
      expect(html + text).not.toContain('inconnu');
    }
  });

  it('l’expéditeur, l’adresse de réponse et l’objet sont ceux du numéro', async () => {
    await envoyer();
    expect(resend.envois.map((e) => e.name)).toEqual(['Relevé NFI n° 1, version complète', 'Relevé NFI n° 1, version gratuite']);
    for (const e of resend.envois) {
      expect(e.subject).toBe('Le premier numéro');
      expect(e.from).toContain('nfireport.com');
      expect(e.reply_to).toBe('contact@nfireport.com');
    }
  });

  it('audience gratuite : les membres ne reçoivent rien', async () => {
    numero().audience = 'free';
    expect((await envoyer()).recipientsCount).toBe(2);
    expect(resend.livraisons.map((l) => l.email).sort()).toEqual(['lecteur@exemple.test', 'visiteur@exemple.test']);
  });

  it('un second numéro réutilise les mêmes segments : l’offre gratuite en donne trois', async () => {
    await envoyer();
    Object.assign(numero(), { status: 'draft', envoi_premium_id: null, envoi_free_id: null });
    await envoyer();
    expect(resend.segments).toHaveLength(3);
    expect(resend.proprietes).toHaveLength(1);
  });

  it('plus de 1 000 lignes en base : toutes sont lues, page après page', async () => {
    const attente = Array.from({ length: 1500 }, (_, i) => abonne(100 + i, `attente${i}@exemple.test`, { source: 'prelaunch' }));
    const lecteurs = Array.from({ length: 250 }, (_, i) => abonne(5000 + i, `lecteur${i}@exemple.test`));
    base.lignes('newsletter_subscribers').push(...attente, ...lecteurs);
    expect((await envoyer()).recipientsCount).toBe(253);
    expect(new Set(resend.livraisons.map((l) => l.email)).size).toBe(253);
  });

  it('respecte la limite de Resend : jamais deux demandes à moins de 200 ms', async () => {
    const heures: number[] = [];
    vi.stubGlobal('fetch', vi.fn((...a: Parameters<typeof resend.fetch>) => { heures.push(heure); return resend.fetch(...a); }));
    await envoyer();
    const ecarts = heures.slice(1).map((h, i) => h - heures[i]!);
    expect(Math.min(...ecarts)).toBeGreaterThanOrEqual(200);
  });
});

describe('la liste de Resend est remise à l’identique avant chaque envoi', () => {
  it('une personne partie en est retirée, une personne passée à NFI+ change de version', async () => {
    const membres = resend.creerSegment('Relevé NFI : membres NFI+');
    const gratuits = resend.creerSegment('Relevé NFI : lecteurs gratuits');
    resend.poserContact('parti@exemple.test', gratuits);
    resend.poserContact('membre@exemple.test', gratuits);
    resend.poserContact('lecteur@exemple.test', membres);

    await envoyer();

    expect(resend.contacts.map((c) => c.email).sort()).toEqual(['lecteur@exemple.test', 'membre@exemple.test', 'visiteur@exemple.test']);
    expect(resend.dansLeSegment(MEMBRES)).toEqual(['membre@exemple.test']);
    expect(resend.dansLeSegment(GRATUITS)).toEqual(['lecteur@exemple.test', 'visiteur@exemple.test']);
    expect(recus(/version complète/)).toEqual(['membre@exemple.test']);
  });

  it('un contact étranger au Relevé NFI n’est jamais touché', async () => {
    resend.poserContact('autre@exemple.test', resend.segment(/General/));
    await envoyer();
    expect(resend.contacts.some((c) => c.email === 'autre@exemple.test')).toBe(true);
    expect(resend.livraisons.some((l) => l.email === 'autre@exemple.test')).toBe(false);
  });

  it('un désabonnement fait dans Gmail, dont l’avis s’est perdu, est rattrapé : il ne reçoit rien', async () => {
    const gratuits = resend.creerSegment('Relevé NFI : lecteurs gratuits');
    resend.poserContact('lecteur@exemple.test', gratuits, true);

    expect((await envoyer()).recipientsCount).toBe(2);

    expect(resend.livraisons.some((l) => l.email === 'lecteur@exemple.test')).toBe(false);
    expect(base.lignes('newsletter_subscribers')[1]).toMatchObject({ status: 'unsubscribed' });
    expect(base.lignes('user_profiles')[1]).toMatchObject({ newsletter_subscribed: false });
    expect(resend.contacts.some((c) => c.email === 'lecteur@exemple.test')).toBe(false);
  });

  it('des désabonnements en masse annoncés par Resend arrêtent tout, sans vider la base', async () => {
    const gratuits = resend.creerSegment('Relevé NFI : lecteurs gratuits');
    for (let i = 0; i < 40; i++) {
      base.lignes('newsletter_subscribers').push(abonne(100 + i, `l${i}@exemple.test`));
      resend.poserContact(`l${i}@exemple.test`, gratuits, true);
    }
    const erreur = await echecDe(envoyer());
    expect(erreur.message).toContain('40 désabonnements');
    expect(resend.livraisons).toHaveLength(0);
    expect(base.lignes('newsletter_subscribers').filter((a) => a.status === 'active')).toHaveLength(44);
  });

  it('une adresse refusée par Resend n’empêche pas les autres de recevoir, et se voit', async () => {
    resend.refusees.add('visiteur@exemple.test');
    expect(await envoyer()).toEqual({ recipientsCount: 2, refuses: 1, dejaEnvoye: false });
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
  });

  it('une liste presque vide chez Resend arrête l’envoi', async () => {
    for (let i = 0; i < 40; i++) {
      base.lignes('newsletter_subscribers').push(abonne(100 + i, `l${i}@exemple.test`));
      resend.refusees.add(`l${i}@exemple.test`);
    }
    expect((await echecDe(envoyer())).message).toBe('Resend n’a gardé que 3 adresses sur 43. Rien n’est parti.');
    expect(resend.livraisons).toHaveLength(0);
  });

  it('quelqu’un en trop dans la liste arrête l’envoi', async () => {
    const membres = resend.creerSegment('Relevé NFI : membres NFI+');
    // Une inscription qui arrive dans le segment pendant la préparation.
    resend.panne = (d) => { if (d === 'POST /contacts/imports' && !resend.dansLeSegment(MEMBRES).includes('intrus@exemple.test')) resend.poserContact('intrus@exemple.test', membres); };
    expect((await echecDe(envoyer())).message).toContain('1 adresse en trop');
    expect(resend.livraisons).toHaveLength(0);
  });

  it('un import qui échoue, ou qui n’en finit pas, arrête l’envoi', async () => {
    resend.importEchoue = true;
    expect((await echecDe(envoyer())).message).toContain('n’a pas pu enregistrer la liste');
    resend.importEchoue = false;
    resend.regardsAvantFin = 100_000;
    expect((await echecDe(envoyer())).message).toContain('trop de temps');
    expect(resend.livraisons).toHaveLength(0);
    expect(numero()).toMatchObject({ status: 'draft' });
  });
});

describe('rien ne part deux fois', () => {
  it('un numéro déjà envoyé ne repart pas', async () => {
    await envoyer();
    const avant = resend.journal.length;
    expect(await envoyer()).toEqual({ recipientsCount: 3, refuses: 0, dejaEnvoye: true });
    expect(resend.journal).toHaveLength(avant);
  });

  it('deux clics en même temps : un seul envoi', async () => {
    const [a, b] = await Promise.allSettled([envoyer(), envoyer()]);
    expect([a.status, b.status].sort()).toEqual(['fulfilled', 'rejected']);
    const refuse = (a.status === 'rejected' ? a : b) as PromiseRejectedResult;
    expect(refuse.reason).toMatchObject({ statut: 409 });
    expect(resend.livraisons).toHaveLength(3);
    expect(numero().status).toBe('sent');
  });

  it('l’envoi de la seconde version échoue : on reprend, et seule cette version part', async () => {
    let refuser = true;
    resend.panne = (d) => (refuser && /^POST \/broadcasts\/.+\/send$/.test(d) && resend.livraisons.length > 0
      ? { quand: 'avant', quoi: { statut: 422, name: 'validation_error' } } : null);

    const erreur = await echecDe(envoyer());
    expect(erreur.message).toContain('Une partie du numéro a pu partir');
    expect(numero()).toMatchObject({ status: 'sending', envoi_debut_at: null, envoi_erreur: erreur.message });
    expect(recus(/version complète/)).toEqual(['membre@exemple.test']);

    refuser = false;
    expect(await envoyer()).toEqual({ recipientsCount: 3, refuses: 0, dejaEnvoye: false });
    expect(recus(/version complète/)).toEqual(['membre@exemple.test']);
    expect(recus(/version gratuite/)).toEqual(['lecteur@exemple.test', 'visiteur@exemple.test']);
    expect(numero()).toMatchObject({ status: 'sent', envoi_erreur: null, recipients_count: 3 });
  });

  it('la réponse du départ se perd alors que l’envoi est parti : il ne repart pas', async () => {
    let perdues = 0;
    resend.panne = (d) => (/\/send$/.test(d) && perdues++ === 0 ? { quand: 'apres', quoi: 'coupure' } : null);
    expect((await envoyer()).recipientsCount).toBe(3);
    expect(resend.livraisons).toHaveLength(3);
    expect(resend.nombreDe(/\/send$/)).toBe(2);
  });

  it('coupure au départ, Resend injoignable ensuite : le numéro attend une reprise, sans jamais redevenir un brouillon', async () => {
    let coupe = false;
    resend.panne = (d) => {
      if (/\/send$/.test(d)) { coupe = true; return { quand: 'apres', quoi: 'coupure' }; }
      return coupe ? { quand: 'avant', quoi: 'coupure' } : null;
    };
    await echecDe(envoyer());
    expect(numero()).toMatchObject({ status: 'sending', envoi_debut_at: null });

    resend.panne = () => null;
    await envoyer();
    expect(resend.livraisons).toHaveLength(3);
    expect(new Set(resend.livraisons.map((l) => l.email)).size).toBe(3);
    expect(numero().status).toBe('sent');
  });

  it('un départ accepté en silence aboutit pendant la reprise : le même envoi resert, personne ne reçoit deux fois', async () => {
    // Resend a pris la demande de départ de la version complète, la réponse
    // s'est perdue, et il ne l'applique qu'au moment de la reprise : jusque-là,
    // il dit encore « brouillon ».
    let enRetard: string | null = null;
    resend.panne = (d) => {
      const depart = /^POST \/broadcasts\/(.+)\/send$/.exec(d);
      if (depart && !enRetard) { enRetard = depart[1]!; return { quand: 'avant', quoi: 'coupure' }; }
      return null;
    };
    await echecDe(envoyer());
    expect(numero()).toMatchObject({ status: 'sending', envoi_debut_at: null });
    expect(resend.livraisons).toHaveLength(0);

    resend.panne = (d) => {
      if (enRetard && /^(POST|DELETE) \/broadcasts\/.+/.test(d)) { resend.faireParti(enRetard); enRetard = null; }
      return null;
    };
    expect(await envoyer()).toEqual({ recipientsCount: 3, refuses: 0, dejaEnvoye: false });
    expect(resend.livraisons.map((l) => l.email).sort()).toEqual(['lecteur@exemple.test', 'membre@exemple.test', 'visiteur@exemple.test']);
    expect(resend.nombreDe(/^POST \/broadcasts$/)).toBe(2);
    expect(resend.nombreDe(/^DELETE /)).toBe(0);
    expect(numero().status).toBe('sent');
  });

  it('un brouillon qui refuse de s’effacer : le numéro attend une reprise, il ne redevient jamais un brouillon', async () => {
    resend.panne = (d) => {
      if (/\/send$/.test(d)) return { quand: 'avant', quoi: { statut: 422, name: 'validation_error' } };
      if (/^DELETE \/broadcasts\//.test(d)) return { quand: 'avant', quoi: { statut: 500, name: 'internal_server_error' } };
      return null;
    };
    const erreur = await echecDe(envoyer());
    expect(erreur.message).toContain('Une partie du numéro a pu partir');
    expect(numero()).toMatchObject({ status: 'sending', envoi_debut_at: null });
    expect(numero().envoi_premium_id).toBeTruthy();
    expect(numero().envoi_free_id).toBeTruthy();

    resend.panne = () => null;
    await envoyer();
    expect(resend.livraisons.map((l) => l.email).sort()).toEqual(['lecteur@exemple.test', 'membre@exemple.test', 'visiteur@exemple.test']);
    expect(resend.nombreDe(/^POST \/broadcasts$/)).toBe(2);
    expect(numero().status).toBe('sent');
  });

  it('le site est coupé en plein envoi : la reprise attend dix minutes, puis finit le travail', async () => {
    // Le numéro tel que le laisse un arrêt net après le premier départ.
    let bloque = true;
    resend.panne = (d) => (bloque && /\/send$/.test(d) && resend.livraisons.length > 0 ? { quand: 'avant', quoi: { statut: 422, name: 'x' } } : null);
    await echecDe(envoyer());
    bloque = false;
    numero().envoi_debut_at = new Date(heure - 60_000).toISOString();
    expect(await echecDe(envoyer())).toMatchObject({ statut: 409 });

    numero().envoi_debut_at = new Date(Date.now() - 11 * 60_000).toISOString();
    await envoyer();
    expect(resend.livraisons.map((l) => l.email).sort()).toEqual(['lecteur@exemple.test', 'membre@exemple.test', 'visiteur@exemple.test']);
  });

  it('les deux versions parties, mais la base ne l’a pas noté : la reprise n’envoie rien et note', async () => {
    let refuser = true;
    base.panne = (t, op, v) => (refuser && t === 'newsletter_issues' && op === 'update' && v.status === 'sent' ? { code: 'XX000', message: 'panne' } : null);
    await echecDe(envoyer());
    refuser = false;
    expect(await envoyer()).toEqual({ recipientsCount: 3, refuses: 0, dejaEnvoye: false });
    expect(resend.livraisons).toHaveLength(3);
    expect(numero()).toMatchObject({ status: 'sent', recipients_count: 3 });
  });
});

describe('quand rien ne peut partir, le numéro redevient un brouillon et le dit', () => {
  it('Resend refuse le premier départ : brouillons effacés chez Resend, numéro intact', async () => {
    resend.panne = (d) => (/\/send$/.test(d) ? { quand: 'avant', quoi: { statut: 403, name: 'validation_error' } } : null);
    const erreur = await echecDe(envoyer());
    expect(erreur.statut).toBe(502);
    expect(erreur.message).toMatch(/Rien n’est parti\.$/);
    expect(resend.envois).toHaveLength(0);
    expect(numero()).toMatchObject({ status: 'draft', envoi_premium_id: null, envoi_free_id: null, envoi_debut_at: null, envoi_erreur: erreur.message });
  });

  it('la base ne rend pas les abonnés : l’envoi s’arrête, il ne passe pas pour réussi', async () => {
    base.panne = (t, op) => (t === 'newsletter_subscribers' && op === 'select' ? { code: 'XX000', message: 'panne' } : null);
    expect((await echecDe(envoyer())).message).toMatch(/Rien n’est parti\.$/);
    expect(numero()).toMatchObject({ status: 'draft' });
    expect(resend.journal).toHaveLength(0);
  });

  it('la base ne dit pas qui est membre NFI+ : rien ne part, plutôt que la version coupée à tout le monde', async () => {
    base.panne = (t, op) => (t === 'user_profiles' && op === 'select' ? { code: 'XX000', message: 'panne' } : null);
    await echecDe(envoyer());
    expect(resend.livraisons).toHaveLength(0);
  });

  it('plus de 1 000 contacts : le message le dit', async () => {
    for (let i = 0; i < 1001; i++) base.lignes('newsletter_subscribers').push(abonne(100 + i, `l${i}@exemple.test`));
    expect((await echecDe(envoyer())).message).toContain('1 000 contacts');
    expect(resend.livraisons).toHaveLength(0);
  });

  it('aucun abonné pour l’audience choisie : refusé, jamais « envoyé à 0 »', async () => {
    numero().audience = 'premium';
    base.tables.newsletter_subscribers = [abonne(3, 'visiteur@exemple.test')];
    expect((await echecDe(envoyer())).message).toContain('Aucun abonné');
    expect(numero().status).toBe('draft');
  });

  it.each([
    ['l’objet du mail', { subject: 'Nouveau numéro' }],
    ['l’objet du mail', { subject: '   ' }],
    ['la citation du lundi', { content: { ...emptyContent('001', 1), brief: briefVide() } }],
    ['le titre de l’info de la semaine', { content: { ...emptyContent('001', 1), issueDateLabel: 'Jeudi 7 janvier 2027', brief: briefVide() } }],
  ])('un numéro vide ne part pas : il manque %s', async (quoi, valeurs) => {
    Object.assign(numero(), valeurs);
    const erreur = await echecDe(envoyer());
    expect(erreur).toMatchObject({ statut: 422, message: `Il manque ${quoi}. Rien n’est parti.` });
    expect(resend.journal).toHaveLength(0);
  });

  it('un numéro annulé ou disparu ne part pas', async () => {
    numero().status = 'cancelled';
    expect((await echecDe(envoyer())).statut).toBe(409);
    base.tables.newsletter_issues = [];
    expect((await echecDe(envoyer())).statut).toBe(404);
  });

  it('sans clé Resend sur le serveur, l’envoi est refusé', async () => {
    expect((await echecDe(sendNewsletterIssue(NUMERO, null))).statut).toBe(503);
  });
});

describe('les demandes à Resend', () => {
  it('une cadence trop rapide se reprend, même au départ : Resend n’a rien fait', async () => {
    let fois = 0;
    resend.panne = (d) => (/\/send$/.test(d) && fois++ < 2
      ? { quand: 'avant', quoi: { statut: 429, name: 'rate_limit_exceeded', entetes: { 'retry-after': '1' } } } : null);
    expect((await envoyer()).recipientsCount).toBe(3);
  });

  it('un quota épuisé ne se reprend pas', async () => {
    resend.panne = (d) => (d === 'GET /segments' ? { quand: 'avant', quoi: { statut: 429, name: 'monthly_quota_exceeded' } } : null);
    await echecDe(envoyer());
    expect(resend.nombreDe(/^GET \/segments$/)).toBe(1);
  });

  it('une panne passagère se reprend, sauf au départ', async () => {
    let fois = 0;
    resend.panne = (d) => (d === 'GET /segments' && fois++ < 2 ? { quand: 'avant', quoi: { statut: 500, name: 'internal_server_error' } } : null);
    expect((await envoyer()).recipientsCount).toBe(3);
    expect(resend.nombreDe(/^GET \/segments$/)).toBe(3);
  });

  it('une adresse citée par Resend ne figure jamais dans l’erreur', async () => {
    resend.panne = (d) => (d === 'GET /segments' ? { quand: 'avant', quoi: { statut: 422, name: 'validation_error', message: 'Invalid address membre@exemple.test, retry' } } : null);
    await echecDe(envoyer());
    const [erreur] = vi.mocked(Sentry.captureException).mock.calls[0]!;
    expect(String((erreur as Error).message)).toContain('[adresse]');
    expect(JSON.stringify(vi.mocked(Sentry.captureException).mock.calls) + String((erreur as Error).message)).not.toContain('exemple.test');
  });
});
