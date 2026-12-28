import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { REPLIQUE, cloner, commeRole, erreurDe, uuid, type Base } from './helpers/base-corbeille';
import { periodePayee } from '@/lib/periode-payee';

/**
 * Les migrations 00037 (paiements sûrs, factures certifiées) et 00038 (rappels
 * de fin d'accès, jours offerts après une panne), sur un vrai PostgreSQL
 * (PGlite). Les tables du paiement sont recréées ici telles qu'en production
 * (catalogue lu le 07/12/2026) : colonnes utiles, contraintes, clés
 * étrangères, droits par défaut et garde des champs privilégiés du profil.
 */

const MIGRATION_37 = readFileSync(new URL('../../supabase/migrations/00037_paiements_surs.sql', import.meta.url), 'utf8');
const MIGRATION_38 = readFileSync(new URL('../../supabase/migrations/00038_rappels_et_jours_offerts.sql', import.meta.url), 'utf8');

const TABLES_DU_PAIEMENT = `
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant execute on function auth.uid() to proprietaire, anon, authenticated, service_role;

set role proprietaire;

create table public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'reader' check (role in ('reader', 'premium', 'standard', 'pro', 'admin')),
  subscription_status text not null default 'inactive'
    check (subscription_status in ('active', 'inactive', 'cancelled', 'past_due', 'expired', 'free')),
  subscription_start timestamptz,
  subscription_end timestamptz,
  subscription_granted_by uuid references auth.users(id),
  subscription_updated_at timestamptz,
  expiration_warning_sent boolean default false,
  updated_at timestamptz not null default now()
);

create function public.guard_user_profiles_privileged_cols() returns trigger
language plpgsql set search_path to 'pg_catalog', 'public' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if (new.role is distinct from old.role)
     or (new.subscription_status is distinct from old.subscription_status)
     or (new.subscription_end is distinct from old.subscription_end) then
    raise exception 'Modification de champs privilegies (role / abonnement) interdite depuis une session client';
  end if;
  return new;
end;
$$;
create trigger trg_guard_user_profiles_privileged_cols before update on public.user_profiles
  for each row execute function public.guard_user_profiles_privileged_cols();

create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  tier text not null check (tier in ('standard', 'pro', 'premium')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'quarterly', 'yearly')),
  amount integer not null,
  payment_method text not null check (payment_method in ('nita', 'amana', 'ipaymoney')),
  transaction_number text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  rejection_reason text,
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  subscription_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_requests_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade,
  constraint payment_requests_user_profile_fkey foreign key (user_id) references public.user_profiles(id)
);
alter table public.payment_requests enable row level security;
create policy "Users can view own payment requests" on public.payment_requests
  for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own payment requests" on public.payment_requests
  for insert with check (auth.uid() = user_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null unique,
  tier text not null default 'lecteur' check (tier in ('lecteur', 'standard', 'premium', 'pro')),
  status text not null default 'active' check (status in ('active', 'cancelled', 'expired')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  billing_cycle text default 'monthly' check (billing_cycle in ('monthly', 'quarterly', 'yearly')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean default false,
  price_amount integer default 0
);
alter table public.subscriptions enable row level security;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  user_id uuid not null,
  amount_xof bigint not null check (amount_xof >= 0),
  currency text not null default 'XOF',
  status text not null default 'paid' check (status in ('draft', 'paid', 'cancelled', 'refunded')),
  description text not null,
  line_items jsonb not null,
  customer jsonb not null,
  issuer jsonb not null,
  payment_reference text,
  payment_method text,
  billing_cycle text,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_user_id_fkey foreign key (user_id) references auth.users(id) on delete restrict
);
alter table public.invoices enable row level security;
create policy "Users can view their own invoices" on public.invoices
  for select to authenticated using (auth.uid() = user_id);

reset role;
`;

async function appliquer(db: Base, sql: string): Promise<void> {
  await db.exec('SET ROLE proprietaire');
  try {
    await db.exec(sql);
  } catch (erreur) {
    await db.exec('ROLLBACK');
    throw erreur;
  } finally {
    await db.exec('RESET ROLE');
  }
}

const ADMIN = uuid(1);
const LECTRICE = uuid(2);
const LECTEUR = uuid(3);
const DEMANDE = uuid(50);

let modele: PGlite;
let db: Base;

beforeAll(async () => {
  modele = await PGlite.create();
  await modele.exec(REPLIQUE);
  await modele.exec(TABLES_DU_PAIEMENT);
  await appliquer(modele, MIGRATION_37);
  await appliquer(modele, MIGRATION_38);
});

