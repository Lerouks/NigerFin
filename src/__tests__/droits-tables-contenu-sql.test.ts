import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseSansCorbeille, type Base } from './helpers/base-corbeille';

/**
 * 00048 sur la réplique de la production : anon et authenticated ne gardent
 * que la lecture des tables de contenu, et le retour arrière rend exactement
 * les droits relevés avant (23/12/2026).
 */

const MIGRATION = readFileSync(new URL('../../supabase/migrations/00048_droits_tables_contenu.sql', import.meta.url), 'utf8');
const RETOUR = readFileSync(new URL('../../supabase/retours/00048_retour.sql', import.meta.url), 'utf8');

const CONTENU = ['articles', 'education_lessons', 'education_categories', 'learning_paths', 'learning_path_steps', 'legal_sections', 'strategic_enterprises'];
const TOUT = [...CONTENU, 'user_lesson_progress', 'comments', 'article_likes'];

async function acl(db: Base): Promise<Record<string, string>> {
  const { rows } = await db.query<{ t: string; acl: string }>(
    `select c.relname as t, array_to_string(array(select a::text from unnest(c.relacl) a where a::text ~ '^(anon|authenticated)='), ' ') as acl
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = any($1) order by 1`,
    [TOUT],
  );
  // L'ordre des rôles dans l'ACL ne compte pas : on les range.
  return Object.fromEntries(rows.map((r) => [r.t, r.acl.split(' ').sort().join(' ')]));
}

async function droit(db: Base, role: string, table: string, privilege: string): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', [role, `public.${table}`, privilege]);
  return rows[0]!.ok;
}

describe('00048 : droits des tables de contenu', () => {
  it('ne laisse à anon et authenticated aucune écriture sur le contenu, et rend tout au retour', async () => {
    const db = await baseSansCorbeille();
    const avant = await acl(db);

    await db.exec(MIGRATION);
    for (const table of CONTENU) {
      for (const role of ['anon', 'authenticated']) {
        for (const privilege of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'TRIGGER', 'REFERENCES']) {
          expect(await droit(db, role, table, privilege), `${role} ${privilege} ${table}`).toBe(false);
        }
      }
    }
    // La lecture publique reste là où elle était au niveau de la table.
    expect(await droit(db, 'anon', 'legal_sections', 'SELECT')).toBe(true);
    expect(await droit(db, 'anon', 'strategic_enterprises', 'SELECT')).toBe(true);
    // La progression des leçons : rien pour anon, l'écriture sous RLS pour le lecteur connecté.
    expect(await droit(db, 'anon', 'user_lesson_progress', 'SELECT')).toBe(false);
    for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(await droit(db, 'authenticated', 'user_lesson_progress', privilege)).toBe(true);
    }
    expect(await droit(db, 'authenticated', 'user_lesson_progress', 'TRUNCATE')).toBe(false);
    for (const table of ['comments', 'article_likes']) {
      expect(await droit(db, 'anon', table, 'SELECT')).toBe(true);
      expect(await droit(db, 'authenticated', table, 'TRUNCATE')).toBe(false);
    }

    await db.exec(RETOUR);
    expect(await acl(db)).toEqual(avant);
  }, 120_000);
});
