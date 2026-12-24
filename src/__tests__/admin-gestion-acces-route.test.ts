import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/audit', () => ({ logAuditEvent: vi.fn(async () => undefined) }));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null), createServerSupabaseClient: vi.fn(async () => null) }));
vi.mock('@/lib/email', () => ({ sendTransactionalEmail: vi.fn(async () => ({ id: 'mail-1' })) }));
vi.mock('@/lib/emails/overrides', () => ({ applyOverridesTo: vi.fn(async (_cle: string, mail: unknown) => mail) }));
vi.mock('@/lib/email-templates', () => ({
  adminPremiumGrantedEmail: vi.fn(() => ({ subject: 'Votre accès NFI+', html: '<p>Accès ouvert</p>' })),
  adminDowngradeToFreeEmail: vi.fn(() => ({ subject: 'Votre accès NFI+', html: '<p>Accès coupé</p>' })),
}));
vi.mock('@/lib/delete-user', () => {
  class CompteAvecFactures extends Error {}
  return { CompteAvecFactures, deleteUserCompletely: vi.fn(async () => undefined) };
});

import { requireAdmin } from '@/lib/admin-auth';
import { logAuditEvent } from '@/lib/audit';
import { sendTransactionalEmail } from '@/lib/email';
import { CompteAvecFactures, deleteUserCompletely } from '@/lib/delete-user';
import { periodeOfferte } from '@/app/admin/audience/utilisateurs/acces';
import { ADMIN, definie, requete, uuid } from './helpers/routes-factices';
import { baseFactice, ecritures, type Appel, type Ligne } from './admin-gestion-base-factice';

/**
 * La route des comptes de l'admin (constats A2, A3, A4, A45 et A46 du
 * 23/12/2026) : accès NFI+ ouvert, prolongé, raccourci ou coupé, rôle admin,
 * droit de commenter, suppression, liste par pages.
 */

const PROPRIETAIRE = 'proprietaire@exemple.test';
const CIBLE = uuid(42);
const MAINTENANT = new Date('2026-12-23T10:00:00.000Z');
const UN_JOUR = 24 * 60 * 60 * 1000;
const FIN_EN_COURS = '2027-01-12T10:00:00.000Z';

function profil(champs: Ligne = {}): Ligne {
  return {
    id: CIBLE,
    email: 'lecteur@exemple.test',
    full_name: 'Compte essai',
    role: 'premium',
    subscription_status: 'active',
    subscription_start: '2026-12-12T10:00:00.000Z',
    subscription_end: FIN_EN_COURS,
    blocked: false,
    created_at: '2026-12-01T10:00:00.000Z',
    ...champs,
  };
}

function preparer(champs: Ligne = {}, options: { erreur?: (appel: Appel) => unknown; proprietaire?: boolean } = {}) {
  const courriel = options.proprietaire ? PROPRIETAIRE : 'admin@exemple.test';
  const base = baseFactice(
    {
      user_profiles: [profil(champs), { id: ADMIN, email: courriel, role: 'admin', created_at: '2026-11-01T10:00:00.000Z' }],
      subscriptions: [{ id: 'abonnement-1', user_id: CIBLE, status: 'active', current_period_end: champs.subscription_end ?? FIN_EN_COURS }],
    },
    { erreur: options.erreur },
  );
  vi.mocked(requireAdmin).mockResolvedValue({ user: { id: ADMIN, email: courriel }, serviceClient: base.service } as never);
  return base;
}

const route = () => import('@/app/api/admin/users/route');

async function put(corps: Record<string, unknown>) {
  const { PUT } = await route();
  const reponse = definie(await PUT(requete('/api/admin/users', { method: 'PUT', body: { userId: CIBLE, ...corps } })));
  return { statut: reponse.status, corps: await reponse.json() };
}