beforeEach(async () => {
  db = await cloner(modele);
  await db.exec(`
    insert into auth.users (id, email) values
      ('${ADMIN}', 'admin@exemple.test'), ('${LECTRICE}', 'lectrice@exemple.test'), ('${LECTEUR}', 'lecteur@exemple.test');
    insert into public.user_profiles (id, email, full_name, role) values
      ('${ADMIN}', 'admin@exemple.test', 'Admin', 'admin'),
      ('${LECTRICE}', 'lectrice@exemple.test', 'Aïcha', 'reader'),
      ('${LECTEUR}', 'lecteur@exemple.test', 'Moussa', 'reader');
  `);
});

async function demande(options: { id?: string; user?: string | null; cycle?: string; statut?: string; montant?: number } = {}): Promise<string> {
  const id = options.id ?? DEMANDE;
  const user = options.user === undefined ? LECTRICE : options.user;
  await db.query(
    `insert into public.payment_requests (id, user_id, tier, billing_cycle, amount, payment_method, transaction_number, status)
     values ($1, $2, 'premium', $3, $4, 'ipaymoney', $5, $6)`,
    [id, user, options.cycle ?? 'monthly', options.montant ?? 5000, `NFI-${id.slice(-6)}`, options.statut ?? 'pending'],
  );
  return id;
}

async function activer(id: string, reference: string | null = 'IPAY-REF', validePar: string | null = null) {
  const { rows } = await commeRole(db, 'service_role', () =>
    db.query<{ r: Record<string, unknown> }>('select public.activer_paiement_confirme($1, $2, $3) as r', [id, reference, validePar]),
  );
  return rows[0]!.r;
}

async function profil(id: string) {
  const { rows } = await db.query<{ role: string; subscription_status: string; subscription_start: Date | null; subscription_end: Date | null }>(
    'select role, subscription_status, subscription_start, subscription_end from public.user_profiles where id = $1',
    [id],
  );
  return rows[0]!;
}

