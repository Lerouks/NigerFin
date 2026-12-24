import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { logAuditEvent } from '@/lib/audit';
import { sendTransactionalEmail } from '@/lib/email';
import { adminPremiumGrantedEmail, adminDowngradeToFreeEmail } from '@/lib/email-templates';
import { applyOverridesTo } from '@/lib/emails/overrides';
import { isValidUUID, sanitizeSearchQuery, isOneOf, safeParseJSON } from '@/lib/validation';
import { estPageAuDela, parsePagination, paginatedResponse } from '@/lib/pagination';
import { CompteAvecFactures, deleteUserCompletely } from '@/lib/delete-user';
import * as Sentry from '@sentry/nextjs';
import {
  dureeValide,
  finApresRetrait,
  joursRetirables,
  joursValides,
  periodeOfferte,
} from '@/app/admin/audience/utilisateurs/acces';

/** Une écriture refusée par la base : une phrase propre à l'action, jamais un succès affiché à tort. */
function nonEnregistre(phrase: string, erreur: unknown, action: string, userId: string) {
  Sentry.captureException(erreur, { tags: { context: 'admin-users', action }, extra: { userId } });
  return NextResponse.json({ error: phrase }, { status: 500 });
}

/** Le mail part, ou l'écran dit qu'il n'est pas parti : sendTransactionalEmail rend null sur un refus. */
async function mailParti(envoi: () => Promise<unknown>, contexte: string, userId: string): Promise<boolean> {
  try {
    return (await envoi()) != null;
  } catch (err) {
    Sentry.captureException(err, { tags: { context: contexte }, extra: { userId } });
    return false;
  }
}

