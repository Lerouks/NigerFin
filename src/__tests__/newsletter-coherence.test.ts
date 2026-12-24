import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * Une seule logique pour la newsletter, quel que soit l'endroit où on s'inscrit
 * (07/12/2026, « tout doit être cohérent », le propriétaire).
 *
 * - On s'inscrit avec sa seule adresse, sans compte.
 * - L'inscription appartient au compte qui porte la même adresse, s'il existe,
 *   jamais à la session de la personne qui remplit le formulaire.
 * - Ce compte est alors marqué inscrit : « Mon compte », le formulaire de
 *   l'accueil et la fenêtre des articles disent « déjà inscrit ».
 * - L'envoi donne la version complète à l'adresse d'un compte Premium, même
 *   quand l'inscription a été prise avant le compte.
 *
 * Rien ne part ici : la base et l'envoi des mails sont simulés.
 */

type Ligne = Record<string, unknown>;
type Ecriture = { table: string; op: 'update' | 'insert'; valeurs: Ligne; filtres: [string, unknown][] };

const tables: { newsletter_subscribers: Ligne[]; user_profiles: Ligne[]; [nom: string]: Ligne[] } = {
  newsletter_subscribers: [],
  user_profiles: [],
};
const ecritures: Ecriture[] = [];

/** Une fausse table Supabase : filtre, lit et écrit dans `tables`, garde la trace des écritures. */
function table(nom: string) {
  const filtres: [string, unknown][] = [];
  let op: 'select' | 'update' | 'insert' = 'select';
  let valeurs: Ligne = {};
  let limite: number | null = null;
  const correspond = (l: Ligne) =>
    filtres.every(([c, v]) => (Array.isArray(v) ? v.includes(l[c]) : l[c] === v));
  const lignes = () => tables[nom]!.filter(correspond);
  const executer = () => {
    if (op === 'update') {
      ecritures.push({ table: nom, op, valeurs, filtres: [...filtres] });
      for (const l of lignes()) Object.assign(l, valeurs);
      return { data: null, error: null };
    }
    const r = lignes();
    return { data: limite === null ? r : r.slice(0, limite), error: null };
  };
  const requete = {
    select: () => requete,
    order: () => requete,
    // La page suivante d'une lecture : ces essais tiennent tous sur une seule page.
    gt: () => {
      filtres.push(['id', '(aucune)']);
      return requete;
    },
    eq: (c: string, v: unknown) => {
      filtres.push([c, v]);
      return requete;
    },
    in: (c: string, v: unknown[]) => {
      filtres.push([c, v]);
      return requete;
    },
    limit: (n: number) => {
      limite = n;
      return requete;
    },
    update: (v: Ligne) => {
      op = 'update';
      valeurs = v;
      return requete;
    },
    insert: (v: Ligne) => {
      op = 'insert';
      valeurs = v;
      return requete;
    },
    maybeSingle: async () => ({ data: lignes()[0] ?? null, error: null }),
    single: async () => {
      const ligne = { id: 'nouvelle', status: 'active', ...valeurs };
      tables[nom]!.push(ligne);
      ecritures.push({ table: nom, op: 'insert', valeurs, filtres: [] });
      return { data: { id: 'nouvelle' }, error: null };
    },
    then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(executer()).then(ok, ko),
  };
  return requete;
}

const client = { from: table };
// Une session ouverte, celle d'un autre lecteur que l'adresse tapée : elle ne doit jamais compter.
const session = {
  from: table,
  auth: { getUser: async () => ({ data: { user: { id: 'u-session', email: 'moi@exemple.test' } } }) },
};

vi.mock('@/lib/supabase', () => ({
  createServiceClient: vi.fn(() => client),
  createServerSupabaseClient: vi.fn(async () => session),
}));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async () => ({ limited: false, remaining: 5, resetAt: new Date() })),
  getClientIP: vi.fn(() => '127.0.0.1'),
  RATE_LIMITS: { newsletter: { limit: 5, windowMs: 3600000 } },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: vi.fn(async () => undefined) }));