describe('activer_paiement_confirme', () => {
  it('ouvre l’accès en une fois : demande validée, abonnement écrit, profil premium', async () => {
    await demande({ cycle: 'quarterly', montant: 13500 });
    const r = await activer(DEMANDE);
    expect(r.etat).toBe('active');
    expect(r.prolonge).toBe(false);
    expect(r.statut_precedent).toBe('pending');

    const p = await profil(LECTRICE);
    expect(p.role).toBe('premium');
    expect(p.subscription_status).toBe('active');
    const attendu = periodePayee('quarterly', null, p.subscription_start!).fin;
    expect(p.subscription_end!.toISOString()).toBe(attendu.toISOString());

    const { rows: [d] } = await db.query<{ status: string; reference_ipay: string; subscription_expires_at: Date }>(
      'select status, reference_ipay, subscription_expires_at from public.payment_requests where id = $1', [DEMANDE]);
    expect(d!.status).toBe('verified');
    expect(d!.reference_ipay).toBe('IPAY-REF');
    expect(d!.subscription_expires_at.toISOString()).toBe(attendu.toISOString());

    const { rows: [s] } = await db.query<{ tier: string; status: string; price_amount: number; billing_cycle: string }>(
      'select tier, status, price_amount, billing_cycle from public.subscriptions where user_id = $1', [LECTRICE]);
    expect(s).toEqual({ tier: 'premium', status: 'active', price_amount: 13500, billing_cycle: 'quarterly' });
  });

  it('un deuxième appel ne refait rien (retour d’iPay rejoué)', async () => {
    await demande();
    await activer(DEMANDE);
    const avant = (await profil(LECTRICE)).subscription_end!.toISOString();
    const r = await activer(DEMANDE);
    expect(r.etat).toBe('deja_active');
    expect((await profil(LECTRICE)).subscription_end!.toISOString()).toBe(avant);
  });

  it('payer avant la fin de son accès ajoute la durée à la fin en cours', async () => {
    await db.exec(`update public.user_profiles set role = 'premium', subscription_status = 'active',
      subscription_end = now() + interval '10 days' where id = '${LECTRICE}'`);
    const finEnCours = (await profil(LECTRICE)).subscription_end!;
    await demande({ cycle: 'yearly', montant: 50000 });
    const r = await activer(DEMANDE);
    expect(r.prolonge).toBe(true);
    const attendu = periodePayee('yearly', { subscription_status: 'active', subscription_end: finEnCours.toISOString() }, new Date(finEnCours.getTime() - 1000)).fin;
    expect((await profil(LECTRICE)).subscription_end!.toISOString()).toBe(attendu.toISOString());
  });

  it('un 31 janvier plus un mois donne le 3 mars, comme le calcul du site', async () => {
    await db.exec(`update public.user_profiles set subscription_status = 'active',
      subscription_end = now() + interval '1 hour' where id = '${LECTRICE}'`);
    const fin = (await profil(LECTRICE)).subscription_end!;
    await demande();
    await activer(DEMANDE);
    const attendu = periodePayee('monthly', { subscription_status: 'active', subscription_end: fin.toISOString() }, new Date(fin.getTime() - 1000)).fin;
    expect((await profil(LECTRICE)).subscription_end!.toISOString()).toBe(attendu.toISOString());

    const { rows: [m] } = await db.query<{ fin: Date }>(
      `select (date_trunc('month', ts) + make_interval(months => 1) + (ts - date_trunc('month', ts))) at time zone 'UTC' as fin
         from (select timestamp '2027-01-31 10:00:00' as ts) t`);
    expect(m!.fin.toISOString()).toBe('2027-03-03T10:00:00.000Z');
    const js = new Date('2027-01-31T10:00:00Z');
    js.setUTCMonth(js.getUTCMonth() + 1);
    expect(js.toISOString()).toBe('2027-03-03T10:00:00.000Z');
  });

  it('un paiement rejeté puis confirmé par iPay ouvre quand même l’accès', async () => {
    await demande({ statut: 'rejected' });
    await db.exec(`update public.payment_requests set rejection_reason = 'iPayMoney: failed' where id = '${DEMANDE}'`);
    const r = await activer(DEMANDE);
    expect(r.etat).toBe('active');
    expect(r.statut_precedent).toBe('rejected');
    const { rows: [d] } = await db.query<{ rejection_reason: string | null }>('select rejection_reason from public.payment_requests where id = $1', [DEMANDE]);
    expect(d!.rejection_reason).toBeNull();
  });

  it('un paiement abandonné puis confirmé ouvre l’accès', async () => {
    await demande({ statut: 'abandoned' });
    expect((await activer(DEMANDE)).etat).toBe('active');
  });

  it('garde le rôle admin', async () => {
    await demande({ user: ADMIN });
    await activer(DEMANDE, null, ADMIN);
    expect((await profil(ADMIN)).role).toBe('admin');
    const { rows: [d] } = await db.query<{ verified_by: string }>('select verified_by from public.payment_requests where id = $1', [DEMANDE]);
    expect(d!.verified_by).toBe(ADMIN);
  });

  it('compte supprimé avant le paiement : rien n’est ouvert', async () => {
    await demande({ user: null });
    const r = await activer(DEMANDE);
    expect(r.etat).toBe('sans_compte');
    const { rows: [d] } = await db.query<{ status: string }>('select status from public.payment_requests where id = $1', [DEMANDE]);
    expect(d!.status).toBe('pending');
  });

  it('demande introuvable', async () => {
    expect((await activer(uuid(999))).etat).toBe('introuvable');
  });

  it('un lecteur connecté ne peut ni l’appeler ni écrire une demande', async () => {
    await demande();
    const appel = await erreurDe(commeRole(db, 'authenticated', () => db.query('select public.activer_paiement_confirme($1)', [DEMANDE])));
    expect(appel.code).toBe('42501');
    await db.exec(`set request.jwt.claim.sub = '${LECTEUR}'`);
    const insertion = await erreurDe(commeRole(db, 'authenticated', () => db.query(
      `insert into public.payment_requests (user_id, tier, billing_cycle, amount, payment_method, transaction_number, status)
       values ($1, 'premium', 'yearly', 1, 'ipaymoney', 'NFI-FAUX', 'verified')`, [LECTEUR])));
    expect(insertion.code).toBe('42501');
    const anonyme = await erreurDe(commeRole(db, 'anon', () => db.query('select * from public.payment_requests')));
    expect(anonyme.code).toBe('42501');
    const facture = await erreurDe(commeRole(db, 'authenticated', () => db.query(
      `insert into public.invoices (invoice_number, user_id, amount_xof, description, line_items, customer, issuer)
       values ('FAUX', $1, 1, 'x', '[]', '{}', '{}')`, [LECTEUR])));
    expect(facture.code).toBe('42501');
  });

  it('un lecteur connecté lit toujours ses propres demandes', async () => {
    await demande({ user: LECTEUR });
    await db.exec(`set request.jwt.claim.sub = '${LECTEUR}'`);
    const { rows } = await commeRole(db, 'authenticated', () => db.query('select id from public.payment_requests'));
    expect(rows).toHaveLength(1);
  });
});

