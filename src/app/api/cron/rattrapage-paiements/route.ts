import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { verifyBearerSecret } from '@/lib/secret-compare';
import { createServiceClient } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/audit';
import { activerPaiementConfirme, envoyerConfirmationDePaiement } from '@/lib/paiement/activation';
import { interrogerIpay } from '@/lib/paiement/verification';
import { envoyerMailFactureCertifiee } from '@/lib/factures/certifiee';

/**
 * Tâche de nuit des paiements (4 h 30 à Niamey) : elle rattrape ce que le
 * retour d'iPay ou un mail a manqué, sans que personne ait à y penser.
 *
 * 1. Un paiement en attente (ou abandonné) dont on connaît la référence iPay
 *    est redemandé à iPay : payé, l'accès s'ouvre ; échoué, il est classé.
 * 2. Une demande restée en attente plus de 24 heures est classée
 *    « abandonnée » (fenêtre de paiement fermée sans suite), sans aucun mail.
 * 3. Un mail « paiement reçu » qui n'est pas parti est renvoyé.
 * 4. Un mail de facture certifiée qui n'est pas parti est renvoyé, PDF joint.
 *
 * Appel : GET /api/cron/rattrapage-paiements, en-tête Authorization: Bearer <CRON_SECRET>.
 */

const JOUR = 24 * 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  if (!verifyBearerSecret(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const service = createServiceClient();
  if (!service) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const maintenant = Date.now();
  const bilan = { verifies: 0, ouverts: 0, echecs: 0, abandonnes: 0, confirmationsRenvoyees: 0, facturesRenvoyees: 0, erreurs: 0 };

  // 1. Redemander à iPay les paiements dont on connaît la référence.
  const { data: aReverifier, error: e1 } = await service
    .from('payment_requests')
    .select('id, transaction_number, amount, reference_ipay')
    .in('status', ['pending', 'abandoned'])
    .eq('payment_method', 'ipaymoney')
    .not('reference_ipay', 'is', null)
    .gte('created_at', new Date(maintenant - 7 * JOUR).toISOString())
    .limit(100);
  if (e1) {
    bilan.erreurs++;
    Sentry.captureException(e1, { tags: { context: 'rattrapage-lecture' } });
  }
  for (const demande of aReverifier ?? []) {
    bilan.verifies++;
    try {
      const verdict = await interrogerIpay(demande.reference_ipay as string, demande);
      if (verdict.etat === 'paye') {
        const resultat = await activerPaiementConfirme(service, demande.id, { referenceIpay: demande.reference_ipay });
        if (resultat.etat === 'active') {
          bilan.ouverts++;
          await logAuditEvent('system', 'ipaymoney_payment_verified', 'payment', demande.id, {
            user_id: resultat.user_id,
            billing_cycle: resultat.billing_cycle,
            amount: resultat.montant,
            ipaymoney_ref: demande.reference_ipay,
            expiresAt: resultat.fin,
            prolonge: resultat.prolonge,
            statut_precedent: resultat.statut_precedent,
            par: 'tache-de-nuit',
          });
          await envoyerConfirmationDePaiement(service, demande.id);
        }
      } else if (verdict.etat === 'echec') {
        const { error } = await service
          .from('payment_requests')
          .update({ status: 'rejected', rejection_reason: `iPayMoney: ${verdict.statut}`, updated_at: new Date().toISOString() })
          .eq('id', demande.id)
          .in('status', ['pending', 'abandoned']);
        if (error) throw error;
        bilan.echecs++;
      }
    } catch (err) {
      bilan.erreurs++;
      Sentry.captureException(err, { tags: { context: 'rattrapage-ipay' }, extra: { demandeId: demande.id } });
    }
  }

  // 2. Classer les demandes en attente depuis plus de 24 heures.
  const { data: abandonnees, error: e2 } = await service
    .from('payment_requests')
    .update({ status: 'abandoned', updated_at: new Date().toISOString() })
    .eq('status', 'pending')
    .lt('created_at', new Date(maintenant - JOUR).toISOString())
    .select('id');
  if (e2) {
    bilan.erreurs++;
    Sentry.captureException(e2, { tags: { context: 'rattrapage-abandon' } });
  }
  bilan.abandonnes = abandonnees?.length ?? 0;

  // 3. Les mails « paiement reçu » qui ne sont pas partis (14 derniers jours).
  const { data: sansConfirmation, error: e3 } = await service
    .from('payment_requests')
    .select('id')
    .eq('status', 'verified')
    .is('confirmation_envoyee_at', null)
    .gte('verified_at', new Date(maintenant - 14 * JOUR).toISOString())
    .limit(100);
  if (e3) {
    bilan.erreurs++;
    Sentry.captureException(e3, { tags: { context: 'rattrapage-confirmations' } });
  }
  for (const demande of sansConfirmation ?? []) {
    if (await envoyerConfirmationDePaiement(service, demande.id)) bilan.confirmationsRenvoyees++;
  }

  // 4. Les mails de facture certifiée qui ne sont pas partis (30 derniers jours).
  const { data: sansMail, error: e4 } = await service
    .from('invoices')
    .select('id')
    .is('email_sent_at', null)
    .not('pdf_path', 'is', null)
    .not('payment_request_id', 'is', null)
    .gte('created_at', new Date(maintenant - 30 * JOUR).toISOString())
    .limit(100);
  if (e4) {
    bilan.erreurs++;
    Sentry.captureException(e4, { tags: { context: 'rattrapage-factures' } });
  }
  for (const facture of sansMail ?? []) {
    if (await envoyerMailFactureCertifiee(service, facture.id)) bilan.facturesRenvoyees++;
  }

  return NextResponse.json(bilan);
}