const leProfil = (base: ReturnType<typeof baseFactice>) => base.tables.user_profiles!.find((l) => l.id === CIBLE)!;
const lAbonnement = (base: ReturnType<typeof baseFactice>) => base.tables.subscriptions![0]!;
const refuserLaMiseAJour = (table: string) => (appel: Appel) =>
  appel.table === table && appel.operation === 'update' ? { code: '42501', message: 'permission denied' } : null;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SUPER_ADMIN_EMAIL', PROPRIETAIRE);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MAINTENANT);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('ouvrir ou prolonger un accès NFI+', () => {
  it.each(['-5', '2,5', '0', '367', 'abc'])('« %s » jours est refusé, sans rien écrire ni envoyer de mail', async (customDays) => {
    const base = preparer();
    const { statut, corps } = await put({ action: 'activateSubscription', customDays });
    expect(statut).toBe(400);
    expect(corps.error).toBe('Nombre de jours invalide.');
    expect(ecritures(base.appels, 'user_profiles')).toEqual([]);
    expect(ecritures(base.appels, 'subscriptions')).toEqual([]);
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it('un mois offert à un accès en cours le prolonge depuis sa fin : la date que l’écran annonce', async () => {
    const base = preparer();
    const annoncee = periodeOfferte(profil(), { mois: 1 }, MAINTENANT).fin.toISOString();
    const { statut, corps } = await put({ action: 'activateSubscription', durationMonths: '1' });
    expect(statut).toBe(200);
    expect(annoncee).toBe('2027-02-12T10:00:00.000Z');
    expect(corps).toMatchObject({ success: true, subscription_end: annoncee, mailEnvoye: true });
    expect(leProfil(base).subscription_end).toBe(annoncee);
    expect(lAbonnement(base).current_period_end).toBe(annoncee);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
    expect(sendTransactionalEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'lecteur@exemple.test', emailType: 'admin_premium_granted' }));
  });

  it('un accès expiré repart d’aujourd’hui', async () => {
    const base = preparer({ subscription_status: 'expired' });
    const { statut, corps } = await put({ action: 'activateSubscription', customDays: '10' });
    expect(statut).toBe(200);
    expect(corps.subscription_end).toBe('2027-01-02T10:00:00.000Z');
    expect(leProfil(base)).toMatchObject({ subscription_status: 'active', role: 'premium' });
  });

  it('un mail refusé par l’envoi est signalé à l’écran, l’accès reste ouvert', async () => {
    preparer();
    vi.mocked(sendTransactionalEmail).mockResolvedValueOnce(null as never);
    const { statut, corps } = await put({ action: 'activateSubscription', durationMonths: '3' });
    expect(statut).toBe(200);
    expect(corps).toMatchObject({ success: true, mailEnvoye: false });
  });

  it('une écriture refusée par la base fait échouer la réponse, et aucun mail ne part', async () => {
    preparer({}, { erreur: refuserLaMiseAJour('user_profiles') });
    const { statut, corps } = await put({ action: 'activateSubscription', durationMonths: '1' });
    expect(statut).toBe(500);
    expect(corps.error).toBe("L'accès NFI+ n'a pas été ouvert. Réessayez.");
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });
});

describe('le rôle ne décide plus que des droits d’admin', () => {
  it('« premium » est refusé : un accès NFI+ s’ouvre avec sa durée et sa confirmation', async () => {
    const base = preparer({ role: 'reader', subscription_status: 'inactive' });
    const { statut, corps } = await put({ action: 'changeRole', role: 'premium' });
    expect(statut).toBe(400);
    expect(corps.error).toContain('Ouvrir l');
    expect(ecritures(base.appels, 'user_profiles')).toEqual([]);
    expect(ecritures(base.appels, 'subscriptions')).toEqual([]);
  });

  it('« reader » pour un compte qui n’est pas admin est refusé : couper un accès passe par la rétrogradation', async () => {
    const base = preparer();
    const { statut } = await put({ action: 'changeRole', role: 'reader' });
    expect(statut).toBe(400);
    expect(ecritures(base.appels, 'user_profiles')).toEqual([]);
    expect(leProfil(base).subscription_status).toBe('active');
  });

  it('retirer le rôle admin garde l’accès NFI+ qui court encore', async () => {
    const base = preparer({ role: 'admin' }, { proprietaire: true });
    const { statut, corps } = await put({ action: 'changeRole', role: 'reader' });
    expect(statut).toBe(200);
    expect(corps).toMatchObject({ success: true, role: 'premium' });
    expect(leProfil(base)).toMatchObject({ role: 'premium', subscription_status: 'active', subscription_end: FIN_EN_COURS });
    expect(ecritures(base.appels, 'subscriptions')).toEqual([]);
  });
});

