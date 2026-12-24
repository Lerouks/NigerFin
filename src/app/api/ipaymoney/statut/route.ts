import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { SESSION_EXPIREE, SERVICE_INDISPONIBLE } from '@/lib/api/messages';

/**
 * Où en est un paiement iPay du lecteur connecté ? « Mon compte » le demande
 * au retour d'un paiement encore en attente, pour n'annoncer « Paiement reçu »
 * qu'une fois la demande validée (23/12/2026). Avant, l'avis se fiait au rôle
 * du compte, et un membre qui prolongeait son accès lisait « Paiement reçu »
 * alors que rien n'était confirmé.
 *
 * Seules les demandes du lecteur lui-même sont lues : une référence d'un
 * autre compte répond « introuvable ».
 */
type StatutPaiement = 'valide' | 'en_attente' | 'echoue';

export async function GET(request: NextRequest) {
  const ref = request.nextUrl.searchParams.get('ref');
  if (!ref || ref.length > 100) {
    return NextResponse.json({ error: 'Référence de paiement manquante.' }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const service = createServiceClient();
  if (!supabase || !service) {
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });
  }

  const { data, error } = await service
    .from('payment_requests')
    .select('status')
    .eq('transaction_number', ref)
    .eq('payment_method', 'ipaymoney')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    Sentry.captureException(error, { tags: { context: 'ipaymoney-statut' } });
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Ce paiement est introuvable.' }, { status: 404 });
  }

  const statut: StatutPaiement = data.status === 'verified' ? 'valide' : data.status === 'pending' ? 'en_attente' : 'echoue';
  return NextResponse.json({ statut }, { headers: { 'Cache-Control': 'no-store' } });
}
