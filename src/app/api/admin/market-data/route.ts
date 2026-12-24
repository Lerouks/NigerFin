import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { serverError } from '@/lib/api-error';
import { parseJsonBody, isValidUUID } from '@/lib/validation';
import { lireValeurDeCours } from '@/components/admin/valeur-de-cours';

// Sec H-2 : allowlist explicite des champs autorises en POST/PUT.
// Avant : { id, ...updates } => mass-assignment possible sur n'importe
// quelle colonne. Ici on accepte uniquement les colonnes editables par l'UI.
const MARKET_TYPE = z.enum(['currency', 'commodity', 'index', 'crypto']);

const CreateBody = z.object({
  name: z.string().min(1).max(120),
  symbol: z.string().min(1).max(32),
  type: MARKET_TYPE,
  value: z.union([z.string(), z.number()]).optional(),
  unit: z.string().max(32).optional(),
  source: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  education_link: z.string().max(500).optional(),
});

const UpdateBody = z.object({
  id: z.string().refine((v) => isValidUUID(v), { message: 'Identifiant de cours invalide.' }),
  name: z.string().min(1).max(120).optional(),
  symbol: z.string().min(1).max(32).optional(),
  type: MARKET_TYPE.optional(),
  value: z.union([z.string(), z.number()]).optional(),
  unit: z.string().max(32).optional(),
  source: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  education_link: z.string().max(500).optional(),
});

function revalidateMarketPages() {
  revalidatePath('/');
}

/**
 * La valeur reçue, ou une réponse 400. Jusqu'au 23/12/2026, une valeur vide ou
 * illisible devenait 0 à la création et NaN (enregistré nul) à la modification :
 * 0 partait sur le site public, avec une variation de -100 %.
 */
function valeurRecue(brute: string | number | undefined): { ok: true; valeur: number } | { ok: false; reponse: NextResponse } {
  const vide = brute === undefined || (typeof brute === 'string' && (brute.trim() === '' || brute.trim() === '-'));
  if (vide) {
    return { ok: false, reponse: NextResponse.json({ error: 'Valeur manquante.' }, { status: 400 }) };
  }
  const valeur = lireValeurDeCours(brute);
  if (valeur === null) {
    return { ok: false, reponse: NextResponse.json({ error: 'Valeur illisible. Écrivez un nombre, par exemple 655,96.' }, { status: 400 }) };
  }
  return { ok: true, valeur };
}

// GET: list all market data (admin only)
export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { data, error } = await auth.serviceClient
    .from('market_data')
    .select('*')
    .order('type')
    .order('name');

  if (error) {
    return serverError(error, 'admin-market-data');
  }

  return NextResponse.json(data);
}

// POST: create new market data entry
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const { serviceClient } = auth;

  const parsed = await parseJsonBody(request, CreateBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const { name, symbol, type, value, unit, source, description, education_link } = parsed.data;
  const lue = valeurRecue(value);
  if (!lue.ok) return lue.reponse;

  const { data, error } = await serviceClient
    .from('market_data')
    .insert({
      name,
      symbol,
      type,
      value: lue.valeur,
      // Une ligne qui vient d'etre creee n'a AUCUNE variation mesuree : on laisse
      // NULL. Ecrire 0 ici faisait naitre chaque nouvel indicateur avec une
      // variation « nulle » que l'interface presentait ensuite comme « Stable »,
      // c'est-a-dire une affirmation de marche que personne n'avait mesuree.
      change: null,
      change_percent: null,
      previous_close: null,
      unit: unit || '',
      source: source || '',
      description: description || '',
      education_link: education_link || '',
    })
    .select()
    .single();

  if (error) {
    return serverError(error, 'admin-market-data');
  }

  revalidateMarketPages();
  return NextResponse.json(data);
}

// PUT: update existing market data entry
export async function PUT(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const { serviceClient } = auth;

  const parsed = await parseJsonBody(request, UpdateBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const { id, ...rawUpdates } = parsed.data;

  // Build updates from allowlist only (defensive : Zod a deja filtre,
  // mais on construit explicitement le payload pour ecarter tout risque
  // de mass-assignment futur).
  const updates: Record<string, unknown> = {};
  if (rawUpdates.name !== undefined) updates.name = rawUpdates.name;
  if (rawUpdates.symbol !== undefined) updates.symbol = rawUpdates.symbol;
  if (rawUpdates.type !== undefined) updates.type = rawUpdates.type;
  if (rawUpdates.unit !== undefined) updates.unit = rawUpdates.unit;
  if (rawUpdates.source !== undefined) updates.source = rawUpdates.source;
  if (rawUpdates.description !== undefined) updates.description = rawUpdates.description;
  if (rawUpdates.education_link !== undefined) updates.education_link = rawUpdates.education_link;

  // Une valeur absente de la demande laisse celle de la base telle quelle
  // (une ligne « indisponible » reste indisponible) ; une valeur envoyée vide
  // ou illisible est refusée.
  if (rawUpdates.value !== undefined) {
    const lue = valeurRecue(rawUpdates.value);
    if (!lue.ok) return lue.reponse;
    const v = lue.valeur;
    updates.value = v;

    // Auto-calculate daily variation based on previous_close
    const { data: current } = await serviceClient
      .from('market_data')
      .select('value, previous_close')
      .eq('id', id)
      .single();

    // La variation n'est calculee que si une cloture precedente EXISTE
    // reellement. Sans elle, on laisse NULL : autrefois le code retombait sur
    // la valeur courante, ce qui donnait mecaniquement une variation de 0
    // affichee comme « Stable », alors qu'aucune comparaison n'avait eu lieu.
    if (current) {
      const cloturePrecedente =
        current.previous_close === null ? null : Number(current.previous_close);

      if (cloturePrecedente !== null && cloturePrecedente !== 0) {
        updates.change = Math.round((v - cloturePrecedente) * 100) / 100;
        updates.change_percent =
          Math.round(((v - cloturePrecedente) / cloturePrecedente) * 10000) / 100;
      } else {
        updates.change = null;
        updates.change_percent = null;
      }
    }
  }

  const { data, error } = await serviceClient
    .from('market_data')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return serverError(error, 'admin-market-data');
  }

  revalidateMarketPages();
  return NextResponse.json(data);
}

// DELETE: remove market data entry
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;
  const { serviceClient } = auth;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id || !isValidUUID(id)) {
    return NextResponse.json({ error: 'Identifiant de cours manquant ou invalide.' }, { status: 400 });
  }

  const { error } = await serviceClient
    .from('market_data')
    .delete()
    .eq('id', id);

  if (error) {
    return serverError(error, 'admin-market-data');
  }

  revalidateMarketPages();
  return NextResponse.json({ success: true });
}