describe('interdire de commenter', () => {
  it('ne touche qu’au droit de commenter : compte, rôle et accès NFI+ restent', async () => {
    const base = preparer();
    const { statut } = await put({ action: 'block' });
    expect(statut).toBe(200);
    expect(leProfil(base)).toMatchObject({ blocked: true, role: 'premium', subscription_status: 'active' });
  });

  it('une écriture refusée par la base est dite, rien n’est écrit au journal', async () => {
    preparer({}, { erreur: refuserLaMiseAJour('user_profiles') });
    const { statut, corps } = await put({ action: 'block' });
    expect(statut).toBe(500);
    expect(corps.error).toBe("L'interdiction de commenter n'a pas été enregistrée. Réessayez.");
    expect(logAuditEvent).not.toHaveBeenCalled();
  });
});

describe('retirer des jours (remboursement de jours offerts après une panne)', () => {
  const dixJoursEtDemi = new Date(MAINTENANT.getTime() + 10.5 * UN_JOUR).toISOString();

  it('recule la fin, sans mail, et l’écrit au journal', async () => {
    const base = preparer({ subscription_end: dixJoursEtDemi });
    const { statut, corps } = await put({ action: 'removeDays', days: '3' });
    const attendue = new Date(MAINTENANT.getTime() + 7.5 * UN_JOUR).toISOString();
    expect(statut).toBe(200);
    expect(corps).toMatchObject({ success: true, subscription_end: attendue });
    expect(leProfil(base).subscription_end).toBe(attendue);
    expect(lAbonnement(base).current_period_end).toBe(attendue);
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
    expect(logAuditEvent).toHaveBeenCalledWith(ADMIN, 'jours_acces_retires', 'user', CIBLE, expect.objectContaining({
      jours: 3,
      ancienneFin: dixJoursEtDemi,
      nouvelleFin: attendue,
    }));
  });

  it('ne coupe jamais l’accès : au-delà des jours restants, refus et rien n’est écrit', async () => {
    const base = preparer({ subscription_end: dixJoursEtDemi });
    const { statut, corps } = await put({ action: 'removeDays', days: '11' });
    expect(statut).toBe(400);
    expect(corps.error).toContain('au plus 10 jours');
    expect(ecritures(base.appels, 'user_profiles')).toEqual([]);
    expect(ecritures(base.appels, 'subscriptions')).toEqual([]);
  });

  it('un accès qui ne court pas n’a aucun jour à retirer', async () => {
    const base = preparer({ subscription_status: 'expired', subscription_end: dixJoursEtDemi });
    const { statut } = await put({ action: 'removeDays', days: '1' });
    expect(statut).toBe(400);
    expect(ecritures(base.appels, 'user_profiles')).toEqual([]);
  });

  it.each(['-3', '0', '1,5'])('« %s » jours est refusé', async (days) => {
    preparer({ subscription_end: dixJoursEtDemi });
    const { statut, corps } = await put({ action: 'removeDays', days });
    expect(statut).toBe(400);
    expect(corps.error).toBe('Nombre de jours invalide.');
  });
});