describe('conservation dix ans', () => {
  it('supprimer un compte garde ses paiements et ses factures, sans le compte', async () => {
    await demande();
    await activer(DEMANDE);
    await db.query(
      `insert into public.invoices (invoice_number, user_id, payment_request_id, amount_xof, description, line_items, customer, issuer)
       values ('NFI-000050', $1, $2, 5000, 'NFI+ 1 mois', '[]', '{"name":"Aïcha"}', '{}')`, [LECTRICE, DEMANDE]);
    await db.exec(`delete from auth.users where id = '${LECTRICE}'`);
    const { rows: [d] } = await db.query<{ user_id: string | null; status: string }>('select user_id, status from public.payment_requests where id = $1', [DEMANDE]);
    expect(d).toEqual({ user_id: null, status: 'verified' });
    const { rows: [f] } = await db.query<{ user_id: string | null; customer: { name: string } }>('select user_id, customer from public.invoices');
    expect(f!.user_id).toBeNull();
    expect(f!.customer.name).toBe('Aïcha');
  });

  it('une seule facture par paiement', async () => {
    await demande();
    const inserer = (numero: string) => db.query(
      `insert into public.invoices (invoice_number, user_id, payment_request_id, amount_xof, description, line_items, customer, issuer)
       values ($1, $2, $3, 5000, 'NFI+ 1 mois', '[]', '{}', '{}')`, [numero, LECTRICE, DEMANDE]);
    await inserer('NFI-A');
    expect((await erreurDe(inserer('NFI-B'))).code).toBe('23505');
  });
});

describe('ajouter_jours_acces', () => {
  it('ajoute les jours aux seuls accès en cours', async () => {
    await db.exec(`
      update public.user_profiles set subscription_status = 'active', subscription_end = '2099-01-10T08:00:00Z' where id = '${LECTRICE}';
      update public.user_profiles set subscription_status = 'expired', subscription_end = '2020-01-10T08:00:00Z' where id = '${LECTEUR}';
      insert into public.subscriptions (user_id, tier, status, current_period_end) values
        ('${LECTRICE}', 'premium', 'active', '2099-01-10T08:00:00Z'),
        ('${LECTEUR}', 'premium', 'expired', '2020-01-10T08:00:00Z');
    `);
    const { rows: [r] } = await commeRole(db, 'service_role', () => db.query<{ n: number }>('select public.ajouter_jours_acces(3) as n'));
    expect(r!.n).toBe(1);
    expect((await profil(LECTRICE)).subscription_end!.toISOString()).toBe('2099-01-13T08:00:00.000Z');
    expect((await profil(LECTEUR)).subscription_end!.toISOString()).toBe('2020-01-10T08:00:00.000Z');
    const { rows } = await db.query<{ user_id: string; current_period_end: Date }>('select user_id, current_period_end from public.subscriptions order by user_id');
    expect(rows.map((x) => x.current_period_end.toISOString())).toEqual(['2099-01-13T08:00:00.000Z', '2020-01-10T08:00:00.000Z']);
  });

  it('refuse 0 jour, plus de 31 jours, et un lecteur connecté', async () => {
    for (const n of [0, 32]) {
      const e = await erreurDe(commeRole(db, 'service_role', () => db.query(`select public.ajouter_jours_acces(${n})`)));
      expect(e.message).toMatch(/entre 1 et 31/);
    }
    const e = await erreurDe(commeRole(db, 'authenticated', () => db.query('select public.ajouter_jours_acces(3)')));
    expect(e.code).toBe('42501');
  });
});

describe('rappels_fin_acces', () => {
  it('un même rappel ne s’écrit qu’une fois, et seul le serveur y touche', async () => {
    const ecrire = () => commeRole(db, 'service_role', () => db.query(
      `insert into public.rappels_fin_acces (user_id, fin_acces, rappel) values ($1, '2027-03-07T13:00:00Z', 'j-3')`, [LECTRICE]));
    await ecrire();
    expect((await erreurDe(ecrire())).code).toBe('23505');
    const lecture = await erreurDe(commeRole(db, 'authenticated', () => db.query('select * from public.rappels_fin_acces')));
    expect(lecture.code).toBe('42501');
  });
});
