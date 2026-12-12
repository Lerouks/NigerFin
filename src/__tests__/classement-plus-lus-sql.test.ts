import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

/**
 * La migration 00046 du classement « Les plus lus », rejouée telle quelle sur
 * un vrai PostgreSQL (PGlite), avec son retour. La table page_views reproduit
 * les colonnes de la production relevées le 12/12/2026 (RLS active, aucune
 * règle). Les droits par défaut reproduisent ceux de Supabase, qui ouvrent
 * toute nouvelle fonction aux visiteurs et aux lecteurs connectés.
 */

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/00046_classement_des_plus_lus.sql', import.meta.url),
  'utf8',
);
const RETOUR = readFileSync(new URL('../../supabase/retours/00046_retour.sql', import.meta.url), 'utf8');

/** Voir journal-systeme-sql.test.ts : une base PGlite peut mettre plus de 10 s à démarrer sur un Mac chargé. */
const DELAI_BASE = 60_000;

let db: PGlite;

beforeEach(async () => {
  db = await PGlite.create();
  await db.exec(`
    create role anon nologin nobypassrls;
    create role authenticated nologin nobypassrls;
    create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

    create table public.page_views (
      id uuid primary key default gen_random_uuid(),
      page_path text,
      article_id text,
      referrer text,
      viewed_at timestamptz default now()
    );
    alter table public.page_views enable row level security;
    grant select on public.page_views to anon, authenticated, service_role;

    -- 1 200 vues pour « d » : plus que les 1 000 lignes que l'API renvoie au plus.
    insert into public.page_views (page_path, article_id, viewed_at)
      select '/articles/d', 'd', timestamptz '2026-02-01' + n * interval '1 minute' from generate_series(1, 1200) n;
    insert into public.page_views (page_path, article_id, viewed_at)
      select '/articles/b', 'b', timestamptz '2026-01-05' + n * interval '1 minute' from generate_series(1, 5) n;
    -- « a » et « c » à égalité : « c » a été lu le premier.
    insert into public.page_views (page_path, article_id, viewed_at)
      select '/articles/a', 'a', timestamptz '2026-01-03' + n * interval '1 minute' from generate_series(1, 3) n;
    insert into public.page_views (page_path, article_id, viewed_at)
      select '/articles/c', 'c', timestamptz '2026-01-01' + n * interval '1 minute' from generate_series(1, 3) n;
    -- Les pages qui ne sont pas des articles ne comptent pas.
    insert into public.page_views (page_path, article_id) select '/', null from generate_series(1, 10);
  `);
}, DELAI_BASE);

afterEach(async () => {
  await db.close();
});

async function codeDe(requete: Promise<unknown>): Promise<string | null> {
  try {
    await requete;
    return null;
  } catch (erreur) {
    return (erreur as { code?: string }).code ?? 'sans code';
  }
}

async function classementPour(role: 'anon' | 'authenticated' | 'service_role') {
  await db.exec(`set role ${role}`);
  try {
    return await db.query<{ article_id: string; vues: number }>(
      'select article_id, vues::int as vues from public.get_article_view_ranking()',
    );
  } finally {
    await db.exec('reset role');
  }
}

describe('migration 00046 : le classement « Les plus lus » est compté par la base', () => {
  it('avant : la fonction n’existe pas, le site se rabat sur la lecture des vues', async () => {
    expect(await codeDe(classementPour('service_role'))).toBe('42883');
  }, DELAI_BASE);

  it('après : le serveur du site reçoit toutes les vues, du plus lu au moins lu, sans plafond', async () => {
    await db.exec(MIGRATION);
    const classement = await classementPour('service_role');
    expect(classement.rows).toEqual([
      { article_id: 'd', vues: 1200 },
      { article_id: 'b', vues: 5 },
      { article_id: 'c', vues: 3 },
      { article_id: 'a', vues: 3 },
    ]);
  }, DELAI_BASE);

  it('après : ni les visiteurs ni les lecteurs connectés ne peuvent l’appeler', async () => {
    await db.exec(MIGRATION);
    expect(await codeDe(classementPour('anon'))).toBe('42501');
    expect(await codeDe(classementPour('authenticated'))).toBe('42501');
  }, DELAI_BASE);

  it('retour : la fonction disparaît et les vues restent intactes', async () => {
    await db.exec(MIGRATION);
    await db.exec(RETOUR);
    const fonctions = await db.query(`select 1 from pg_proc where proname = 'get_article_view_ranking'`);
    expect(fonctions.rows).toHaveLength(0);
    const vues = await db.query<{ n: number }>('select count(*)::int as n from public.page_views');
    expect(vues.rows).toEqual([{ n: 1221 }]);
  }, DELAI_BASE);
});