describe('rétrograder en Lecteur gratuit', () => {
  it('coupe l’accès, met fin à l’abonnement et prévient le lecteur', async () => {
    const base = preparer();
    const { statut, corps } = await put({ action: 'deactivateSubscription' });
    expect(statut).toBe(200);
    expect(corps).toMatchObject({ success: true, role: 'reader', mailEnvoye: true });
    expect(leProfil(base)).toMatchObject({ role: 'reader', subscription_status: 'inactive' });
    expect(lAbonnement(base).status).toBe('cancelled');
  });

  it('une écriture refusée par la base est dite, et aucun mail ne part', async () => {
    const base = preparer({}, { erreur: refuserLaMiseAJour('user_profiles') });
    const { statut, corps } = await put({ action: 'deactivateSubscription' });
    expect(statut).toBe(500);
    expect(corps.error).toBe("L'accès NFI+ n'a pas été coupé. Réessayez.");
    expect(ecritures(base.appels, 'subscriptions')).toEqual([]);
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });
});

describe('supprimer un compte', () => {
  async function supprimer() {
    const { DELETE } = await route();
    const reponse = definie(await DELETE(requete(`/api/admin/users?userId=${CIBLE}`, { method: 'DELETE' })));
    return { statut: reponse.status, corps: await reponse.json() };
  }

  it('des factures à garder : une phrase pour l’admin, pas celle écrite pour le lecteur', async () => {
    preparer();
    vi.mocked(deleteUserCompletely).mockRejectedValueOnce(new CompteAvecFactures());
    const { statut, corps } = await supprimer();
    expect(statut).toBe(409);
    expect(corps.error).toContain("rien n'a été supprimé");
    expect(corps.error).not.toContain('Écrivez-nous');
  });

  it('une erreur technique n’est jamais montrée telle quelle', async () => {
    preparer();
    vi.mocked(deleteUserCompletely).mockRejectedValueOnce(new Error('Erreur lors de la suppression du compte auth: AuthApiError 500'));
    const { statut, corps } = await supprimer();
    expect(statut).toBe(500);
    expect(corps.error).not.toContain('AuthApiError');
    expect(corps.error).toContain('Rechargez la page');
  });

  it('un compte qui n’existe plus est dit comme tel', async () => {
    const base = preparer();
    base.tables.user_profiles = base.tables.user_profiles!.filter((l) => l.id !== CIBLE);
    const { statut } = await supprimer();
    expect(statut).toBe(404);
    expect(deleteUserCompletely).not.toHaveBeenCalled();
  });
});

describe('la liste et la fiche', () => {
  it('donne le vrai total et se lit par pages de 50, du plus récent au plus ancien', async () => {
    const base = preparer();
    for (let i = 0; i < 120; i++) {
      base.tables.user_profiles!.push({
        id: uuid(1000 + i),
        email: `compte${i}@exemple.test`,
        role: 'reader',
        created_at: new Date(Date.UTC(2026, 10, 1) + i * 60_000).toISOString(),
      });
    }
    const { GET } = await route();
    const reponse = definie(await GET(requete('/api/admin/users?page=2&limit=50')));
    const corps = await reponse.json();
    expect(reponse.status).toBe(200);
    expect(corps.pagination).toMatchObject({ total: 122, page: 2, limit: 50, hasMore: true });
    expect(corps.data).toHaveLength(50);
  });

  it('une liste illisible fait échouer la réponse au lieu d’afficher zéro compte', async () => {
    preparer({}, { erreur: (appel) => (appel.table === 'user_profiles' ? { code: '57014', message: 'timeout' } : null) });
    const { GET } = await route();
    const reponse = definie(await GET(requete('/api/admin/users?page=1&limit=50')));
    expect(reponse.status).toBe(500);
  });

  it('le lien profond « ?user= » trouve le compte par son identifiant', async () => {
    preparer();
    const { GET } = await route();
    const reponse = definie(await GET(requete(`/api/admin/users?userId=${CIBLE}`)));
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toMatchObject({ id: CIBLE, email: 'lecteur@exemple.test' });
  });
});
