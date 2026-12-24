import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase';
import { safeParseJSON } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { isValidBillingCycle, getIPayChargeAmount } from '@/config/pricing';
import { getServerPrice } from '@/lib/pricing-server';
import { SITE_URL } from '@/lib/config';
import * as Sentry from '@sentry/nextjs';
import crypto from 'crypto';

/**
 * POST, Create a payment_request record and return transaction details
 * for the iPayMoney JavaScript SDK (client-side checkout.js).
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Le paiement en ligne est momentanément indisponible. Réessayez dans un instant.' }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Votre session a expiré. Reconnectez-vous pour payer.' }, { status: 401 });
    }

    // Rate limit: 5 checkout attempts per hour
    const rl = await checkRateLimit(`ipaymoney-checkout:${user.id}`, 5, 60 * 60 * 1000);
    if (rl.limited) {
      return NextResponse.json({ error: 'Trop de tentatives. Réessayez plus tard.' }, { status: 429 });
    }

    const body = await safeParseJSON(request);
    if (!body) {
      return NextResponse.json({ error: 'La demande de paiement est illisible. Rechargez la page, puis réessayez.' }, { status: 400 });
    }

    const { tier, billingCycle, accepteAccesImmediat } = body as {
      tier?: string;
      billingCycle?: string;
      accepteAccesImmediat?: boolean;
    };

    if (tier !== 'premium') {
      return NextResponse.json({ error: 'Cette formule n’existe pas. Choisissez une durée depuis la page des tarifs.' }, { status: 400 });
    }

    if (!billingCycle || !isValidBillingCycle(billingCycle)) {
      return NextResponse.json({ error: 'Cette durée n’existe pas. Choisissez 1\u00a0mois, 3\u00a0mois ou 1\u00a0an.' }, { status: 400 });
    }

    // Conditions de vente : l'accès s'ouvre dès le paiement, et le lecteur
    // renonce alors à la rétractation. Il le demande en cochant la case avant
    // de payer ; sans elle, aucun paiement ne s'ouvre. Le moment est gardé
    // comme preuve de son accord.
    if (accepteAccesImmediat !== true) {
      return NextResponse.json(
        { error: 'Cochez la case qui demande l’accès immédiat pour continuer.' },
        { status: 400 },
      );
    }

    // Prix resolu COTE SERVEUR, celui de src/config/pricing.ts : c'est ce prix
    // qui est affiche, gele dans payment_requests, certifie sur la facture et
    // re-valide au callback, une seule et meme valeur de bout en bout.
    const amount = await getServerPrice(billingCycle);
    // Montant envoye a iPay, reduit pour que le client paie EXACTEMENT le prix
    // affiche une fois les ~3% iPayMoney (arrondis a l'entier superieur) ajoutes.
    // NFI absorbe les frais. Voir getIPayChargeAmount / ipayCustomerTotal.
    const ipayAmount = getIPayChargeAmount(amount);

    // Generate a unique transaction reference
    const transactionId = `NFI-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    const siteUrl = SITE_URL;

    // La ligne payment_requests DOIT exister avant d'ouvrir le paiement : le
    // callback iPay la retrouve par transaction_number. Si elle manque, un
    // paiement réel arriverait sur une transaction « introuvable » (argent
    // encaissé, aucune activation). On échoue donc explicitement plutôt que de
    // renvoyer un transactionId sans ligne DB correspondante.
    const { createServiceClient } = await import('@/lib/supabase');
    const serviceClient = createServiceClient();
    if (!serviceClient) {
      return NextResponse.json({ error: 'Le paiement en ligne est momentanément indisponible. Réessayez dans un instant.' }, { status: 503 });
    }
    const { error: insertErr } = await serviceClient.from('payment_requests').insert({
      user_id: user.id,
      tier: 'premium',
      billing_cycle: billingCycle,
      amount,
      payment_method: 'ipaymoney',
      transaction_number: transactionId,
      status: 'pending',
      acces_immediat_accepte_at: new Date().toISOString(),
    });
    if (insertErr) {
      Sentry.captureException(insertErr, { tags: { context: 'ipaymoney-checkout-insert' } });
      return NextResponse.json({ error: 'Le paiement n’a pas pu démarrer. Réessayez dans un instant.' }, { status: 500 });
    }

    // Return the details needed by the iPayMoney JS SDK
    return NextResponse.json({
      transactionId,
      // On envoie le montant reduit : + les 3% iPay, le client paie le prix rond.
      amount: String(ipayAmount),
      redirectUrl: `${siteUrl}/api/ipaymoney/callback?ref=${transactionId}`,
      callbackUrl: `${siteUrl}/api/ipaymoney/callback`,
    });
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'ipaymoney-checkout' } });
    return NextResponse.json({ error: 'Le paiement n’a pas pu démarrer. Réessayez dans un instant.' }, { status: 500 });
  }
}
