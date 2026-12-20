import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { createServiceClient } from '@/lib/supabase';
import { lireEtiquette, type EtiquettesResend } from '@/lib/emails/etiquettes-resend';
import { desabonnerDepuisResend, enregistrerAvis, type TypeAvis } from '@/lib/newsletter/avis-resend';

interface ResendEvent {
  type: string; // 'email.delivered' | 'email.opened' | 'email.clicked' | 'email.bounced' | 'email.complained' | 'contact.updated'
  created_at: string;
  data: {
    email_id?: string;
    to?: string[];
    // Objet dans les avis de Resend ({ nfi_email_type: 'facture' }), tableau dans l'API d'envoi.
    tags?: EtiquettesResend;
    /** Envoi groupé (Broadcast) dont vient le mail : un numéro du Relevé NFI. */
    broadcast_id?: string;
    click?: { link?: string };
    bounce?: { type?: string };
    /** Pour contact.updated : le contact, son adresse et son choix. */
    id?: string;
    email?: string;
    unsubscribed?: boolean;
    [k: string]: unknown;
  };
}

const TYPE_MAP: Record<string, TypeAvis | undefined> = {
  'email.delivered': 'delivered',
  'email.opened': 'opened',
  'email.clicked': 'clicked',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  // Ignored : email.sent, email.delivery_delayed, etc.
};

const SIGNING_SECRET = process.env.RESEND_WEBHOOK_SIGNING_SECRET; // format whsec_...
const LEGACY_SECRET = process.env.RESEND_WEBHOOK_SECRET; // ancien secret shared, fallback transition

/**
 * Vérifie la signature Svix envoyée par Resend.
 * Doc : https://docs.svix.com/receiving/verifying-payloads/how-manual
 * Headers attendus : Svix-Id, Svix-Timestamp, Svix-Signature.
 * Tolerance : 5 minutes pour anti-replay.
 */
function verifySvixSignature(req: NextRequest, rawBody: string): boolean {
  if (!SIGNING_SECRET) return false;
  if (!SIGNING_SECRET.startsWith('whsec_')) {
    Sentry.captureMessage('RESEND_WEBHOOK_SIGNING_SECRET format invalide (doit commencer par whsec_)', { level: 'error' });
    return false;
  }

  const svixId = req.headers.get('svix-id');
  const svixTs = req.headers.get('svix-timestamp');
  const svixSig = req.headers.get('svix-signature');
  if (!svixId || !svixTs || !svixSig) return false;

  // Anti-replay : refus si timestamp > 5 min de décalage
  const tsSec = parseInt(svixTs, 10);
  if (!Number.isFinite(tsSec)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsSec) > 300) return false;

  // Décode le secret base64 après le préfixe whsec_
  let secretBytes: Buffer;
  try {
    secretBytes = Buffer.from(SIGNING_SECRET.slice('whsec_'.length), 'base64');
  } catch {
    return false;
  }

  // Signature attendue : HMAC-SHA256 sur "svixId.svixTimestamp.body" -> base64
  const signedContent = `${svixId}.${svixTs}.${rawBody}`;
  const expected = crypto.createHmac('sha256', secretBytes).update(signedContent).digest('base64');
  const expectedBuf = Buffer.from(expected, 'base64');

  // Le header peut contenir plusieurs signatures séparées par espace, format "v1,base64sig"
  const candidates = svixSig.split(' ').map((s) => (s.startsWith('v1,') ? s.slice(3) : s));
  for (const sig of candidates) {
    try {
      const sigBuf = Buffer.from(sig, 'base64');
      if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return true;
      }
    } catch {}
  }
  return false;
}

/**
 * Fallback : shared secret via header (pour transition, en attendant Svix sur Resend).
 * Accepté UNIQUEMENT via header X-Webhook-Secret ou Authorization Bearer.
 * Le pattern ?secret=X en query string est SUPPRIMÉ (apparaissait dans les logs Vercel).
 */
