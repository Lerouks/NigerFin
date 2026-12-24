import { vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Une base Supabase en mémoire pour les essais du lot admin-gestion. Elle
 * comprend assez de PostgREST pour les routes de l'admin : filtres, tri,
 * pages, nombres exacts, écritures. Comme la vraie API, elle ne rend jamais
 * plus de 1 000 lignes par lecture, sans le signaler : c'est ce plafond
 * silencieux qui faussait les statistiques et la file « À certifier ».
 *
 * Ce fichier n'est pas un essai (il ne finit pas par .test.ts) : les essais
 * du lot l'importent.
 */

export type Ligne = Record<string, unknown>;

export const PLAFOND_API = 1000;

export interface Filtre {
  op: string;
  colonne: string;
  valeur: unknown;
}

export interface Appel {
  table: string;
  operation: 'select' | 'update' | 'upsert' | 'insert' | 'delete';
  colonnes: string;
  head: boolean;
  compte: boolean;
  valeurs?: Ligne | Ligne[];
  conflit?: string;
  filtres: Filtre[];
  tris: { colonne: string; croissant: boolean }[];
  plage?: [number, number];
  unique: 'aucun' | 'single' | 'maybeSingle';
}

type Reponse = { data: unknown; error: unknown; count: number | null };

const ISO = /^\d{4}-\d{2}-\d{2}T/;

/** Compare deux valeurs comme la base : les dates en instants, les nombres en nombres. */
function comparer(a: unknown, b: unknown): number {
  if (typeof a === 'string' && typeof b === 'string' && ISO.test(a) && ISO.test(b)) {
    return Date.parse(a) - Date.parse(b);
  }
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

function correspond(ligne: Ligne, f: Filtre): boolean {
  const v = ligne[f.colonne];
  switch (f.op) {
    case 'eq': return v === f.valeur;
    case 'neq': return v !== f.valeur;
    case 'gt': return v != null && comparer(v, f.valeur) > 0;
    case 'gte': return v != null && comparer(v, f.valeur) >= 0;
    case 'lt': return v != null && comparer(v, f.valeur) < 0;
    case 'lte': return v != null && comparer(v, f.valeur) <= 0;
    case 'in': return (f.valeur as unknown[]).includes(v);
    case 'is': return f.valeur === null ? v == null : v === f.valeur;
    case 'not.is': return f.valeur === null ? v != null : v !== f.valeur;
    case 'or': {
      // Seule forme utilisée par l'admin : « email.ilike.%x%,full_name.ilike.%x% ».
      return String(f.valeur).split(',').some((clause) => {
        const [colonne, operateur, ...reste] = clause.split('.');
        const motif = reste.join('.').replace(/%/g, '').toLowerCase();
        return operateur === 'ilike' && String(ligne[colonne ?? ''] ?? '').toLowerCase().includes(motif);
      });
    }
    default: throw new Error(`filtre non simulé : ${f.op}`);
  }
}

function projeter(ligne: Ligne, colonnes: string): Ligne {
  if (colonnes.trim() === '*' || colonnes.includes('(')) return { ...ligne };
  const choisies = colonnes.split(',').map((c) => c.trim()).filter(Boolean);
  return Object.fromEntries(choisies.map((c) => [c, ligne[c] ?? null]));
}

/**
 * `tables` est modifié en place par les écritures : l'essai lit l'état final.
 * `erreur(appel)` rend une erreur à simuler pour cet appel, ou rien.
 */
export function baseFactice(
  tables: Record<string, Ligne[]>,
  options: { erreur?: (appel: Appel) => unknown } = {},
) {
  const appels: Appel[] = [];

  const executer = (appel: Appel): Reponse => {
    const erreur = options.erreur?.(appel);
    if (erreur) return { data: null, error: erreur, count: null };

    const table = (tables[appel.table] ??= []);
    const retenues = table.filter((ligne) => appel.filtres.every((f) => correspond(ligne, f)));

    if (appel.operation === 'update') {
      for (const ligne of retenues) Object.assign(ligne, appel.valeurs);
      return { data: null, error: null, count: null };
    }
    if (appel.operation === 'delete') {
      tables[appel.table] = table.filter((ligne) => !retenues.includes(ligne));
      return { data: null, error: null, count: null };
    }
    if (appel.operation === 'insert' || appel.operation === 'upsert') {
      const nouvelles = Array.isArray(appel.valeurs) ? appel.valeurs : [appel.valeurs ?? {}];
      for (const valeurs of nouvelles) {
        const cle = appel.conflit;
        const existante = cle ? table.find((ligne) => ligne[cle] === valeurs[cle]) : undefined;
        if (appel.operation === 'upsert' && existante) Object.assign(existante, valeurs);
        else table.push({ ...valeurs });
      }
      return { data: null, error: null, count: null };
    }

    const triees = [...retenues];
    for (const tri of [...appel.tris].reverse()) {
      triees.sort((a, b) => comparer(a[tri.colonne], b[tri.colonne]) * (tri.croissant ? 1 : -1));
    }
    const count = appel.compte ? triees.length : null;
    if (appel.head) return { data: null, error: null, count };

    const [debut, fin] = appel.plage ?? [0, triees.length - 1];
    const page = triees.slice(debut, Math.min(fin + 1, debut + PLAFOND_API)).map((l) => projeter(l, appel.colonnes));

    if (appel.unique === 'single') {
      return page.length === 1
        ? { data: page[0], error: null, count }
        : { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, count };
    }
    if (appel.unique === 'maybeSingle') {
      return page.length <= 1
        ? { data: page[0] ?? null, error: null, count }
        : { data: null, error: { code: 'PGRST116', message: 'multiple rows returned' }, count };
    }
    return { data: page, error: null, count };
  };

  const from = vi.fn((nomTable: string) => {
    const appel: Appel = {
      table: nomTable,
      operation: 'select',
      colonnes: '*',
      head: false,
      compte: false,
      filtres: [],
      tris: [],
      unique: 'aucun',
    };
    const chaine: Record<string, unknown> = {};
    chaine.select = (colonnes = '*', opts: { count?: string; head?: boolean } = {}) => {
      if (appel.operation === 'select') {
        appel.colonnes = colonnes;
        appel.compte = opts.count === 'exact';
        appel.head = opts.head === true;
      }
      return chaine;
    };
    chaine.update = (valeurs: Ligne) => Object.assign(appel, { operation: 'update', valeurs }) && chaine;
    chaine.insert = (valeurs: Ligne | Ligne[]) => Object.assign(appel, { operation: 'insert', valeurs }) && chaine;
    chaine.upsert = (valeurs: Ligne | Ligne[], opts: { onConflict?: string } = {}) =>
      Object.assign(appel, { operation: 'upsert', valeurs, conflit: opts.onConflict ?? 'id' }) && chaine;
    chaine.delete = () => Object.assign(appel, { operation: 'delete' }) && chaine;
    for (const op of ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'is']) {
      chaine[op] = (colonne: string, valeur: unknown) => {
        appel.filtres.push({ op, colonne, valeur });
        return chaine;
      };
    }
    chaine.not = (colonne: string, operateur: string, valeur: unknown) => {
      appel.filtres.push({ op: `not.${operateur}`, colonne, valeur });
      return chaine;
    };
    chaine.or = (expression: string) => {
      appel.filtres.push({ op: 'or', colonne: '', valeur: expression });
      return chaine;
    };
    chaine.order = (colonne: string, opts: { ascending?: boolean } = {}) => {
      appel.tris.push({ colonne, croissant: opts.ascending !== false });
      return chaine;
    };
    chaine.range = (debut: number, fin: number) => {
      appel.plage = [debut, fin];
      return chaine;
    };
    chaine.limit = (n: number) => {
      appel.plage = [0, n - 1];
      return chaine;
    };
    chaine.single = () => Object.assign(appel, { unique: 'single' }) && chaine;
    chaine.maybeSingle = () => Object.assign(appel, { unique: 'maybeSingle' }) && chaine;
    chaine.then = (ok: (r: Reponse) => unknown, ko?: (e: unknown) => unknown) => {
      appels.push(appel);
      return Promise.resolve(executer(appel)).then(ok, ko);
    };
    return chaine;
  });

  return { service: { from } as unknown as SupabaseClient, from, appels, tables };
}

/** Les écritures faites sur une table, dans l'ordre. */
export function ecritures(appels: readonly Appel[], table: string): Appel[] {
  return appels.filter((a) => a.table === table && a.operation !== 'select');
}