vi.mock('@/lib/email-templates', () => ({
  newsletterWelcomeEmail: vi.fn(() => ({ subject: 'Bienvenue', html: '<p>Bienvenue</p>' })),
}));
vi.mock('@/lib/emails/overrides', () => ({ applyOverridesTo: vi.fn(async (_type: string, email: unknown) => email) }));
vi.mock('resend', () => ({ Resend: vi.fn() }));
vi.mock('@/emails/render', () => ({ renderPremiumBriefingHtml: vi.fn(), renderPremiumBriefingText: vi.fn() }));

import { rattacherAuCompte, upsertNewsletterSubscriber } from '@/lib/newsletter/subscribers';
import { resolveRecipients } from '@/lib/newsletter/send';

const drapeauxPoses = () =>
  ecritures
    .filter((e) => e.table === 'user_profiles' && e.valeurs.newsletter_subscribed === true)
    .map((e) => e.filtres.find(([c]) => c === 'id')?.[1]);

function requeteInscription(email: string) {
  return new NextRequest(
    new Request('http://localhost/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, source: 'popup_scroll' }),
    }),
  );
}

beforeEach(() => {
  tables.newsletter_subscribers = [];
  tables.user_profiles = [];
  ecritures.length = 0;
  vi.clearAllMocks();
});

describe('une inscription appartient au compte qui porte la même adresse', () => {
  it('une adresse tapée dans un formulaire est rattachée à son compte, marqué inscrit', async () => {
    tables.user_profiles = [{ id: 'u1', email: 'lecteur@exemple.test', role: 'reader' }];

    await upsertNewsletterSubscriber({ email: ' Lecteur@Exemple.Test ', source: 'popup_scroll' });

    expect(tables.newsletter_subscribers[0]).toMatchObject({ email: 'lecteur@exemple.test', user_id: 'u1' });
    expect(drapeauxPoses()).toEqual(['u1']);
  });

  it('sans compte pour cette adresse, aucun compte n’est touché', async () => {
    await upsertNewsletterSubscriber({ email: 'visiteur@exemple.test', source: 'form_home' });

    expect(tables.newsletter_subscribers[0]).toMatchObject({ user_id: null });
    expect(ecritures.some((e) => e.table === 'user_profiles')).toBe(false);
  });

  it('un lecteur connecté qui inscrit l’adresse d’un autre ne marque pas son propre compte', async () => {
    tables.user_profiles = [{ id: 'u-session', email: 'moi@exemple.test', role: 'reader' }];
    const { POST } = await import('@/app/api/newsletter/route');

    const reponse = await POST(requeteInscription('ami@exemple.test'));

    expect(reponse.status).toBe(200);
    expect(tables.newsletter_subscribers[0]).toMatchObject({ email: 'ami@exemple.test', user_id: null });
    expect(ecritures.some((e) => e.table === 'user_profiles')).toBe(false);
  });

  it('une adresse de la seule liste d’attente est rattachée, sans marquer le compte inscrit', async () => {
    tables.user_profiles = [{ id: 'u1', email: 'attente@exemple.test', role: 'reader' }];

    await upsertNewsletterSubscriber({ email: 'attente@exemple.test', source: 'prelaunch' });

    expect(tables.newsletter_subscribers[0]).toMatchObject({ user_id: 'u1', source: 'prelaunch' });
    expect(drapeauxPoses()).toEqual([]);
  });

  it('une réinscription garde le rattachement au compte, au lieu de l’effacer', async () => {
    tables.newsletter_subscribers = [
      { id: 'b1', email: 'retour@exemple.test', status: 'unsubscribed', source: 'form_home', user_id: 'u1', unsubscribed_at: '2026-11-01T00:00:00Z' },
    ];

    await upsertNewsletterSubscriber({ email: 'retour@exemple.test', source: 'popup_scroll' });

    expect(tables.newsletter_subscribers[0]).toMatchObject({ status: 'active', user_id: 'u1' });
  });

  it('une adresse déjà inscrite, sans compte rattaché, est rattachée au compte de la même adresse', async () => {
    tables.user_profiles = [{ id: 'u1', email: 'deja@exemple.test', role: 'reader' }];
    tables.newsletter_subscribers = [{ id: 'b1', email: 'deja@exemple.test', status: 'active', source: 'form_home', user_id: null }];

    const r = await upsertNewsletterSubscriber({ email: 'deja@exemple.test', source: 'popup_scroll' });

    expect(r).toEqual({ id: 'b1', isNew: false, reactivated: false });
    expect(tables.newsletter_subscribers[0]).toMatchObject({ user_id: 'u1' });
    expect(drapeauxPoses()).toEqual(['u1']);
  });
});