function getSuperAdminEmail(): string {
  const value = process.env.SUPER_ADMIN_EMAIL;
  if (!value) {
    throw new Error('SUPER_ADMIN_EMAIL env var is required');
  }
  return value;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { serviceClient } = auth;
  const url = request.nextUrl;
  const search = url.searchParams.get('search') || '';
  const roleFilter = url.searchParams.get('role') || '';
  const statusFilter = url.searchParams.get('status') || '';
  const userId = url.searchParams.get('userId') || '';

  // Single user detail fetch
  if (userId) {
    if (!isValidUUID(userId)) {
      return NextResponse.json({ error: 'Identifiant de compte manquant ou invalide.' }, { status: 400 });
    }

    const { data, error } = await serviceClient
      .from('user_profiles')
      .select('id, email, full_name, role, subscription_status, blocked, created_at, subscription_start, subscription_end, subscription_granted_by, subscription_updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      Sentry.captureException(error, { tags: { context: 'admin-users-fiche' } });
      return NextResponse.json({ error: "Ce compte n'a pas pu être lu. Réessayez." }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Ce compte n'existe plus." }, { status: 404 });
    }

    const { data: sub } = await serviceClient
      .from('subscriptions')
      .select('id, user_id, tier, status, billing_cycle, current_period_start, current_period_end, started_at, expires_at, price_amount, created_at, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    return NextResponse.json({ ...data, subscription: sub || null });
  }

  const params = parsePagination(url.searchParams);

  // Validate role/status filters against allowed values
  const validRoles = ['reader', 'premium', 'admin'] as const;
  const validStatuses = ['active', 'inactive', 'cancelled', 'past_due'] as const;

  if (roleFilter && !isOneOf(roleFilter, validRoles)) {
    return NextResponse.json({ error: 'Filtre de rôle inconnu.' }, { status: 400 });
  }
  if (statusFilter && !isOneOf(statusFilter, validStatuses)) {
    return NextResponse.json({ error: 'Filtre de statut inconnu.' }, { status: 400 });
  }

  // Les mêmes filtres pour la page et pour le total.
  const recherche = search ? sanitizeSearchQuery(search) : '';
  const lire = (colonnes: string, head: boolean) => {
    let q = serviceClient.from('user_profiles').select(colonnes, { count: 'exact', head });
    if (roleFilter) q = q.eq('role', roleFilter);
    if (statusFilter) q = q.eq('subscription_status', statusFilter);
    if (recherche) q = q.or(`email.ilike.%${recherche}%,full_name.ilike.%${recherche}%`);
    return q;
  };

  // Une seule lecture pour la page et le total. L'identifiant départage deux
  // comptes créés à la même seconde : sans lui, une ligne pourrait changer de page.
  const { data, count, error } = await lire(
    'id, email, full_name, role, subscription_status, blocked, created_at, subscription_start, subscription_end',
    false,
  )
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(params.offset, params.offset + params.limit - 1);

  if (estPageAuDela(error)) {
    // Une page au-delà de la fin (des comptes supprimés entre-temps) : une page
    // vide, avec le vrai total pour que l'écran se recale.
    const { count: total } = await lire('id', true);
    return NextResponse.json(paginatedResponse([], total ?? 0, params));
  }
  if (error) {
    Sentry.captureException(error, { tags: { context: 'admin-users-liste' } });
    return NextResponse.json({ error: "La liste des utilisateurs n'a pas pu être lue. Réessayez." }, { status: 500 });
  }
  return NextResponse.json(paginatedResponse(data || [], count || 0, params));
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ('error' in auth) return auth.error;

    const { user, serviceClient } = auth;

    const body = await safeParseJSON(request);
    if (!body) {
      return NextResponse.json({ error: 'Demande illisible. Rechargez la page, puis recommencez.' }, { status: 400 });
    }

    const { userId, action } = body as { userId?: string; action?: string };

    if (!userId || !isValidUUID(userId)) {
      return NextResponse.json({ error: 'Identifiant de compte manquant ou invalide.' }, { status: 400 });
    }
    if (!action) {
      return NextResponse.json({ error: 'Action manquante. Rechargez la page, puis recommencez.' }, { status: 400 });
    }

    const now = new Date().toISOString();

    // Fetch target user for email and role checks
    const { data: targetUser, error: erreurCompte } = await serviceClient
      .from('user_profiles')
      .select('email, full_name, role, subscription_status, subscription_start, subscription_end')
      .eq('id', userId)
      .maybeSingle();

    if (erreurCompte) {
      return nonEnregistre("Ce compte n'a pas pu être lu. Rien n'a été modifié. Réessayez.", erreurCompte, action, userId);
    }
    if (!targetUser) {
      return NextResponse.json({ error: "Ce compte n'existe plus." }, { status: 404 });
    }

    // Super admin: only the owner can manage other admins
    const isSelf = userId === user.id;
    const isSuperAdmin = user.email === getSuperAdminEmail();
    const targetIsAdmin = targetUser.role === 'admin';

    switch (action) {
      case 'changeRole': {
        // Le rôle ne décide que des droits d'admin. Un accès NFI+ s'ouvre avec
        // sa durée et son mail (activateSubscription), et se coupe après une
        // confirmation (deactivateSubscription) : le menu Rôle ouvrait un mois
        // d'un seul geste, ou coupait un accès, sans confirmation ni mail.
        const { role } = body as { role?: string };
        if (role === 'premium') {
          return NextResponse.json({ error: "Pour ouvrir un accès NFI+, utilisez « Ouvrir l'accès NFI+ » et choisissez sa durée." }, { status: 400 });
        }
        const validRoles = ['reader', 'admin'] as const;
        if (!role || !isOneOf(role, validRoles)) {
          return NextResponse.json({ error: 'Rôle invalide.' }, { status: 400 });
        }
        if (role === 'reader' && !targetIsAdmin) {
          return NextResponse.json({ error: "Ce compte n'est pas admin. Pour couper son accès NFI+, utilisez « Rétrograder en Lecteur gratuit »." }, { status: 400 });
        }
        if (role === 'admin' && targetIsAdmin) {
          return NextResponse.json({ error: 'Ce compte est déjà admin.' }, { status: 400 });
        }
        // Nobody can remove their own admin role
        if (isSelf && role !== 'admin') {
          return NextResponse.json({ error: 'Vous ne pouvez pas retirer votre propre rôle admin.' }, { status: 400 });
        }
        // Only super admin can change role of another admin
        if (targetIsAdmin && !isSuperAdmin) {
          return NextResponse.json({ error: "Seul l'administrateur principal peut modifier le rôle d'un autre admin." }, { status: 400 });
        }
        // Only super admin can promote to admin
        if (role === 'admin' && !isSuperAdmin) {
          return NextResponse.json({ error: "Seul l'administrateur principal peut nommer un admin." }, { status: 400 });
        }
        // Nobody can demote the super admin
        if (targetUser.email === getSuperAdminEmail() && role !== 'admin') {
          return NextResponse.json({ error: "Le rôle de l'administrateur principal ne peut pas changer." }, { status: 400 });
        }
        // Retirer le rôle admin ne touche pas à l'accès NFI+ : un admin dont
        // l'accès court encore redevient membre NFI+, les autres Lecteurs.
        const nouveauRole = role === 'admin'
          ? 'admin'
          : targetUser.subscription_status === 'active' ? 'premium' : 'reader';

        const { error: updateErr } = await serviceClient
          .from('user_profiles')
          .update({ role: nouveauRole, updated_at: now })
          .eq('id', userId);

        if (updateErr) {
          return nonEnregistre("Le changement de rôle n'a pas été enregistré. Réessayez.", updateErr, action, userId);
        }

        await logAuditEvent(user.id, 'change_role', 'user', userId, { newRole: nouveauRole });
        return NextResponse.json({ success: true, role: nouveauRole });
      }

      case 'block': {
        if (isSelf) {
          return NextResponse.json({ error: 'Vous ne pouvez pas vous interdire de commenter.' }, { status: 400 });
        }
        // Only super admin can block another admin
        if (targetIsAdmin && !isSuperAdmin) {
          return NextResponse.json({ error: "Seul l'administrateur principal peut interdire de commenter à un admin." }, { status: 400 });
        }
        // Nobody can block the super admin
        if (targetUser.email === getSuperAdminEmail()) {
          return NextResponse.json({ error: "L'administrateur principal ne peut pas être privé de commentaires." }, { status: 400 });
        }
        // « blocked » n'est lu que par les commentaires et les mentions J'aime :
        // le compte garde sa connexion, sa lecture et son accès NFI+.
        const { error: erreurBlocage } = await serviceClient
          .from('user_profiles')
          .update({ blocked: true, updated_at: now })
          .eq('id', userId);
        if (erreurBlocage) {
          return nonEnregistre("L'interdiction de commenter n'a pas été enregistrée. Réessayez.", erreurBlocage, action, userId);
        }

        await logAuditEvent(user.id, 'block_user', 'user', userId);
        return NextResponse.json({ success: true });
      }

      case 'unblock': {
        const { error: erreurDeblocage } = await serviceClient
          .from('user_profiles')
          .update({ blocked: false, updated_at: now })
          .eq('id', userId);
        if (erreurDeblocage) {
          return nonEnregistre("L'autorisation de commenter n'a pas été enregistrée. Réessayez.", erreurDeblocage, action, userId);
        }

        await logAuditEvent(user.id, 'unblock_user', 'user', userId);
        return NextResponse.json({ success: true });
      }

      case 'activateSubscription': {
        const { durationMonths, customDays } = body as { durationMonths?: unknown; customDays?: unknown };
        // Une durée en jours doit être un entier de 1 à 366 : « -5 » offrait un
        // mois entier, mail compris. Sans jours, une durée de 1, 3, 6 ou 12 mois.
        const avecJours = customDays !== undefined && customDays !== null && customDays !== '';
        const jours = avecJours ? joursValides(customDays) : null;
        if (avecJours && jours === null) {
          return NextResponse.json({ error: 'Nombre de jours invalide.' }, { status: 400 });
        }
        const months = jours === null ? dureeValide(durationMonths ?? '1') : null;
        const ajout = jours !== null ? { jours } : months !== null ? { mois: months } : null;
        if (!ajout) {
          return NextResponse.json({ error: 'Durée invalide.' }, { status: 400 });
        }

        // Un accès qui court encore se prolonge depuis sa fin, comme un
        // paiement (periodePayee) : l'admin qui offre un mois à un abonné ne
        // lui fait perdre aucun jour. Un accès coupé repart d'aujourd'hui.
        const { debut: startDate, fin: endDate, prolonge } = periodeOfferte(targetUser, ajout);

        // Seules les durées vendues ont une formule ; 6 mois ou des jours offerts n'en ont pas.
        const billingCycle = jours !== null ? null : months === 1 ? 'monthly' : months === 3 ? 'quarterly' : months === 12 ? 'yearly' : null;
        const newRole = targetUser.role === 'admin' ? 'admin' : 'premium';

        // Upsert subscription FIRST to avoid race condition
        const { error: subErr } = await serviceClient
          .from('subscriptions')
          .upsert(
            {
              user_id: userId,
              tier: 'premium',
              status: 'active',
              billing_cycle: billingCycle,
              current_period_start: startDate.toISOString(),
              current_period_end: endDate.toISOString(),
            },
            { onConflict: 'user_id' }
          );

        if (subErr) {
          return nonEnregistre("L'accès NFI+ n'a pas été ouvert. Réessayez.", subErr, action, userId);
        }

        // Then update profile
        const { error: profErr } = await serviceClient
          .from('user_profiles')
          .update({
            role: newRole,
            subscription_status: 'active',
            subscription_start: startDate.toISOString(),
            subscription_end: endDate.toISOString(),
            subscription_granted_by: user.id,
            subscription_updated_at: now,
            expiration_warning_sent: false,
            updated_at: now,
          })
          .eq('id', userId);

        if (profErr) {
          return nonEnregistre("L'accès NFI+ n'a pas été ouvert. Réessayez.", profErr, action, userId);
        }

        const durationLabel = jours !== null
          ? `${jours} ${jours >= 2 ? 'jours' : 'jour'}`
          : `${months} mois`;

        const mailEnvoye = await mailParti(async () => {
          const emailData = await applyOverridesTo(
            'admin_premium_granted',
            adminPremiumGrantedEmail(targetUser.full_name || '', startDate.toISOString(), endDate.toISOString()),
          );
          return sendTransactionalEmail({ to: targetUser.email, ...emailData, emailType: 'admin_premium_granted', userId });
        }, 'admin-premium-granted-email', userId);

        await logAuditEvent(user.id, 'activate_subscription', 'user', userId, {
          tier: 'premium',
          duration: durationLabel,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
          prolonge,
          userName: targetUser.full_name,
          userEmail: targetUser.email,
        });

        return NextResponse.json({
          success: true,
          subscription_start: startDate.toISOString(),
          subscription_end: endDate.toISOString(),
          mailEnvoye,
        });
      }

      case 'removeDays': {
        // Le remboursement de jours offerts après une panne : la carte des
        // Paiements demande de les retirer de l'accès. La fin recule du nombre
        // de jours saisi, sans jamais passer avant maintenant ni couper
        // l'accès, et sans mail.
        const { days } = body as { days?: unknown };
        const jours = joursValides(days);
        if (jours === null) {
          return NextResponse.json({ error: 'Nombre de jours invalide.' }, { status: 400 });
        }
        const retirables = joursRetirables(targetUser);
        if (retirables === 0) {
          return NextResponse.json({ error: "Ce compte n'a aucun accès NFI+ en cours, ou il finit dans moins d'un jour." }, { status: 400 });
        }
        const nouvelleFin = finApresRetrait(targetUser, jours);
        if (!nouvelleFin) {
          return NextResponse.json({
            error: `Cet accès finirait avant maintenant. Retirez au plus ${retirables} ${retirables >= 2 ? 'jours' : 'jour'}, ou utilisez « Rétrograder en Lecteur gratuit ».`,
          }, { status: 400 });
        }
        const ancienneFin = targetUser.subscription_end as string;

        const { error: erreurSub } = await serviceClient
          .from('subscriptions')
          .update({ current_period_end: nouvelleFin.toISOString(), updated_at: now })
          .eq('user_id', userId)
          .eq('status', 'active');
        if (erreurSub) {
          return nonEnregistre("Les jours n'ont pas été retirés. Réessayez.", erreurSub, action, userId);
        }

        const { error: erreurProfil } = await serviceClient
          .from('user_profiles')
          .update({ subscription_end: nouvelleFin.toISOString(), subscription_updated_at: now, updated_at: now })
          .eq('id', userId);
        if (erreurProfil) {
          return nonEnregistre("Les jours n'ont pas été retirés. Réessayez.", erreurProfil, action, userId);
        }

        await logAuditEvent(user.id, 'jours_acces_retires', 'user', userId, {
          jours,
          ancienneFin,
          nouvelleFin: nouvelleFin.toISOString(),
          userName: targetUser.full_name,
          userEmail: targetUser.email,
        });

        return NextResponse.json({ success: true, subscription_end: nouvelleFin.toISOString() });
      }

      case 'deactivateSubscription': {
        const deactRole = targetUser.role === 'admin' ? 'admin' : 'reader';

        const { error: erreurProfil } = await serviceClient
          .from('user_profiles')
          .update({
            role: deactRole,
            subscription_status: 'inactive',
            subscription_updated_at: now,
            updated_at: now,
          })
          .eq('id', userId);
        if (erreurProfil) {
          return nonEnregistre("L'accès NFI+ n'a pas été coupé. Réessayez.", erreurProfil, action, userId);
        }

        const { error: erreurSub } = await serviceClient
          .from('subscriptions')
          .update({ status: 'cancelled', updated_at: now })
          .eq('user_id', userId);
        if (erreurSub) {
          // L'accès est déjà coupé (le profil fait foi pour l'accès) : la ligne
          // d'abonnement se remet d'accord au prochain essai.
          return nonEnregistre("L'accès NFI+ est coupé, mais l'abonnement n'a pas été mis à jour. Réessayez.", erreurSub, action, userId);
        }

        const mailEnvoye = await mailParti(async () => {
          const emailData = await applyOverridesTo('admin_downgrade_to_free', adminDowngradeToFreeEmail(targetUser.full_name || ''));
          return sendTransactionalEmail({ to: targetUser.email, ...emailData, emailType: 'admin_downgrade_to_free', userId });
        }, 'admin-downgrade-email', userId);

        await logAuditEvent(user.id, 'deactivate_subscription', 'user', userId, {
          userName: targetUser.full_name,
          userEmail: targetUser.email,
        });

        return NextResponse.json({ success: true, role: deactRole, mailEnvoye });
      }

      default:
        return NextResponse.json({ error: 'Action inconnue. Rechargez la page, puis recommencez.' }, { status: 400 });
    }
  } catch (err) {
    // Une partie de l'action a pu être enregistrée avant l'erreur : l'écran
    // invite à vérifier, jamais à recommencer à l'aveugle.
    Sentry.captureException(err, { tags: { context: 'admin-users' } });
    return NextResponse.json({
      error: 'L’action n’a pas abouti. Rechargez la page pour voir où en est ce compte avant de recommencer.',
    }, { status: 500 });
  }
}

// DELETE: admin deletes a user account
export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { user, serviceClient } = auth;
  const userId = request.nextUrl.searchParams.get('userId');

  if (!userId || !isValidUUID(userId)) {
    return NextResponse.json({ error: 'Identifiant de compte manquant ou invalide.' }, { status: 400 });
  }

  // Fetch target user
  const { data: targetUser, error: erreurCompte } = await serviceClient
    .from('user_profiles')
    .select('email, full_name')
    .eq('id', userId)
    .maybeSingle();

  if (erreurCompte) {
    Sentry.captureException(erreurCompte, { tags: { context: 'admin-users-suppression' }, extra: { userId } });
    return NextResponse.json({ error: "Ce compte n'a pas pu être lu. Rien n'a été supprimé. Réessayez." }, { status: 500 });
  }
  if (!targetUser) {
    return NextResponse.json({ error: "Ce compte n'existe plus." }, { status: 404 });
  }

  // Cannot delete super admin
  if (targetUser.email === getSuperAdminEmail()) {
    return NextResponse.json({ error: 'Le compte de l’administrateur principal ne peut pas être supprimé.' }, { status: 400 });
  }

  try {
    await deleteUserCompletely(
      serviceClient,
      userId,
      targetUser.email,
      targetUser.full_name || '',
      user.id,
    );
  } catch (err) {
    // L'écran affiche ce message à l'admin : ni le texte technique de
    // l'erreur, ni la phrase écrite pour le lecteur qui supprime son compte.
    if (err instanceof CompteAvecFactures) {
      return NextResponse.json({
        error: "Ce compte a des factures, que la loi oblige à garder dix ans. La base refuse de les détacher du compte : rien n'a été supprimé.",
      }, { status: 409 });
    }
    Sentry.captureException(err, { tags: { context: 'admin-users-suppression' }, extra: { userId } });
    return NextResponse.json({
      error: "La suppression n'a pas abouti. Rechargez la page pour voir où en est ce compte avant de réessayer.",
    }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
