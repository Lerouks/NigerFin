import { NextRequest, NextResponse, after } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { logAuditEvent } from '@/lib/audit';
import { sendTransactionalEmail } from '@/lib/email';
import { paymentRejectionEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { interrogerIpay } from '@/lib/paiement/verification';
import { activerPaiementConfirme, envoyerConfirmationDePaiement, nomDuLecteur } from '@/lib/paiement/activation';
import { isValidUUID, safeParseJSON, isOneOf } from '@/lib/validation';
import { serverError } from '@/lib/api-error';
import { formatPrice } from '@/config/pricing';
import * as Sentry from '@sentry/nextjs';
import { DEMANDE_ILLISIBLE } from '@/lib/api/messages';

/**
 * POST /api/payment/verify : les deux gestes de l'admin sur un paiement.
 *
 * - « interroger » : demande à iPay l'état réel du paiement, avec la référence
 *   iPay gardée au retour, ou celle que l'admin colle depuis son tableau de
 *   bord iPay. L'accès ne s'ouvre que si iPay confirme le paiement, pour CETTE
 *   demande (la référence NFI rendue par iPay doit être la sienne) et pour le
 *   bon montant. Rien ne se valide « à la main » sans iPay.
 * - « reject » : classe en échec une demande qui attend encore (en attente ou
 *   abandonnée). Une demande validée ne se rejette jamais.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;

    const { user, serviceClient } = auth;

    const body = await safeParseJSON(request);
    if (!body) {
      return NextResponse.json({ error: DEMANDE_ILLISIBLE }, { status: 400 });
    }

    const { paymentRequestId, action, rejectionReason, referenceIpay } = body as {
      paymentRequestId?: string;
      action?: string;
      rejectionReason?: string;
      referenceIpay?: string;
    };

    if (!paymentRequestId || !isValidUUID(paymentRequestId)) {
      return NextResponse.json({ error: 'paymentRequestId invalide (UUID requis)' }, { status: 400 });
    }

    if (!isOneOf(action, ['interroger', 'reject'] as const)) {
      return NextResponse.json({ error: 'Action invalide (interroger ou reject)' }, { status: 400 });
    }

    const { data: paymentRequest, error: fetchError } = await serviceClient
      .from('payment_requests')
      .select('id, user_id, tier, billing_cycle, amount, payment_method, transaction_number, status, reference_ipay')
      .eq('id', paymentRequestId)
      .single();

    if (fetchError || !paymentRequest) {
      return NextResponse.json({ error: 'Demande introuvable' }, { status: 404 });
    }

    if (action === 'reject') {
      const { data: rejetee, error: updateError } = await serviceClient
        .from('payment_requests')
        .update({
          status: 'rejected',
          rejection_reason: rejectionReason?.trim() || null,
          verified_by: user.id,
          verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', paymentRequestId)
        .in('status', ['pending', 'abandoned'])
        .select('id')
        .maybeSingle();

      if (updateError) {
        Sentry.captureException(updateError, { tags: { context: 'payment-reject-update' } });
        return NextResponse.json({ error: 'Erreur lors du rejet du paiement' }, { status: 500 });
      }
      if (!rejetee) {
        return NextResponse.json({ error: 'Seule une demande en attente ou abandonnée peut être rejetée' }, { status: 409 });
      }

      await logAuditEvent(user.id, 'reject_payment', 'payment', paymentRequestId, {
        target_user_id: paymentRequest.user_id,
        tier: paymentRequest.tier,
        billing_cycle: paymentRequest.billing_cycle,
        amount: paymentRequest.amount,
        payment_method: paymentRequest.payment_method,
        reason: rejectionReason,
      });

      if (paymentRequest.user_id) {
        const { data: profil } = await serviceClient
          .from('user_profiles')
          .select('email, full_name, first_name, last_name')
          .eq('id', paymentRequest.user_id)
          .single();
        if (profil?.email) {
          const rejet = await applyOverridesTo('payment_rejection', paymentRejectionEmail(nomDuLecteur(profil), rejectionReason));
          await sendTransactionalEmail({ to: profil.email, ...rejet, emailType: 'payment_rejection', userId: paymentRequest.user_id }).catch((err) => {
            Sentry.captureException(err, { tags: { context: 'payment-rejection-email' }, extra: { userId: paymentRequest.user_id } });
          });
        }
      }

      return NextResponse.json({ success: true, status: 'rejected' });
    }

    // action === 'interroger'
    if (paymentRequest.payment_method !== 'ipaymoney') {
      return NextResponse.json({ error: 'Seul un paiement iPay peut être vérifié auprès d’iPay' }, { status: 400 });
    }

    const reference = (referenceIpay?.trim() || paymentRequest.reference_ipay || '').slice(0, 120);
    if (!reference) {
      return NextResponse.json(
        { error: 'Référence iPay inconnue : collez celle du paiement, visible dans votre tableau de bord iPay.', referenceRequise: true },
        { status: 400 },
      );
    }

    const verdict = await interrogerIpay(reference, paymentRequest);
    switch (verdict.etat) {
      case 'injoignable':
        return NextResponse.json({ error: 'iPay ne répond pas ou ne connaît pas cette référence. Réessayez dans un instant.' }, { status: 502 });
      case 'echec':
      case 'en_attente':
        return NextResponse.json({ success: false, statutIpay: verdict.statut ?? 'inconnu' });
      case 'autre_paiement':
        return NextResponse.json({ error: 'Cette référence iPay correspond à un autre paiement que celui-ci.' }, { status: 409 });
      case 'montant_insuffisant':
        return NextResponse.json(
          {
            error: verdict.recu === null || verdict.recu === undefined
              ? `Montant reçu par iPay inconnu\u00a0: ${formatPrice(verdict.attendu)} attendus au moins.`
              : `Montant reçu par iPay insuffisant\u00a0: ${formatPrice(verdict.recu)} au lieu de ${formatPrice(verdict.attendu)} au moins.`,
          },
          { status: 409 },
        );
    }

    const resultat = await activerPaiementConfirme(serviceClient, paymentRequestId, {
      referenceIpay: reference,
      validePar: user.id,
    });

    if (resultat.etat === 'introuvable') {
      return NextResponse.json({ error: 'Demande introuvable' }, { status: 404 });
    }
    if (resultat.etat === 'sans_compte') {
      return NextResponse.json({ error: 'Le compte de ce paiement a été supprimé : il faut rembourser le lecteur.' }, { status: 409 });
    }
    if (resultat.etat === 'active') {
      await logAuditEvent(user.id, 'verify_payment', 'payment', paymentRequestId, {
        target_user_id: resultat.user_id,
        tier: 'premium',
        billing_cycle: resultat.billing_cycle,
        amount: resultat.montant,
        payment_method: 'ipaymoney',
        ipaymoney_ref: reference,
        expiresAt: resultat.fin,
        prolonge: resultat.prolonge,
        statut_precedent: resultat.statut_precedent,
      });
    }

    after(() => envoyerConfirmationDePaiement(serviceClient, paymentRequestId));

    return NextResponse.json({
      success: true,
      status: 'verified',
      expiresAt: resultat.fin,
    });
  } catch (err) {
    return serverError(err, 'payment-verify');
  }
}
