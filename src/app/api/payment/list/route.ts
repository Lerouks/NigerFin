import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { parsePagination, paginatedResponse } from '@/lib/pagination';
import { isOneOf } from '@/lib/validation';
import { appDuMac, PAGE_VERIFICATION, sessionVerifiee } from '@/lib/admin-auth';
import { SESSION_EXPIREE, SERVICE_INDISPONIBLE } from '@/lib/api/messages';
import * as Sentry from '@sentry/nextjs';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });
    }

    // Check if admin
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    // Tous les paiements : seulement après la double vérification (11/12/2026),
    // ou pour l'app du Mac, comme les routes admin. Un admin sans elle reçoit
    // un refus clair : avant le 23/12/2026, il recevait en silence ses seuls
    // paiements, une liste fausse que rien ne signalait.
    const isAdmin = profile?.role === 'admin';
    if (isAdmin && !(await sessionVerifiee(supabase)) && !(await appDuMac())) {
      return NextResponse.json(
        { error: 'Double vérification requise.', code: 'verification_requise', verification: PAGE_VERIFICATION },
        { status: 403 },
      );
    }
    const params = parsePagination(request.nextUrl.searchParams);

    // Validate status filter
    const statusFilter = request.nextUrl.searchParams.get('status');
    const validStatuses = ['pending', 'abandoned', 'verified', 'rejected'] as const;
    if (statusFilter && !isOneOf(statusFilter, validStatuses)) {
      return NextResponse.json({ error: 'Filtre de statut inconnu.' }, { status: 400 });
    }

    if (isAdmin) {
      const serviceClient = createServiceClient();
      if (!serviceClient) {
        return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
      }

      // Le total du filtre : l'écran l'affiche et demande les pages suivantes
      // tant qu'il en reste. Un total illisible ferait croire la liste complète.
      let countQuery = serviceClient
        .from('payment_requests')
        .select('*', { count: 'exact', head: true });
      if (statusFilter) countQuery = countQuery.eq('status', statusFilter);
      const { count, error: erreurTotal } = await countQuery;
      if (erreurTotal) {
        return NextResponse.json({ error: 'Le nombre de paiements n’a pas pu être lu. Réessayez.' }, { status: 500 });
      }

      // L'identifiant départage deux demandes de la même seconde : sans lui,
      // une ligne pourrait passer d'une page à l'autre, ou n'apparaître dans aucune.
      let query = serviceClient
        .from('payment_requests')
        .select('*, user_profiles!payment_requests_user_profile_fkey(email, full_name)')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(params.offset, params.offset + params.limit - 1);

      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;

      if (error) {
        Sentry.captureException(error, { tags: { context: 'payment-list-admin' } });
        return NextResponse.json({ error: 'Les paiements n’ont pas pu être lus. Réessayez.' }, { status: 500 });
      }

      // Les paiements validés de la page qui ont déjà leur facture certifiée :
      // l'écran propose « Remplacer la facture » pour eux seuls, et « Déposer la
      // facture certifiée » pour les autres.
      const lignes = (data || []) as { id: string; status: string }[];
      const valides = lignes.filter((p) => p.status === 'verified').map((p) => p.id);
      const certifies = new Set<string>();
      if (valides.length > 0) {
        const { data: factures, error: erreurFactures } = await serviceClient
          .from('invoices')
          .select('payment_request_id')
          .in('payment_request_id', valides);
        if (erreurFactures) {
          return NextResponse.json({ error: 'Les factures de ces paiements n’ont pas pu être lues. Réessayez.' }, { status: 500 });
        }
        for (const f of factures ?? []) certifies.add(f.payment_request_id as string);
      }
      const avecFacture = lignes.map((p) => ({ ...p, facture_certifiee: certifies.has(p.id) }));

      return NextResponse.json(paginatedResponse(avecFacture, count || 0, params));
    }

    // Regular user: list own payment requests with pagination
    const { count } = await supabase
      .from('payment_requests')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    const { data, error } = await supabase
      .from('payment_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(params.offset, params.offset + params.limit - 1);

    if (error) {
      Sentry.captureException(error, { tags: { context: 'payment-list' } });
      return NextResponse.json({ error: 'Vos paiements n’ont pas pu être lus. Réessayez.' }, { status: 500 });
    }

    return NextResponse.json(paginatedResponse(data || [], count || 0, params));
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'payment-list' } });
    return NextResponse.json({ error: 'Les paiements n’ont pas pu être lus. Réessayez.' }, { status: 500 });
  }
}
