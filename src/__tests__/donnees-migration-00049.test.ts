import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { baseSansCorbeille } from './helpers/base-corbeille';

/**
 * Migration 00049 (textes et faits relus le 23/12/2026) et son retour arrière.
 * Chaque mise à jour vise une ligne par son id et par la valeur exacte d'avant ;
 * le retour remet cette valeur, ciblé de la même façon.
 */

const lire = (chemin: string) => readFileSync(new URL(`../../supabase/${chemin}`, import.meta.url), 'utf8');
const MIGRATION = lire('migrations/00049_contenus_textes_et_faits.sql');
const RETOUR = lire('retours/00049_retour.sql');

/** Une valeur SQL de ces fichiers : null, un entier, un texte $t$…$t$ ou du JSON $j$…$j$::jsonb. */
const VALEUR = String.raw`null|\d+|\$t\$[\s\S]*?\$t\$|\$j\$[\s\S]*?\$j\$::jsonb`;
const MISE_A_JOUR = new RegExp(
  String.raw`update public\.(\w+)\n   set (\w+) = (${VALEUR})(?:,\n       updated_at = (now\(\)|'[^']+'))?\n where id = '([0-9a-f-]{36})'\n   and (\w+) (is null|= (?:${VALEUR}));\n`,
  'g',
);

interface MiseAJour {
  table: string;
  colonne: string;
  nouveau: string;
  date: string | undefined;
  id: string;
  ancien: string;
}

function misesAJour(sql: string): MiseAJour[] {
  return [...sql.matchAll(MISE_A_JOUR)].map((m) => {
    expect(m[6]).toBe(m[2]);
    return { table: m[1]!, colonne: m[2]!, nouveau: m[3]!, date: m[4], id: m[5]!, ancien: m[7] === 'is null' ? 'null' : m[7]!.slice(2) };
  });
}

/** Le fichier sans ses commentaires, ses mises à jour ni ses valeurs : il ne doit rester que la transaction. */
function reste(sql: string): string {
  return sql
    .replace(MISE_A_JOUR, '')
    .split('\n')
    .filter((l) => !l.startsWith('--'))
    .join('\n')
    .replace(/\s+/g, ' ')
    .trim();
}

const MIGRATIONS = misesAJour(MIGRATION);
const RETOURS = misesAJour(RETOUR);

/**
 * Règle du 26/11/2026 : aucun chiffre antérieur à 2025 dans une leçon. Une date
 * d'événement sans chiffre (création, fermeture, changement de protocole, loi)
 * peut rester : seules celles-ci, mot pour mot, échappent au contrôle des années.
 */
const DATES_D_EVENEMENTS = [
  'NITA S.A., créée en 2017',
  '- **2024** : Renégociation des contrats miniers',
  'COMINAK, fermée en 2021',
  'une blockchain créée en 2015',
  'Proof of Stake (depuis 2022)',
  'En septembre 2022, Ethereum est passé du Proof of Work au Proof of Stake',
  'Régulation MiCA</td><td>Cadre complet depuis 2024',
];

