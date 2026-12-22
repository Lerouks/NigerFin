import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { baseModele, cloner, commeRole, erreurDe, uuid, type Base } from './helpers/base-corbeille';

/**
 * La migration 00047 (envoi du Relevé NFI) et son retour, rejoués tels quels
 * sur un vrai PostgreSQL. La réplique du schéma de production est déjà dans
 * l'état d'après la migration : chaque essai part donc de la réplique ramenée
 * en arrière par le vrai retour, l'état relevé en production le 20/12/2026.
 */

const lire = (chemin: string) => readFileSync(new URL(`../../supabase/${chemin}`, import.meta.url), 'utf8');
const MIGRATION = lire('migrations/00047_envoi_du_releve.sql');
const RETOUR = lire('retours/00047_retour.sql');

/** Voir journal-systeme-sql.test.ts : une base PGlite peut mettre plus de 10 s à démarrer sur un Mac chargé. */
const DELAI_BASE = 60_000;
const ENVOYE = uuid(1);
const BROUILLON = uuid(2);
const ABONNE = uuid(10);
const ADMIN = uuid(20);

let modele: PGlite;
let db: Base;

/** Comme en production : par le propriétaire des tables, qui n'est pas superutilisateur. */
async function appliquer(sql: string, sur: Base = db): Promise<void> {
  await sur.exec('set role proprietaire');
  try {
    await sur.exec(sql);
  } catch (erreur) {
    await sur.exec('rollback');
    throw erreur;
  } finally {
    await sur.exec('reset role');
  }
}

beforeAll(async () => {
  modele = await baseModele();
  await appliquer(RETOUR, modele);
  await modele.exec(`
    insert into auth.users (id) values ('${ADMIN}');
    insert into public.newsletter_subscribers (id, email) values ('${ABONNE}', 'abonne@exemple.test');
    insert into public.newsletter_issues (id, number, slug, subject, content, status) values
      ('${ENVOYE}', 1, '001-envoye', 'Parti', '{"brief": "réservé aux membres"}', 'sent'),
      ('${BROUILLON}', 2, '002-brouillon', 'À venir', '{}', 'draft');
  `);
}, DELAI_BASE);

beforeEach(async () => {
  db = await cloner(modele);
}, DELAI_BASE);

afterEach(async () => {
  await (db as PGlite).close();
});

const numerosVusPar = (role: 'anon' | 'authenticated') =>
  commeRole(db, role, async () => (await db.query<{ id: string }>('select id, content from public.newsletter_issues')).rows.map((l) => l.id));