function verifyLegacySharedSecret(req: NextRequest): boolean {
  if (!LEGACY_SECRET) return false;
  const provided =
    req.headers.get('x-webhook-secret') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (!provided) return false;
  try {
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(LEGACY_SECRET, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * POST /api/webhooks/resend
 * Reçoit les avis de Resend : le suivi des numéros du Relevé NFI
 * (newsletter_events), celui des mails du site (transactional_email_events) et
 * les désabonnements faits avec le bouton de la messagerie (contact.updated).
 * Une erreur répond 500 : Resend redonne l'avis plus tard.
 *
 * Authentification (par ordre de préférence) :
 *  1. Signature Svix native (headers Svix-Id + Svix-Timestamp + Svix-Signature)
 *     via RESEND_WEBHOOK_SIGNING_SECRET (format whsec_...). Anti-replay 5 min.
 *  2. Fallback shared secret via header X-Webhook-Secret ou Authorization Bearer
 *     via RESEND_WEBHOOK_SECRET. À retirer après migration complète vers Svix.
 *
 * Le pattern ?secret=X en query string est SUPPRIMÉ (H-3) : il fuit dans les
 * logs Vercel et le CDN, ce qui exposait le secret.
 */
export async function POST(req: NextRequest) {
  if (!SIGNING_SECRET && !LEGACY_SECRET) {
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 });
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }

  // Auth : Svix d'abord, fallback shared secret header sinon
  const authOk = verifySvixSignature(req, rawBody) || verifyLegacySharedSecret(req);
  if (!authOk) {
    Sentry.captureMessage('Resend webhook auth failed', {
      level: 'warning',
      extra: {
        hasSvixHeaders: !!req.headers.get('svix-signature'),
        hasSharedHeader: !!req.headers.get('x-webhook-secret'),
      },
    });
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const event = JSON.parse(rawBody) as ResendEvent;

    // Un contact de la liste du Relevé NFI a changé. Seul un désabonnement nous
    // regarde : la préparation de chaque numéro met aussi les contacts à jour,
    // et Resend nous le redit contact par contact.
    if (event.type === 'contact.updated') {
      const { id, email, unsubscribed } = event.data ?? {};
      if (unsubscribed !== true || !id || !email) return NextResponse.json({ ignored: true });
      await desabonnerDepuisResend({ id, email });
      return NextResponse.json({ ok: true, kind: 'unsubscribe' });
    }

    const eventType = TYPE_MAP[event.type];
    if (!eventType) {
      return NextResponse.json({ ignored: true });
    }

    // Un numéro du Relevé NFI, parti en envoi groupé.
    const envoiId = event.data?.broadcast_id;
    if (typeof envoiId === 'string' && envoiId) {
      const resultat = await enregistrerAvis({
        type: eventType,
        envoiId,
        avisId: req.headers.get('svix-id'),
        adresse: Array.isArray(event.data.to) && typeof event.data.to[0] === 'string' ? event.data.to[0] : null,
        emailId: event.data.email_id ?? null,
        lien: event.data.click?.link,
        rebond: event.data.bounce?.type,
      });
      return NextResponse.json({ ok: true, kind: 'newsletter', resultat });
    }

    // Transactionnel (Phase 3) : tag nfi_email_type.
    // On enregistre l'evenement dans transactional_email_events (suivi par type).
    const tags = event.data?.tags;
    const emailType = lireEtiquette(tags, 'nfi_email_type');
    if (!emailType) {
      return NextResponse.json({ ignored: true, reason: 'Missing nfi tags' });
    }

    const supabase = createServiceClient();
    if (!supabase) return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });

    const { error: txError } = await supabase.from('transactional_email_events').insert({
      email_type: emailType,
      user_id: lireEtiquette(tags, 'nfi_user_id') ?? null,
      event_type: eventType,
      recipient: Array.isArray(event.data?.to) ? event.data.to[0] : null,
      meta: { resend_id: event.data?.email_id },
    });
    if (txError) {
      Sentry.captureException(txError, {
        tags: { context: 'resend-webhook', op: 'insert-transactional-event' },
        extra: { emailType, eventType },
      });
    }
    return NextResponse.json({ ok: true, kind: 'transactional' });
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'webhook-resend' } });
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
