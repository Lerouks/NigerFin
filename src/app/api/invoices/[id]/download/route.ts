import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { downloadInvoicePdf } from '@/lib/invoices/storage';
import { isValidUUID } from '@/lib/validation';
import { serverError } from '@/lib/api-error';
import { sessionVerifiee } from '@/lib/admin-auth';
import { SERVICE_INDISPONIBLE } from '@/lib/api/messages';

interface Params {
  id: string;
}

/**
 * GET /api/invoices/:id/download
 * Envoie la facture certifiée (PDF e-SECeF) à son propriétaire ou à un admin.
 *
 * Ouverte depuis le bouton du mail, cette adresse arrive souvent dans un
 * navigateur sans session (Gmail ou Mail sur téléphone) : une visite de
 * navigateur est alors renvoyée vers la connexion, puis vers les factures du
 * compte, au lieu d'une ligne de code brute (23/12/2026). Les appels du site
 * (fetch) gardent leurs réponses JSON.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<Params> }) {
  const visite = (req.headers.get('accept') ?? '').includes('text/html');
  const versLeCompte = () => NextResponse.redirect(new URL('/compte?facture=indisponible#factures', req.url));
  try {
    const { id } = await ctx.params;
    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Identifiant facture invalide' }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (visite) {
        return NextResponse.redirect(new URL(`/connexion?next=${encodeURIComponent('/compte#factures')}`, req.url));
      }
      return NextResponse.json({ error: 'Authentification requise' }, { status: 401 });
    }

    const service = createServiceClient();
    if (!service) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    const { data: invoice, error } = await service
      .from('invoices')
      .select('user_id, invoice_number, pdf_path')
      .eq('id', id)
      .single();

    if (error || !invoice) {
      if (visite) return versLeCompte();
      return NextResponse.json({ error: 'Facture introuvable' }, { status: 404 });
    }

    // Authorization : owner OR admin role
    const { data: profile } = await service
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const isOwner = invoice.user_id === user.id;
    // La facture d'un autre : seulement après la double vérification (11/12/2026).
    const isAdmin = profile?.role === 'admin' && (await sessionVerifiee(supabase));
    if (!isOwner && !isAdmin) {
      if (visite) return versLeCompte();
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 });
    }

    if (!invoice.pdf_path) {
      if (visite) return versLeCompte();
      return NextResponse.json({ error: 'PDF de la facture non disponible' }, { status: 404 });
    }

    const pdfBuffer = await downloadInvoicePdf(invoice.pdf_path);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="facture-certifiee-${invoice.invoice_number}.pdf"`,
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
      },
    });
  } catch (err) {
    return serverError(err, 'invoice-download');
  }
}
