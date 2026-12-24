import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase';
import { sendTransactionalEmail } from '@/lib/email';
import { contactConfirmationEmail, contactNotificationEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { checkRateLimit, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { jetonTurnstileValable, MESSAGE_TURNSTILE } from '@/lib/turnstile';
import * as Sentry from '@sentry/nextjs';
import { libelleDuSujet } from '@/app/contact/sujets';

const ContactBody = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.string().trim().toLowerCase().email().max(254),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(10).max(5000),
  captchaToken: z.string().max(2048).optional(),
});

const MESSAGE_FORMULAIRE = 'Vérifiez les champs du formulaire, puis réessayez.';
const MESSAGES_CHAMPS: Record<string, string> = {
  name: 'Indiquez votre nom (au moins 2 caractères).',
  email: 'Entrez une adresse e‑mail valide.',
  subject: 'Indiquez le sujet de votre message (au moins 2 caractères).',
  message: 'Votre message doit compter au moins 10 caractères.',
};

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIP(request);

    // Persistent rate limit: 10 per hour per IP
    const rl = await checkRateLimit(`contact:${ip}`, RATE_LIMITS.contact.limit, RATE_LIMITS.contact.windowMs);
    if (rl.limited) {
      return NextResponse.json(
        { error: 'Vous avez envoyé trop de messages. Réessayez dans une heure.' },
        { status: 429 }
      );
    }

    let brut: unknown;
    try {
      brut = await request.json();
    } catch {
      return NextResponse.json({ error: 'Le formulaire n’a pas pu être lu. Réessayez.' }, { status: 400 });
    }
    const parsed = ContactBody.safeParse(brut);
    if (!parsed.success) {
      // Le champ à corriger, au lieu de « Paramètres invalides ».
      const champ = parsed.error.issues[0]?.path[0];
      return NextResponse.json({ error: MESSAGES_CHAMPS[String(champ)] ?? MESSAGE_FORMULAIRE }, { status: 400 });
    }
    const { name, email, subject, message, captchaToken } = parsed.data;
    if (!(await jetonTurnstileValable(captchaToken, ip))) {
      return NextResponse.json({ error: MESSAGE_TURNSTILE, code: 'captcha' }, { status: 400 });
    }

    // Le formulaire envoie un code (« general ») : l'équipe lit le libellé, dans
    // le Cockpit comme dans le mail.
    const sujet = libelleDuSujet(subject);

    const serviceClient = createServiceClient();

    // Save to database first (must succeed even if email fails)
    let saved = false;
    if (serviceClient) {
      const { error: dbError } = await serviceClient
        .from('messages_contact')
        .insert({
          full_name: String(name).slice(0, 200),
          email: String(email).slice(0, 200),
          subject: sujet.slice(0, 200),
          message: String(message).slice(0, 5000),
          ip_address: ip,
          status: 'unread',
        });

      if (!dbError) saved = true;
    }

    // La notification à l'équipe. Le gabarit échappe lui-même chaque champ et
    // coupe le message à ses retours à la ligne : lui passer des valeurs déjà
    // échappées affichait « &quot; », « &amp; » et « <br/> » en clair (23/12/2026).
    let notifie = false;
    try {
      const notification = await applyOverridesTo('contact_notification', contactNotificationEmail(name, email, sujet, message));
      notifie = !!(await sendTransactionalEmail({
        to: 'contact@nfireport.com',
        subject: notification.subject,
        html: notification.html,
        emailType: 'contact_notification',
      }));
    } catch (err) {
      Sentry.captureException(err, { tags: { context: 'contact-notification-email' } });
    }

    // Ni enregistré ni transmis : le message est perdu, on le dit au lieu
    // d'afficher « Message envoyé ».
    if (!saved && !notifie) {
      return NextResponse.json(
        { error: 'Votre message n’a pas pu être transmis. Réessayez dans un instant, ou écrivez à contact@nfireport.com.' },
        { status: 503 },
      );
    }

    // L'accusé de réception part à l'adresse tapée dans le formulaire, que rien
    // ne vérifie : il ne reprend rien de ce que la personne a écrit, pas même son
    // nom, et une même adresse n'en reçoit qu'un par jour (11/12/2026).
    try {
      const empreinte = createHash('sha256').update(email).digest('hex').slice(0, 32);
      const copie = await checkRateLimit(`contact-copie:${empreinte}`, 1, 24 * 60 * 60 * 1000);
      if (!copie.limited) {
        const confirmation = await applyOverridesTo('contact_confirmation', contactConfirmationEmail(''));
        await sendTransactionalEmail({
          to: email,
          subject: confirmation.subject,
          html: confirmation.html,
          emailType: 'contact_confirmation',
        });
      }
    } catch (err) {
      Sentry.captureException(err, { tags: { context: 'contact-confirmation-email' } });
    }

    if (!saved && !serviceClient) {
      // If DB is unavailable, still return success (emails were attempted)
      return NextResponse.json({ success: true, warning: 'Message envoyé par email uniquement' });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Votre message n’a pas pu être transmis. Réessayez dans un instant.' }, { status: 500 });
  }
}