describe('migration 00047 : l’envoi du Relevé NFI', () => {
  it('avant : un visiteur lit en entier un numéro envoyé, partie NFI+ comprise', async () => {
    expect(await numerosVusPar('anon')).toEqual([ENVOYE]);
  });

  it('après : un visiteur n’a plus accès à la table, un lecteur connecté n’y voit rien', async () => {
    await appliquer(MIGRATION);
    expect((await erreurDe(numerosVusPar('anon'))).code).toBe('42501');
    expect(await numerosVusPar('authenticated')).toEqual([]);
  });

  it('après : ni visiteur ni lecteur connecté n’écrit dans les trois tables', async () => {
    await appliquer(MIGRATION);
    for (const role of ['anon', 'authenticated'] as const) {
      for (const requete of [
        `update public.newsletter_issues set subject = 'x'`,
        `delete from public.newsletter_subscribers`,
        `truncate public.newsletter_events`,
      ]) {
        expect((await erreurDe(commeRole(db, role, () => db.exec(requete)))).code).toBe('42501');
      }
    }
  });

  it('le même avis de Resend, livré deux fois, n’est gardé qu’une fois ; un avis sans identifiant passe', async () => {
    await appliquer(MIGRATION);
    const ranger = (avis: string) => commeRole(db, 'service_role', () => db.exec(
      `insert into public.newsletter_events (issue_id, subscriber_id, event_type, avis_id) values ('${ENVOYE}', '${ABONNE}', 'opened', ${avis})`,
    ));
    await ranger(`'msg_1'`);
    expect((await erreurDe(ranger(`'msg_1'`))).code).toBe('23505');
    await ranger('null');
    await ranger('null');
    expect((await db.query('select id from public.newsletter_events')).rows).toHaveLength(3);
  });

  it('un avis se range et se compte d’un seul geste ; rejoué, il ne compte pas deux fois', async () => {
    await appliquer(MIGRATION);
    const ranger = (avis: string, type: string) => commeRole(db, 'service_role', async () => (await db.query<{ r: string }>(
      `select public.ranger_avis_newsletter('${ENVOYE}', '${ABONNE}', '${type}', '${avis}', '{"version": "free"}') as r`)).rows[0]!.r);
    expect(await ranger('msg_1', 'opened')).toBe('enregistre');
    expect(await ranger('msg_1', 'opened')).toBe('doublon');
    expect(await ranger('msg_2', 'delivered')).toBe('enregistre');
    expect(await ranger('msg_3', 'complained')).toBe('enregistre');
    const compte = await db.query(`select delivered_count, opened_count, clicked_count, bounced_count from public.newsletter_issues where id = '${ENVOYE}'`);
    expect(compte.rows).toEqual([{ delivered_count: 1, opened_count: 1, clicked_count: 0, bounced_count: 0 }]);
    const ranges = await db.query(`select avis_id, event_type, meta from public.newsletter_events order by avis_id`);
    expect(ranges.rows).toEqual([
      { avis_id: 'msg_1', event_type: 'opened', meta: { version: 'free' } },
      { avis_id: 'msg_2', event_type: 'delivered', meta: { version: 'free' } },
      { avis_id: 'msg_3', event_type: 'complained', meta: { version: 'free' } },
    ]);
  });

  it('seul le serveur peut ranger un avis : ni visiteur ni lecteur connecté', async () => {
    await appliquer(MIGRATION);
    for (const role of ['anon', 'authenticated'] as const) {
      const erreur = await erreurDe(commeRole(db, role, () => db.query(
        `select public.ranger_avis_newsletter('${ENVOYE}', null, 'opened', 'faux', '{}')`)));
      expect(erreur.code).toBe('42501');
    }
    expect((await db.query('select id from public.newsletter_events')).rows).toHaveLength(0);
  });

  it('un envoi de Resend n’appartient qu’à un seul numéro', async () => {
    await appliquer(MIGRATION);
    await db.exec(`update public.newsletter_issues set envoi_premium_id = 'envoi-1' where id = '${ENVOYE}'`);
    const erreur = await erreurDe(db.exec(`update public.newsletter_issues set envoi_premium_id = 'envoi-1' where id = '${BROUILLON}'`));
    expect(erreur.code).toBe('23505');
  });

  it('la corbeille garde et rend un brouillon avec ses nouvelles colonnes', async () => {
    await appliquer(MIGRATION);
    await db.exec(`update public.newsletter_issues set envoi_erreur = 'Resend ne répond pas.' where id = '${BROUILLON}'`);
    const appeler = async (sql: string) =>
      (await commeRole(db, 'service_role', () => db.query<{ r: Record<string, unknown> }>(`select ${sql} as r`))).rows[0]!.r;

    await appeler(`public.corbeille_mettre('newsletter_issues', '${BROUILLON}', '${ADMIN}')`);
    expect((await db.query(`select id from public.newsletter_issues where id = '${BROUILLON}'`)).rows).toHaveLength(0);

    const entree = (await db.query<{ id: string }>('select id from public.contenus_supprimes')).rows[0]!.id;
    await appeler(`public.corbeille_restaurer('${entree}')`);
    const rendu = await db.query(`select number, slug, envoi_erreur, envoi_premium_id from public.newsletter_issues where id = '${BROUILLON}'`);
    expect(rendu.rows).toEqual([{ number: 2, slug: '002-brouillon', envoi_erreur: 'Resend ne répond pas.', envoi_premium_id: null }]);
  });

  it('le retour arrière remet la base comme avant', async () => {
    const etat = async () => ({
      colonnes: (await db.query(`select table_name, column_name from information_schema.columns where table_schema = 'public' and table_name like 'newsletter%' order by 1, 2`)).rows,
      droits: (await db.query(`select table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name like 'newsletter%' and grantee in ('anon', 'authenticated') order by 1, 2, 3`)).rows,
      regles: (await db.query(`select tablename, policyname, cmd, roles::text, qual from pg_policies where tablename like 'newsletter%' order by 1, 2`)).rows,
      fonctions: (await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and proname like '%avis%' order by 1`)).rows,
    });
    const avant = await etat();
    await appliquer(MIGRATION);
    expect(await etat()).not.toEqual(avant);
    await appliquer(RETOUR);
    expect(await etat()).toEqual(avant);
  });

  it('la réplique dont partent les autres essais est bien l’état d’après la migration', async () => {
    const etat = async (sur: Base) => (await sur.query(`
      select table_name, column_name, data_type from information_schema.columns where table_schema = 'public' and table_name like 'newsletter%'
      union all select table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name like 'newsletter%' and grantee in ('anon', 'authenticated')
      union all select conrelid::regclass::text, conname, pg_get_constraintdef(oid) from pg_constraint where conrelid::regclass::text like 'newsletter%'
      order by 1, 2, 3`)).rows;
    await appliquer(MIGRATION);
    const replique = await baseModele();
    try {
      expect(await etat(db)).toEqual(await etat(replique));
    } finally {
      await replique.close();
    }
  }, DELAI_BASE);

  it('le retour arrière refuse de s’appliquer pendant un envoi', async () => {
    await appliquer(MIGRATION);
    await db.exec(`update public.newsletter_issues set status = 'sending' where id = '${BROUILLON}'`);
    expect((await erreurDe(appliquer(RETOUR))).message).toContain('Un envoi est en cours');
  });
});