describe('Migration 00049 : forme', () => {
  it('une transaction faite seulement de mises à jour ciblées, sans autre opération', () => {
    expect(MIGRATIONS.length).toBeGreaterThan(30);
    expect(reste(MIGRATION)).toBe('begin; commit;');
    expect(reste(RETOUR)).toBe('begin; commit;');
    for (const sql of [MIGRATION, RETOUR]) {
      const sansValeurs = sql.replace(new RegExp(VALEUR, 'g'), "''");
      expect(sansValeurs).not.toMatch(/\b(create|alter|drop|delete|insert|truncate|grant|revoke)\b/i);
    }
  });

  it('une seule mise à jour par colonne d’une ligne', () => {
    const cles = MIGRATIONS.map((m) => `${m.table} ${m.id} ${m.colonne}`);
    expect(new Set(cles).size).toBe(cles.length);
  });

  it('chaque mise à jour a son inverse exact dans le retour', () => {
    expect(RETOURS).toHaveLength(MIGRATIONS.length);
    for (const m of MIGRATIONS) {
      const r = RETOURS.find((x) => x.table === m.table && x.id === m.id && x.colonne === m.colonne);
      expect(r, `${m.table} ${m.id} ${m.colonne}`).toBeDefined();
      expect(r!.ancien).toBe(m.nouveau);
      expect(r!.nouveau).toBe(m.ancien);
      // Les pages et les leçons retrouvent aussi leur date de mise à jour d'avant.
      if (m.table === 'legal_sections' || m.table === 'education_lessons') {
        expect(m.date).toBe('now()');
        expect(r!.date).toMatch(/^'\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
      } else {
        expect(m.date).toBeUndefined();
        expect(r!.date).toBeUndefined();
      }
    }
  });

  it('les nouveaux textes suivent les règles du site', () => {
    for (const m of MIGRATIONS) {
      expect(m.nouveau).not.toMatch(/NFI Report|Premium|[\u2013\u2014]/);
    }
    const lecons = MIGRATIONS.filter((m) => m.table === 'education_lessons');
    const sansDatesDEvenements = (texte: string) => DATES_D_EVENEMENTS.reduce((t, d) => t.split(d).join(''), texte);
    for (const m of lecons) expect(sansDatesDEvenements(m.nouveau)).not.toMatch(/\b20(?:0\d|1\d|2[0-4])\b|milliards FCFA/);
    // Chaque date gardée figure dans une seule leçon de la migration : la liste ne garde rien de périmé.
    for (const d of DATES_D_EVENEMENTS) expect(lecons.filter((m) => m.nouveau.includes(d)), d).toHaveLength(1);
    // La marque n'a plus sa casse d'avant dans aucun texte des pages relu ici.
    expect(MIGRATIONS.filter((m) => m.table === 'legal_sections').every((m) => !m.nouveau.includes('NFI Report'))).toBe(true);
  });
});

/** Voir journal-systeme-sql.test.ts : une base PGlite peut mettre plus de 10 s à démarrer sur un Mac chargé. */
const DELAI_BASE = 60_000;

describe('Migration 00049 : passage puis retour sur une vraie base', () => {
  let db: PGlite;
  const CATEGORIE = '00000000-0000-4000-8000-000000000001';
  const DATE_DE_DEPART = '2026-01-01 00:00:00+00';

  const lignes = new Map<string, MiseAJour[]>();
  for (const m of MIGRATIONS) lignes.set(`${m.table} ${m.id}`, [...(lignes.get(`${m.table} ${m.id}`) ?? []), m]);

  /** Vrai si chaque colonne visée porte la valeur donnée (« nouveau » ou « ancien »). */
  async function porte(quoi: 'nouveau' | 'ancien'): Promise<boolean[]> {
    const resultats: boolean[] = [];
    for (const m of MIGRATIONS) {
      const valeur = m[quoi];
      const test = valeur === 'null' ? `${m.colonne} is null` : `${m.colonne} = ${valeur}`;
      const { rows } = await db.query<{ ok: boolean }>(`select (${test}) as ok from public.${m.table} where id = '${m.id}'`);
      resultats.push(rows[0]?.ok === true);
    }
    return resultats;
  }

  beforeAll(async () => {
    db = await baseSansCorbeille();
    await db.exec(`insert into public.education_categories (id, slug, title) values ('${CATEGORIE}', 'essai', 'Essai')`);
    // Chaque ligne visée, avec ses valeurs d'avant (lues dans la migration elle-même).
    for (const [cle, colonnes] of lignes) {
      const [table, id] = cle.split(' ') as [string, string];
      const noms = ['id', ...colonnes.map((c) => c.colonne)];
      const valeurs = [`'${id}'`, ...colonnes.map((c) => c.ancien)];
      const obligatoires: Record<string, Array<[string, string]>> = {
        strategic_enterprises: [['name', "'Essai'"], ['sector', "'Essai'"]],
        education_lessons: [['category_id', `'${CATEGORIE}'`], ['title', "'Essai'"], ['updated_at', `'${DATE_DE_DEPART}'`]],
        legal_sections: [['page_slug', "'essai'"], ['heading', "'Essai'"], ['updated_at', `'${DATE_DE_DEPART}'`]],
      };
      for (const [nom, valeur] of obligatoires[table] ?? []) {
        noms.push(nom);
        valeurs.push(valeur);
      }
      await db.exec(`insert into public.${table} (${noms.join(', ')}) values (${valeurs.join(', ')})`);
    }
  }, DELAI_BASE);

  afterAll(async () => {
    await db?.close();
  });

  it('la migration pose chaque nouvelle valeur, une seconde fois elle ne change rien', async () => {
    await db.exec(MIGRATION);
    expect(await porte('nouveau')).toEqual(MIGRATIONS.map(() => true));
    const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.legal_sections where updated_at = '${DATE_DE_DEPART}'`);
    expect(rows[0]!.n).toBe(0);
    await db.exec(MIGRATION);
    expect(await porte('nouveau')).toEqual(MIGRATIONS.map(() => true));
  });

  it('le retour remet chaque valeur d’avant et sa date de mise à jour', async () => {
    await db.exec(RETOUR);
    expect(await porte('ancien')).toEqual(MIGRATIONS.map(() => true));
    for (const r of RETOURS.filter((x) => x.date !== undefined)) {
      const { rows } = await db.query<{ ok: boolean }>(`select updated_at = ${r.date}::timestamptz as ok from public.${r.table} where id = '${r.id}'`);
      expect(rows[0]!.ok, `${r.table} ${r.id}`).toBe(true);
    }
  });

  it('un texte changé entre-temps n’est pas touché', async () => {
    const m = MIGRATIONS.find((x) => x.table === 'legal_sections')!;
    await db.exec(`update public.legal_sections set text = 'Texte changé dans l''admin' where id = '${m.id}'`);
    await db.exec(MIGRATION);
    const { rows } = await db.query<{ text: string }>(`select text from public.legal_sections where id = '${m.id}'`);
    expect(rows[0]!.text).toBe("Texte changé dans l'admin");
  });
});