describe('un compte créé après l’inscription à la newsletter', () => {
  it('à la confirmation du compte, l’inscription de la même adresse lui est rattachée', async () => {
    tables.newsletter_subscribers = [{ id: 'b1', email: 'lecteur@exemple.test', status: 'active', source: 'form_home', user_id: null }];

    await rattacherAuCompte('Lecteur@Exemple.Test', 'u1');

    expect(tables.newsletter_subscribers[0]).toMatchObject({ user_id: 'u1' });
    expect(drapeauxPoses()).toEqual(['u1']);
  });

  it('n’abonne personne : une adresse non inscrite le reste', async () => {
    await rattacherAuCompte('nouveau@exemple.test', 'u2');

    expect(tables.newsletter_subscribers).toHaveLength(0);
    expect(ecritures).toHaveLength(0);
  });

  it('une adresse désabonnée est rattachée sans que le compte soit marqué inscrit', async () => {
    tables.newsletter_subscribers = [{ id: 'b1', email: 'parti@exemple.test', status: 'unsubscribed', source: 'form_home', user_id: null }];

    await rattacherAuCompte('parti@exemple.test', 'u3');

    expect(tables.newsletter_subscribers[0]).toMatchObject({ user_id: 'u3', status: 'unsubscribed' });
    expect(drapeauxPoses()).toEqual([]);
  });
});

describe('la version complète de la newsletter va aux abonnés Premium', () => {
  it('par le compte rattaché ou par l’adresse du compte, jamais à la liste d’attente', async () => {
    tables.user_profiles = [
      { id: 'u-premium', email: 'Abonne.Premium@Exemple.Test', role: 'premium' },
      { id: 'u-admin', email: 'admin@exemple.test', role: 'admin' },
      { id: 'u-lecteur', email: 'lecteur@exemple.test', role: 'reader' },
    ];
    tables.newsletter_subscribers = [
      // Inscrite avec un formulaire avant la création du compte Premium : jamais rattachée.
      { id: 's1', email: 'abonne.premium@exemple.test', status: 'active', source: 'form_home', user_id: null },
      { id: 's2', email: 'admin@exemple.test', status: 'active', source: 'compte', user_id: 'u-admin' },
      { id: 's3', email: 'lecteur@exemple.test', status: 'active', source: 'form_home', user_id: 'u-lecteur' },
      { id: 's4', email: 'visiteur@exemple.test', status: 'active', source: 'popup_scroll', user_id: null },
      { id: 's5', email: 'attente@exemple.test', status: 'active', source: 'prelaunch', user_id: null },
      { id: 's6', email: 'parti@exemple.test', status: 'unsubscribed', source: 'form_home', user_id: null },
    ];

    const { premium, free } = await resolveRecipients();

    expect(premium.map((r) => r.id).sort()).toEqual(['s1', 's2']);
    expect(free.map((r) => r.id).sort()).toEqual(['s3', 's4']);
  });
});
