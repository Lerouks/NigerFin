import { vi } from 'vitest';
import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/admin-auth';

/**
 * Une base factice pour les essais des routes de l'admin (lot admin-contenu) :
 * chaque demande faite à la base est notée (table, opération, filtres,
 * valeurs), et sa réponse est choisie essai par essai. Le fichier d'essai doit
 * simuler '@/lib/admin-auth' (vi.mock) avant d'importer ce module.
 */

export type Operation = 'select' | 'insert' | 'update' | 'upsert' | 'delete';

export interface Demande {
  table: string;
  operation: Operation;
  colonnes?: string;
  /** Options de select (count, head) ou d'upsert (onConflict). */
  options?: Record<string, unknown>;
  valeurs?: unknown;
  /** [méthode, colonne, valeur] : eq, neq, gte, in, order… */
  filtres: [string, unknown, unknown][];
}

export interface Reponse {
  data?: unknown;
  error?: { code?: string; message?: string } | null;
  count?: number | null;
}

export function baseFactice(repondre: (d: Demande) => Reponse | undefined = () => undefined) {
  const demandes: Demande[] = [];
  const from = vi.fn((table: string) => {
    const demande: Demande = { table, operation: 'select', filtres: [] };
    const chaine: Record<string, unknown> = {};
    chaine.select = (colonnes?: string, options?: Record<string, unknown>) => {
      if (demande.operation === 'select') {
        demande.colonnes = colonnes;
        demande.options = options;
      }
      return chaine;
    };
    chaine.insert = (valeurs: unknown) => { demande.operation = 'insert'; demande.valeurs = valeurs; return chaine; };
    chaine.update = (valeurs: unknown) => { demande.operation = 'update'; demande.valeurs = valeurs; return chaine; };
    chaine.upsert = (valeurs: unknown, options?: Record<string, unknown>) => {
      demande.operation = 'upsert';
      demande.valeurs = valeurs;
      demande.options = options;
      return chaine;
    };
    chaine.delete = () => { demande.operation = 'delete'; return chaine; };
    for (const methode of ['eq', 'neq', 'gte', 'lte', 'gt', 'lt', 'in', 'is', 'order', 'limit', 'range', 'or', 'not']) {
      chaine[methode] = (colonne: unknown, valeur: unknown) => {
        demande.filtres.push([methode, colonne, valeur]);
        return chaine;
      };
    }
    const finir = () => {
      demandes.push(demande);
      const r = repondre(demande) ?? {};
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null, count: r.count ?? null });
    };
    chaine.single = finir;
    chaine.maybeSingle = finir;
    chaine.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => finir().then(ok, ko);
    return chaine;
  });
  return { client: { from } as unknown as SupabaseClient, demandes, from };
}

/** Un filtre posé sur une demande, ou undefined. */
export function filtre(d: Demande, methode: string, colonne: string): unknown {
  return d.filtres.find(([m, c]) => m === methode && c === colonne)?.[2];
}

type Garde = Awaited<ReturnType<typeof requireAdmin>>;

export const ADMIN_ID = '00000000-0000-4000-8000-000000000001';

export function admin(client: SupabaseClient): void {
  vi.mocked(requireAdmin).mockResolvedValue({ user: { id: ADMIN_ID }, serviceClient: client } as unknown as Garde);
}

/** Le refus de requireAdmin pour une session sans le code à six chiffres (une réponse neuve à chaque appel). */
export function sansDoubleVerification(): void {
  vi.mocked(requireAdmin).mockImplementation(async () => ({
    error: NextResponse.json(
      { error: 'Double vérification requise.', code: 'verification_requise', verification: '/connexion/verification' },
      { status: 403 },
    ),
  }) as unknown as Garde);
}

/** La réponse d'une route : une route qui ne rendrait rien ferait échouer l'essai au lieu de passer inaperçue. */
export async function rendue<T>(appel: Promise<T | undefined> | T | undefined): Promise<T> {
  const reponse = await appel;
  if (reponse === undefined) throw new Error('la route n’a rendu aucune réponse');
  return reponse;
}
