import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

/**
 * La migration 00055 (les réglages « Fenêtres et murs »), rejouée telle quelle
 * sur un vrai PostgreSQL, avec son retour. La table vient de ses vraies
 * migrations, 00006 puis 00023.
 */

const lire = (chemin: string) => readFileSync(new URL(`../../supabase/${chemin}`, import.meta.url), 'utf8');
const MIGRATION = lire('migrations/00055_fenetres_et_murs.sql');
const RETOUR = lire('retours/00055_retour.sql');

/** Voir journal-systeme-sql.test.ts : une base PGlite peut mettre plus de 10 s à démarrer sur un Mac chargé. */
const DELAI_BASE = 60_000;

let db: PGlite;

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`
    create role anon nologin nobypassrls;
    create role authenticated nologin nobypassrls;
    create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
  `);
  await db.exec(lire('migrations/00006_site_features.sql'));
  await db.exec(lire('migrations/00023_prelaunch_mode.sql'));
  await db.exec('update public.site_features set prelaunch_enabled = true, market_ticker_enabled = false where id = 1');
  await db.exec(MIGRATION);
}, DELAI_BASE);

afterAll(async () => {
  await db.close();
});

const enTantQue = async (role: string, requete: string) => {
  await db.exec(`set role ${role}`);
  try {
    return await db.query<Record<string, unknown>>(requete);
  } finally {
    await db.exec('reset role');
  }
};

describe('00055', () => {
  it('part vide, sans toucher aux autres réglages du site', async () => {
    const { rows } = await db.query('select id, prelaunch_enabled, market_ticker_enabled, fenetres_et_murs from public.site_features');
    expect(rows).toEqual([{ id: 1, prelaunch_enabled: true, market_ticker_enabled: false, fenetres_et_murs: {} }]);
  });

  it('tout le monde lit, seul le serveur écrit', async () => {
    for (const role of ['anon', 'authenticated']) {
      expect((await enTantQue(role, 'select fenetres_et_murs from public.site_features')).rows).toEqual([{ fenetres_et_murs: {} }]);
      await expect(enTantQue(role, `update public.site_features set fenetres_et_murs = '{"fleuve":false}'`)).rejects.toThrow(/permission denied/);
    }
    await enTantQue('service_role', `update public.site_features set fenetres_et_murs = '{"fleuve":false}' where id = 1`);
    expect((await enTantQue('anon', 'select fenetres_et_murs from public.site_features')).rows).toEqual([{ fenetres_et_murs: { fleuve: false } }]);
  });

  it('refuse autre chose qu’un objet', async () => {
    for (const valeur of ['[]', '"fin"', '3', 'null']) {
      await expect(db.exec(`update public.site_features set fenetres_et_murs = '${valeur}'::jsonb`), valeur).rejects.toThrow(/fenetres_et_murs/);
    }
  });

  it('se rejoue sans rien perdre, puis se retire proprement', async () => {
    await db.exec(MIGRATION);
    expect((await db.query('select fenetres_et_murs from public.site_features')).rows).toEqual([{ fenetres_et_murs: { fleuve: false } }]);
    await db.exec(RETOUR);
    await db.exec(RETOUR);
    const { rows } = await db.query('select * from public.site_features');
    expect(rows[0]).not.toHaveProperty('fenetres_et_murs');
    expect(rows[0]).toMatchObject({ id: 1, prelaunch_enabled: true });
  });
});
