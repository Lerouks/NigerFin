import crypto from 'node:crypto';
import { NextRequest, NextResponse, after } from 'next/server';
import { createServiceClient } from '@/lib/supabase';
import { logAuditEvent } from '@/lib/audit';
import { getBillingOption, getIPayChargeAmount, MAX_DYNAMIC_PRICE, type BillingCycle } from '@/config/pricing';
import { activerPaiementConfirme, envoyerConfirmationDePaiement, type ResultatActivation } from '@/lib/paiement/activation';
import { SITE_URL } from '@/lib/config';
import { checkRateLimit, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { verifyIPayPayment, isIPaySucceeded, isIPayFailed } from '@/lib/ipaymoney';
import * as Sentry from '@sentry/nextjs';
import { SERVICE_INDISPONIBLE } from '@/lib/api/messages';

type ServiceClient = NonNullable<ReturnType<typeof createServiceClient>>;

interface PaymentRow {
  id: string;
  user_id: string | null;
  billing_cycle: string | null;
  amount: number;
  status: string;
  reference_ipay: string | null;
  confirmation_envoyee_at: string | null;
}

const WEBHOOK_SECRET = process.env.IPAYMONEY_WEBHOOK_SECRET;

/**
 * Vérifie qu'un callback iPayMoney provient bien d'une source autorisée.
 *
 * iPay signe ses webhooks avec un header contenant le « secret hash » du marchand
 * (configuré dans le dashboard iPay > Développeurs > Webhook). Sources acceptées :
 *  1. `x-iPayMoney-secret: <secret>` (format officiel iPay)
 *  2. `secret-hash: <secret>` (alias documenté par iPay)
 *  3. `X-Webhook-Secret` / `Authorization: Bearer` (compat. legacy interne)
 *
 * Ce header n'est qu'une PREMIÈRE barrière. La garantie de sécurité réelle est
 * la vérification serveur-à-serveur (verifyIPayPayment) faite plus bas : on ne
 * fait confiance à aucun statut reçu par webhook, on reconfirme toujours le
 * paiement directement auprès d'iPay avec la clé secrète.
 *
 * Sec H-6 : on n'accepte jamais le secret dans le body JSON (risque de fuite
 * via un log applicatif un peu trop verbeux).
 *
 * En l'absence de IPAYMONEY_WEBHOOK_SECRET :
 *  - production : refuser tous les callbacks et alerter Sentry (faille critique)
 *  - dev/test   : accepter pour permettre les tests locaux
 */
function verifyWebhookAuth(request: NextRequest): boolean {
  if (!WEBHOOK_SECRET) {
    if (process.env.NODE_ENV === 'production') {
      Sentry.captureMessage('IPAYMONEY_WEBHOOK_SECRET non configuré en production', { level: 'error' });
      return false;
    }
    return true;
  }

  const provided =
    request.headers.get('x-ipaymoney-secret') ||
    request.headers.get('secret-hash') ||
    request.headers.get('x-webhook-secret') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
    null;

  if (!provided) return false;

  try {
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(WEBHOOK_SECRET, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Classe une demande en échec, seulement si elle attend encore (en attente ou
 * abandonnée) : une demande validée ne repasse jamais en « rejected ».
 */
async function classerEnEchec(serviceClient: ServiceClient, demandeId: string, motif: string): Promise<void> {
  const { error } = await serviceClient
    .from('payment_requests')
    .update({ status: 'rejected', rejection_reason: motif, updated_at: new Date().toISOString() })
    .eq('id', demandeId)
    .in('status', ['pending', 'abandoned']);
  if (error) Sentry.captureException(error, { tags: { context: 'ipaymoney-reject' } });
}

/**
 * Ouvre l'accès d'un paiement confirmé par iPay, puis programme le mail
 * « paiement reçu » après la réponse. Une base en panne renvoie 500 : iPay
 * réessaie, et la tâche de nuit reprend la demande grâce à sa référence iPay.
 */
async function ouvrirLAcces(
  serviceClient: ServiceClient,
  paymentRequest: PaymentRow,
  iPayReference: string,
): Promise<NextResponse> {
  let resultat: ResultatActivation;
  try {
    resultat = await activerPaiementConfirme(serviceClient, paymentRequest.id, { referenceIpay: iPayReference });
  } catch (err) {
    Sentry.captureException(err, {
      level: 'error',
      tags: { context: 'ipaymoney-activation' },
      extra: { paymentRequestId: paymentRequest.id, iPayReference },
    });
    return NextResponse.json({ error: 'Activation impossible, réessayez' }, { status: 500 });
  }

  if (resultat.etat === 'introuvable') {
    return NextResponse.json({ error: 'Transaction introuvable' }, { status: 404 });
  }

  if (resultat.etat === 'sans_compte') {
    // Le compte a été supprimé entre l'ouverture du paiement et sa
    // confirmation : rien à ouvrir, l'argent est à rendre (règle des 7 jours).
    Sentry.captureMessage('iPayMoney: paiement confirmé pour un compte supprimé, à rembourser', {
      level: 'error',
      extra: { paymentRequestId: paymentRequest.id, iPayReference },
    });
    await classerEnEchec(serviceClient, paymentRequest.id, 'Payé après la suppression du compte : à rembourser');
    await logAuditEvent('system', 'ipaymoney_paiement_sans_compte', 'payment', paymentRequest.id, {
      ipaymoney_ref: iPayReference,
      amount: paymentRequest.amount,
    });
    return NextResponse.json({ success: true, refund: true });
  }

  if (resultat.etat === 'active') {
    await logAuditEvent('system', 'ipaymoney_payment_verified', 'payment', paymentRequest.id, {
      user_id: resultat.user_id,
      tier: 'premium',
      billing_cycle: resultat.billing_cycle,
      amount: resultat.montant,
      ipaymoney_ref: iPayReference,
      expiresAt: resultat.fin,
      prolonge: resultat.prolonge,
      statut_precedent: resultat.statut_precedent,
    });
  }

  // 'active' ou 'deja_active' : le mail part après la réponse, une seule fois.
  after(() => envoyerConfirmationDePaiement(serviceClient, paymentRequest.id));
  return NextResponse.json({ success: true });
}

/**
 * POST, Callback from iPayMoney SDK / server.
 * Receives payment status, verifies transaction server-side, activates subscription.
 */
export async function POST(request: NextRequest) {
  try {
    // 1) Rate-limit par IP (anti brute-force sur le transaction_number).
    const ip = getClientIP(request);
    const rl = await checkRateLimit(`ipaymoney-callback:${ip}`, RATE_LIMITS.paymentCallback.limit, RATE_LIMITS.paymentCallback.windowMs);
    if (rl.limited) {
      Sentry.captureMessage('iPayMoney callback rate-limited', { level: 'warning', extra: { ip } });
      return NextResponse.json({ error: 'Trop de requêtes' }, { status: 429 });
    }

    const serviceClient = createServiceClient();
    if (!serviceClient) {
      return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
    }

    // 2) Authenticité AVANT toute autre opération (defense-in-depth) : un appelant
    //    non authentifié n'obtient aucune information, pas même sur son propre body.
    if (!verifyWebhookAuth(request)) {
      Sentry.captureMessage('iPayMoney callback unauthorized', {
        level: 'warning',
        extra: { ip, hasSecret: !!WEBHOOK_SECRET },
      });
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
    }

    // 3) Lire le corps. iPay envoie du JSON au format :
    //    { "data": { "external_reference", "reference", "status", "msisdn" } }
    //    On garde un fallback form-encoded par robustesse.
    const rawBody = await request.text();
    let payload: Record<string, unknown>;
    const contentType = request.headers.get('content-type') || '';
    try {
      if (contentType.includes('application/json') || rawBody.trimStart().startsWith('{')) {
        payload = JSON.parse(rawBody);
      } else {
        payload = Object.fromEntries(new URLSearchParams(rawBody).entries());
      }
    } catch {
      return NextResponse.json({ error: 'Corps de requête invalide' }, { status: 400 });
    }

    // 4) Extraire les champs (format iPay imbriqué dans `data`, fallback plat).
    const data: Record<string, unknown> =
      payload.data && typeof payload.data === 'object'
        ? (payload.data as Record<string, unknown>)
        : payload;
    // `external_reference` = NOTRE référence (transaction_number, ex. NFI-XXXX).
    const externalRef =
      (data.external_reference as string) ||
      (data.transaction_id as string) ||
      (data.transactionId as string) ||
      '';
    // `reference` = référence propre à iPay, requise pour la vérification serveur.
    const iPayReference = (data.reference as string) || '';
    const notifiedStatus = data.status as string | undefined;

    if (!externalRef) {
      Sentry.captureMessage('iPayMoney callback missing external_reference', {
        level: 'warning',
        extra: { payloadKeys: Object.keys(data) },
      });
      return NextResponse.json({ error: 'external_reference manquant' }, { status: 400 });
    }

    // 5) Retrouver la transaction locale. On distingue « pas de ligne » (404, normal)
    //    d'une vraie panne DB (500) : un 404 n'est en général pas rejoué par iPay,
    //    alors qu'un 5xx l'est — on veut donc un 500 en cas d'erreur transitoire.
    const { data: paymentRequest, error: lookupErr } = await serviceClient
      .from('payment_requests')
      .select('*')
      .eq('transaction_number', externalRef)
      .eq('payment_method', 'ipaymoney')
      .maybeSingle();

    if (lookupErr) {
      Sentry.captureException(lookupErr, {
        tags: { context: 'ipaymoney-callback-lookup' },
        extra: { externalRef },
      });
      return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
    if (!paymentRequest) {
      return NextResponse.json({ error: 'Transaction introuvable' }, { status: 404 });
    }

    // 6) La référence d'iPay est gardée dès qu'elle arrive : sans elle, ni
    //    l'admin ni la tâche de nuit ne pourraient interroger iPay plus tard.
    if (iPayReference && !paymentRequest.reference_ipay) {
      const { error: refErr } = await serviceClient
        .from('payment_requests')
        .update({ reference_ipay: iPayReference })
        .eq('id', paymentRequest.id)
        .is('reference_ipay', null);
      if (refErr) Sentry.captureException(refErr, { tags: { context: 'ipaymoney-reference' } });
    }

    // 7) Idempotence : déjà validé => on acquitte sans rien refaire. Seul le
    //    mail « paiement reçu », s'il n'est jamais parti, est reprogrammé.
    if (paymentRequest.status === 'verified') {
      if (!paymentRequest.confirmation_envoyee_at) {
        after(() => envoyerConfirmationDePaiement(serviceClient, paymentRequest.id));
      }
      return NextResponse.json({ success: true, message: 'Déjà traité' });
    }

    // 8) Sans référence iPay, aucune vérification serveur possible => en attente.
    if (!iPayReference) {
      Sentry.captureMessage('iPayMoney callback sans reference iPay, vérification impossible', {
        level: 'warning',
        extra: { externalRef, notifiedStatus },
      });
      return NextResponse.json({ success: true, pending: true });
    }

    // 9) VÉRIFICATION SERVEUR-À-SERVEUR (verrou de sécurité central) : on ne fait
    //    JAMAIS confiance au statut du webhook, on reconfirme auprès d'iPay avec la
    //    clé secrète l'état réel du paiement.
    const verified = await verifyIPayPayment(iPayReference);

    if (verified && isIPaySucceeded(verified.status)) {
      // Fail-closed sur le lien de référence :
      //  - présente mais différente => incohérence/attaque => 400
      //  - absente => impossible de lier avec certitude => on laisse en attente
      if (verified.external_reference && verified.external_reference !== externalRef) {
        Sentry.captureMessage('iPayMoney verify external_reference mismatch', {
          level: 'error',
          extra: { externalRef, got: verified.external_reference, iPayReference },
        });
        return NextResponse.json({ error: 'reference mismatch' }, { status: 400 });
      }
      if (!verified.external_reference) {
        Sentry.captureMessage('iPayMoney verify sans external_reference, non activé', {
          level: 'warning',
          extra: { externalRef, iPayReference },
        });
        return NextResponse.json({ success: true, pending: true });
      }

      // Anti-fraude DB : le montant gelé au checkout (getServerPrice, la grille
      // de src/config/pricing.ts depuis le 07/12/2026) doit être un entier entre
      // le prix de la formule (contre « payer moins ») et le plafond (contre un
      // montant aberrant). On ne recompare PAS à un prix recalculé maintenant :
      // un prix changé entre le checkout et le retour d'iPay ne doit pas faire
      // rejeter un paiement déjà engagé par le lecteur.
      const billingCycle = (paymentRequest.billing_cycle || 'monthly') as BillingCycle;
      const billingOption = getBillingOption(billingCycle);
      const priceFloor = billingOption.price;
      if (
        !Number.isInteger(paymentRequest.amount) ||
        paymentRequest.amount < priceFloor ||
        paymentRequest.amount > MAX_DYNAMIC_PRICE
      ) {
        Sentry.captureMessage('iPayMoney callback amount hors plage legitime', {
          level: 'error',
          extra: {
            floor: priceFloor,
            max: MAX_DYNAMIC_PRICE,
            got: paymentRequest.amount,
            billingCycle,
            externalRef,
            userId: paymentRequest.user_id,
          },
        });
        return NextResponse.json({ error: 'amount invalid' }, { status: 400 });
      }

      // Anti SOUS-PAIEMENT (verrou central) : le montant que le client fixe cote
      // navigateur au moment de creer le jeton iPay n'est PAS de confiance. Un
      // fraudeur peut forger un jeton a 100 FCFA pour un abonnement a 50 000.
      // iPay renvoie `amount` = montant de BASE reellement encaisse (ce qu'on lui
      // envoie normalement, ex. 48 543 pour 50 000). On exige que le paye soit au
      // moins le montant attendu ; sinon on REFUSE d'activer (fraude probable).
      const expectedIpayAmount = getIPayChargeAmount(paymentRequest.amount);
      const paidAmount = verified.amount;
      if (typeof paidAmount !== 'number' || !Number.isFinite(paidAmount)) {
        // Montant introuvable dans la verif => on NE peut PAS confirmer => on
        // laisse en attente et on demande a iPay de reessayer (jamais d'activation
        // sans montant confirme). Alerte pour investigation.
        Sentry.captureMessage('iPayMoney: montant paye absent de la verification, activation differee', {
          level: 'warning',
          extra: { externalRef, iPayReference, expectedIpayAmount },
        });
        return NextResponse.json({ success: false, pending: true, retry: true }, { status: 503 });
      }
      if (paidAmount < expectedIpayAmount) {
        Sentry.captureMessage('iPayMoney: SOUS-PAIEMENT detecte, activation refusee', {
          level: 'error',
          extra: {
            externalRef,
            iPayReference,
            expectedIpayAmount,
            paidAmount,
            displayPrice: paymentRequest.amount,
            billingCycle,
            userId: paymentRequest.user_id,
          },
        });
        await classerEnEchec(serviceClient, paymentRequest.id, `Sous-paiement iPay : paye ${paidAmount}, attendu >= ${expectedIpayAmount}`);
        await logAuditEvent('system', 'ipaymoney_underpayment', 'payment', paymentRequest.id, {
          user_id: paymentRequest.user_id,
          paid: paidAmount,
          expected: expectedIpayAmount,
          ipay_reference: iPayReference,
        });
        return NextResponse.json({ error: 'underpayment' }, { status: 400 });
      }

      return ouvrirLAcces(serviceClient, paymentRequest as PaymentRow, iPayReference);
    }

    // 10) Échec confirmé par iPay (ou notifié comme tel) => rejeter proprement,
    //     seulement si la demande attendait encore.
    if ((verified && isIPayFailed(verified.status)) || isIPayFailed(notifiedStatus)) {
      const reason = verified?.status || notifiedStatus || 'failed';
      await classerEnEchec(serviceClient, paymentRequest.id, `iPayMoney: ${reason}`);

      await logAuditEvent('system', 'ipaymoney_payment_failed', 'payment', paymentRequest.id, {
        user_id: paymentRequest.user_id,
        status: reason,
        external_reference: externalRef,
        ipay_reference: iPayReference,
      });

      return NextResponse.json({ success: true, status: reason });
    }

    // 11) Statut non confirmé (vérif serveur momentanément injoignable, ou paiement
    //     encore 'pending' côté iPay). Sécurité : aucune activation sans confirmation.
    //     iPay réessaie le webhook (jusqu'à 5 fois, ~500ms d'intervalle) sur toute
    //     réponse NON-2xx : on renvoie donc un 503 pour PROVOQUER ces réessais. Si
    //     notre vérification serveur-à-serveur était juste indisponible à l'instant du
    //     webhook, un prochain essai la confirmera et activera le Premium, au lieu de
    //     laisser un client qui a payé bloqué en 'pending'. La transaction reste
    //     'pending' d'ici là. On NE log PAS le payload brut (téléphone/nom = PII).
    Sentry.captureMessage('iPayMoney callback non confirmé, réessai iPay demandé (503)', {
      level: 'info',
      extra: {
        externalRef,
        iPayReference,
        notifiedStatus,
        verifiedStatus: verified?.status ?? null,
        verifyReachable: verified !== null,
      },
    });
    return NextResponse.json({ success: false, pending: true, retry: true }, { status: 503 });
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'ipaymoney-callback' } });
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

/**
 * GET : le retour du lecteur après la fenêtre iPay. Ne fait que lire la
 * demande : c'est le rappel du serveur (POST) qui ouvre l'accès.
 * - validée : « Mon compte », avec l'avis « Paiement reçu » ;
 * - refusée ou en échec : la page de paiement, avec « Le paiement n'a pas abouti » ;
 * - encore en attente : « Mon compte », qui le dit et relit le profil.
 * Avant le 23/12/2026, une annulation ou une erreur menait à /pricing, une
 * ancienne adresse renvoyée vers les tarifs, sans aucun message.
 */
export async function GET(request: NextRequest) {
  const ref = request.nextUrl.searchParams.get('ref');
  const siteUrl = SITE_URL;
  const versLePaiement = (issue: 'annule' | 'erreur' | 'echec', cycle?: string | null) =>
    NextResponse.redirect(`${siteUrl}/paiement?paiement=${issue}${cycle ? `&cycle=${encodeURIComponent(cycle)}` : ''}`);

  if (!ref) {
    return versLePaiement('annule');
  }

  try {
    const serviceClient = createServiceClient();
    if (!serviceClient) {
      return versLePaiement('erreur');
    }

    // Find matching payment request
    const { data: paymentRequest } = await serviceClient
      .from('payment_requests')
      .select('*')
      .eq('transaction_number', ref)
      .eq('payment_method', 'ipaymoney')
      .single();

    if (!paymentRequest) {
      return versLePaiement('erreur');
    }

    if (paymentRequest.status === 'verified') {
      // Already activated (by callback)
      return NextResponse.redirect(`${siteUrl}/compte?checkout=success`);
    }

    if (paymentRequest.status !== 'pending') {
      return versLePaiement('echec', paymentRequest.billing_cycle);
    }

    // Pas encore confirmé : le rappel du serveur d'iPay peut arriver juste après.
    // La référence suit : « Mon compte » demande l'état de cette demande-là.
    return NextResponse.redirect(`${siteUrl}/compte?checkout=pending&ref=${encodeURIComponent(ref)}`);
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'ipaymoney-callback-redirect' } });
    return versLePaiement('erreur');
  }
}
