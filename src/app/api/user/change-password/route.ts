import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { sendTransactionalEmail } from '@/lib/email';
import { passwordChangedEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { checkRateLimit } from '@/lib/rate-limit';
import { logAuditEvent } from '@/lib/audit';
import * as Sentry from '@sentry/nextjs';
import { createServiceClient } from '@/lib/supabase';
import { erreurMotDePasse } from '@/lib/mot-de-passe';
import { connexionDuCompte } from '@/lib/compte';
import { motDePasseCorrect } from '@/lib/auth/verifier-mot-de-passe';
import { SESSION_EXPIREE, SERVICE_INDISPONIBLE } from '@/lib/api/messages';

/**
 * Un compte sans mot de passe (ouvert avec Google) en crée un sans « mot de
 * passe actuel », qu'il n'a pas. Pour qu'une session volée ne suffise pas, la
 * connexion doit dater de moins de 15 minutes : sinon, on demande de se
 * reconnecter avec Google d'abord.
 */
const CREATION_FENETRE_MS = 15 * 60 * 1000;

/**
 * Refus de Supabase dits au lecteur : ceux qui tiennent au mot de passe
 * choisi, et le code à six chiffres manquant (insufficient_aal). Un compte
 * protégé par ce code (celui d'un admin) ne change son mot de passe qu'une
 * fois le code tapé ; Supabase répond sinon 401, qui transmis tel quel se
 * lirait « session expirée » à l'écran (message-erreur.ts), et « Réessayez »
 * n'y changerait rien. Le reste est une panne.
 */
function statutDeMiseAJour(erreur: { code?: string }): number {
  if (erreur.code === 'insufficient_aal') return 403;
  return erreur.code === 'same_password' || erreur.code === 'weak_password' ? 400 : 500;
}

function messageDeMiseAJour(erreur: { code?: string }, creation = false): string {
  if (erreur.code === 'same_password') return 'Le nouveau mot de passe doit être différent de l’ancien.';
  if (erreur.code === 'weak_password') return 'Ce mot de passe est trop facile à deviner. Choisissez-en un autre.';
  if (erreur.code === 'insufficient_aal') {
    return `Ouvrez le Cockpit et tapez votre code à six chiffres, puis revenez ${creation ? 'créer' : 'changer'} votre mot de passe.`;
  }
  return 'Le mot de passe n’a pas pu être enregistré. Réessayez.';
}

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 500 });
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll() {},
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });
  }

  // Rate limiting: 5 attempts per 15 minutes
  const rl = await checkRateLimit(
    `change-password:${user.id}`,
    5,
    15 * 60 * 1000,
  );
  if (rl.limited) {
    await logAuditEvent(user.id, 'password_change_rate_limited', 'user', user.id);
    return NextResponse.json({
      error: 'Vous avez fait trop de tentatives. Réessayez dans 15\u00a0minutes.',
    }, { status: 429 });
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }

  const { currentPassword, newPassword } = body;

  if (typeof newPassword !== 'string' || !newPassword) {
    return NextResponse.json({ error: 'Tous les champs sont requis.' }, { status: 400 });
  }

  // Server-side password strength validation
  const strengthErr = erreurMotDePasse(newPassword, {
    email: user.email,
    prenom: typeof user.user_metadata?.first_name === 'string' ? user.user_metadata.first_name : null,
    nom: typeof user.user_metadata?.last_name === 'string' ? user.user_metadata.last_name : null,
  });
  if (strengthErr) {
    return NextResponse.json({ error: strengthErr }, { status: 400 });
  }

  // Création d'un premier mot de passe (compte Google).
  if (!connexionDuCompte(user).motDePasse) {
    const derniere = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0;
    if (!derniere || Date.now() - derniere > CREATION_FENETRE_MS) {
      return NextResponse.json({
        error: 'Par sécurité, reconnectez-vous avec Google, puis créez votre mot de passe dans le quart d’heure.',
        reconnexion: true,
      }, { status: 403 });
    }
    // Le mot de passe passe par la session du lecteur, que Supabase garde
    // ouverte : par la clé de service, il fermerait toutes les sessions, celle
    // de ce navigateur comprise (voir plus bas).
    const { error: creationErr } = await supabase.auth.updateUser({ password: newPassword });
    if (creationErr) {
      await logAuditEvent(user.id, 'password_create_failed', 'user', user.id, { error: creationErr.message });
      return NextResponse.json({ error: messageDeMiseAJour(creationErr, true) }, { status: statutDeMiseAJour(creationErr) });
    }
    // Le repère du compte (app_metadata) ne s'écrit qu'avec la clé de service ;
    // sans mot de passe dans la demande, aucune session n'est fermée. Supabase
    // ajoute de lui-même l'identité « email » au compte : un échec ici n'empêche
    // pas la connexion par mot de passe.
    const service = createServiceClient();
    const { error: repereErr } = service
      ? await service.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, mot_de_passe_cree: true } })
      : { error: new Error('clé de service absente') };
    if (repereErr) {
      Sentry.captureException(repereErr, { tags: { context: 'password-created-flag' }, extra: { userId: user.id } });
    }
    await logAuditEvent(user.id, 'password_created', 'user', user.id);
    try {
      // Sans nom, « Bonjour, » : jamais le début de l'adresse mail.
      const fullName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
      const template = passwordChangedEmail(fullName, { cree: true });
      await sendTransactionalEmail({ to: user.email, ...template, emailType: 'password_changed', userId: user.id });
    } catch (err) {
      Sentry.captureException(err, { tags: { context: 'password-created-email' } });
    }
    return NextResponse.json({ message: 'Votre mot de passe est créé\u00A0: vous pouvez aussi vous connecter avec votre adresse e-mail.' });
  }

  if (typeof currentPassword !== 'string' || !currentPassword) {
    return NextResponse.json({ error: 'Tous les champs sont requis.' }, { status: 400 });
  }

  // Check new password is different from current
  if (currentPassword === newPassword) {
    return NextResponse.json({ error: 'Le nouveau mot de passe doit être différent de l’ancien.' }, { status: 400 });
  }

  // Le mot de passe actuel, vérifié à part : la session de ce navigateur reste
  // celle du lecteur, et seules les autres sont fermées plus bas.
  if (!(await motDePasseCorrect(user.email, currentPassword))) {
    await logAuditEvent(user.id, 'password_change_wrong_current', 'user', user.id);
    return NextResponse.json({ error: 'Le mot de passe actuel est incorrect.' }, { status: 400 });
  }

  // La mise à jour passe par la session du lecteur : Supabase garde cette
  // session et ferme toutes les autres. Par la clé de service, il les
  // fermerait toutes, celle-ci comprise, et le lecteur serait déconnecté juste
  // après avoir lu « mis à jour » (vérifié dans le code du serveur
  // d'authentification de Supabase, 23/12/2026). Pour la même raison, le
  // réglage « Secure password change » reste coupé : il refuserait ce
  // changement à toute session de plus de 24 h.
  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });

  if (updateError) {
    await logAuditEvent(user.id, 'password_change_failed', 'user', user.id, { error: updateError.message });
    return NextResponse.json({ error: messageDeMiseAJour(updateError) }, { status: statutDeMiseAJour(updateError) });
  }

  // Sec H-8 : invalide les sessions sur les autres appareils. La session courante
  // (celle qui a fait le changement de mot de passe) reste valide pour eviter de
  // forcer l'utilisateur a se reconnecter immediatement apres son changement.
  // En cas d'erreur, on log mais on n'echoue pas : le mot de passe est deja change.
  const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' });
  if (signOutError) {
    Sentry.captureException(signOutError, {
      tags: { context: 'password-change-signout-others' },
      extra: { userId: user.id },
    });
  }

  // Audit log success
  await logAuditEvent(user.id, 'password_changed', 'user', user.id);

  // Send confirmation email
  try {
    const fullName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
    const template = await applyOverridesTo('password_changed', passwordChangedEmail(fullName));
    await sendTransactionalEmail({ to: user.email, ...template, emailType: 'password_changed', userId: user.id });
  } catch (err) {
    Sentry.captureException(err, { tags: { context: 'password-changed-email' } });
  }

  return NextResponse.json({ message: 'Votre mot de passe a été mis à jour avec succès.' });
}
