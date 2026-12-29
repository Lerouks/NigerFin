import { describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';

/**
 * L'export des cours, pour les membres : un cours que plus aucune source
 * n'alimente (l'uranium, le BRVM Composite de l'ancien tableau) n'a pas de
 * valeur en base. `Number(null)` vaut 0 : le fichier affichait donc l'uranium
 * « à 0,00 », et une variation non renseignée « à 0,00 % ».
 */

const LIGNES = [
  { name: 'Or (once)', symbol: 'XAU', type: 'commodity', value: '3634', change: '12.5', change_percent: '0.35', unit: 'USD', source: 'Yahoo Finance', updated_at: '2026-12-29T06:00:00Z', description: null },
  { name: 'Bitcoin', symbol: 'BTC', type: 'crypto', value: '48593', change: null, change_percent: null, unit: 'USD', source: 'CMC', updated_at: '2026-12-29T06:00:00Z', description: null },
  { name: 'Uranium (lb)', symbol: 'U3O8', type: 'commodity', value: null, change: null, change_percent: null, unit: 'USD', source: null, updated_at: '2026-07-21T06:00:00Z', description: null },
];

const PROFIL = { role: 'premium', subscription_status: 'active', subscription_end: '2099-01-01T00:00:00Z' };

function requete(table: string) {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) chaine[m] = () => chaine;
  chaine.single = async () => ({ data: PROFIL, error: null });
  chaine.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: table === 'market_data' ? LIGNES : null, error: null }).then(ok);
  return chaine;
}
const client = { from: requete, auth: { getUser: async () => ({ data: { user: { id: 'membre' } } }) } };

vi.mock('@/lib/supabase', () => ({
  createServerSupabaseClient: vi.fn(async () => client),
  createServiceClient: vi.fn(() => client),
}));
vi.mock('@/lib/admin-auth', () => ({ sessionVerifiee: vi.fn(async () => false) }));

describe("L'export des cours ne transforme pas une absence en zéro", () => {
  it('écarte un cours sans valeur et laisse vide une variation non renseignée', async () => {
    const { GET } = await import('@/app/api/market-data/export/route');
    const reponse = await GET();
    expect(reponse.status).toBe(200);

    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.load(await reponse.arrayBuffer());
    const feuille = classeur.worksheets[0]!;
    const lignes = [2, 3, 4].map((n) => [1, 4, 5, 6].map((c) => feuille.getRow(n).getCell(c).value));

    expect(lignes[0]).toEqual(['Or (once)', 3634, 12.5, 0.35]);
    expect(lignes[1]).toEqual(['Bitcoin', 48593, null, null]);
    expect(lignes[2]).toEqual([null, null, null, null]);
  });
});
