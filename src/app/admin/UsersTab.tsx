'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Loader2, Search, CheckCircle, CreditCard, ChevronDown, ChevronUp,
  Ban, Unlock, Crown, Calendar, Shield, Users,
} from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { ajouterSansDoublon, effetDuChangementDeRole, libelleDeLaSuite, pagesDeLaSuite } from '@/lib/pagination';
import { premierDuMois, typographieFr } from '@/lib/typographie-fr';
import {
  DUREES_EN_MOIS,
  JOURS_MAX,
  compte,
  dateDeFin,
  finApresRetrait,
  joursRetirables,
  joursValides,
  periodeOfferte,
  type Ajout,
} from './audience/utilisateurs/acces';

export interface UserEntry {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  subscription_status: string | null;
  blocked: boolean;
  created_at: string;
  subscription_start: string | null;
  subscription_end: string | null;
}

interface UsersTabProps {
  onStatsRefresh: () => void;
}

/** Ce que la route renvoie après une écriture réussie. */
interface ReponseAction {
  success?: boolean;
  role?: string;
  subscription_start?: string;
  subscription_end?: string;
  mailEnvoye?: boolean;
}

/** Résultat d'une écriture, tel que la fiche d'un utilisateur a besoin de le lire. */
export type ResultatAction = { ok: true; donnees: ReponseAction } | { ok: false; message: string };

interface ReponseListe {
  data?: UserEntry[];
  pagination?: { total?: number; hasMore?: boolean };
}

/** Comptes lus par page : la route plafonnait en silence à 20, sans page suivante. */
const PAR_PAGE = 50;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ERREUR_FORMAT = "Le serveur a répondu dans un format inattendu. La liste des utilisateurs n’a pas pu être lue.";

/** « 23 déc. 2026 », à l'heure de Niamey. */
function dateCourte(date: string): string {
  return premierDuMois(new Date(date).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Niamey',
  }));
}

function listeLisible(brut: ReponseListe | null): { lignes: UserEntry[]; total: number } | null {
  if (!brut || !Array.isArray(brut.data)) return null;
  const total = typeof brut.pagination?.total === 'number' ? brut.pagination.total : brut.data.length;
  return { lignes: brut.data, total: Math.max(total, brut.data.length) };
}

/** Ce qu'une écriture réussie change dans la ligne, sans attendre la relecture du compte. */
function apresAction(user: UserEntry, action: string, extra: Record<string, string>, r: ReponseAction): Partial<UserEntry> {
  switch (action) {
    case 'activateSubscription':
      return {
        subscription_status: 'active',
        subscription_start: r.subscription_start ?? user.subscription_start,
        subscription_end: r.subscription_end ?? user.subscription_end,
        role: user.role === 'admin' ? 'admin' : 'premium',
      };
    case 'deactivateSubscription':
      return { subscription_status: 'inactive', role: r.role ?? (user.role === 'admin' ? 'admin' : 'reader') };
    case 'removeDays':
      return { subscription_end: r.subscription_end ?? user.subscription_end };
    case 'block':
      return { blocked: true };
    case 'unblock':
      return { blocked: false };
    case 'changeRole':
      return { role: r.role ?? extra.role ?? user.role };
    default:
      return {};
  }
}

export function UsersTab({ onStatsRefresh }: UsersTabProps) {
  const [users, setUsers] = useState<UserEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  // Comptes supprimés depuis la dernière lecture : voir pagesDeLaSuite.
  const [retirees, setRetirees] = useState(0);
  const [loadingData, setLoadingData] = useState(true);
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [chargementSuite, setChargementSuite] = useState(false);
  const [erreurSuite, setErreurSuite] = useState<string | null>(null);
  const [processingUser, setProcessingUser] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<string | null>(null);
  const [messageLien, setMessageLien] = useState<string | null>(null);
  // Chaque nouvelle recherche invalide les réponses des précédentes.
  const generation = useRef(0);
  // Le filtre de rôle de la liste affichée (celui de sa dernière lecture), et
  // le rôle affiché de chaque compte : un changement de rôle se compte une
  // seule fois, par rapport à ce que l'écran montre (voir suivreLeFiltre).
  const [filtreDeLaListe, setFiltreDeLaListe] = useState('');
  const rolesAffiches = useRef(new Map<string, string>());
  useEffect(() => {
    rolesAffiches.current = new Map(users.map((u) => [u.id, u.role]));
  }, [users]);

  // Un lien profond « ?user=… » (palette de commandes, abonnés au Relevé NFI)
  // ouvre la fiche de ce compte. Ce paramètre n'était lu par personne.
  const compteDemande = useSearchParams().get('user');

  const adresse = useCallback((numero: number) => {
    const params = new URLSearchParams();
    if (searchQuery) params.set('search', searchQuery);
    if (roleFilter) params.set('role', roleFilter);
    params.set('page', String(numero));
    params.set('limit', String(PAR_PAGE));
    return `/api/admin/users?${params}`;
  }, [searchQuery, roleFilter]);

  const chargerPremierePage = useCallback(async (signal?: AbortSignal) => {
    const appel = ++generation.current;
    const resultat = await appelAdmin<ReponseListe>(adresse(1), { signal });
    if (signal?.aborted || appel !== generation.current) return;

    if (!resultat.ok) {
      // L'appel a échoué : on le dit, et surtout on n'affiche pas « aucun
      // utilisateur », qui laisserait croire que la base est vide.
      setErreurListe(resultat.message);
      setHorsLigne(resultat.horsLigne);
      setLoadingData(false);
      return;
    }

    const lue = listeLisible(resultat.donnees);
    if (lue) {
      setUsers(lue.lignes);
      setTotal(lue.total);
      setPage(1);
      setRetirees(0);
      setFiltreDeLaListe(roleFilter);
      setErreurListe(null);
      setErreurSuite(null);
      setHorsLigne(false);
    } else {
      setErreurListe(ERREUR_FORMAT);
      setHorsLigne(false);
    }
    setLoadingData(false);
  }, [adresse, roleFilter]);

  useEffect(() => {
    setLoadingData(true);
    const abandon = new AbortController();
    const minuteur = setTimeout(() => { void chargerPremierePage(abandon.signal); }, 300);
    return () => {
      clearTimeout(minuteur);
      abandon.abort();
    };
  }, [chargerPremierePage]);

  useEffect(() => {
    if (!compteDemande) return;
    if (!UUID.test(compteDemande)) {
      setMessageLien('Ce lien ne désigne aucun compte.');
      return;
    }
    let abandonne = false;
    void appelAdmin<UserEntry>(`/api/admin/users?userId=${encodeURIComponent(compteDemande)}`).then((resultat) => {
      if (abandonne) return;
      if (resultat.ok && resultat.donnees?.email) {
        // La recherche par adresse ramène ce compte en tête, fiche ouverte.
        setSearchQuery(resultat.donnees.email);
        setRoleFilter('');
        setExpandedUser(resultat.donnees.id);
        setMessageLien(null);
      } else {
        setMessageLien(resultat.ok ? "Ce compte n’existe plus." : resultat.message);
      }
    });
    return () => { abandonne = true; };
  }, [compteDemande]);

  const rechargerListe = useCallback(() => {
    setLoadingData(true);
    void chargerPremierePage();
  }, [chargerPremierePage]);

  const chargerLaSuite = async () => {
    const pages = pagesDeLaSuite(page, retirees, PAR_PAGE);
    if (!pages) {
      rechargerListe();
      return;
    }
    const appel = generation.current;
    setChargementSuite(true);
    setErreurSuite(null);
    const reponses = await Promise.all(pages.map((n) => appelAdmin<ReponseListe>(adresse(n))));
    if (appel !== generation.current) {
      // Une nouvelle recherche a remplacé la liste : cette suite ne la concerne plus.
      setChargementSuite(false);
      return;
    }
    const lues = reponses.map((r) => (r.ok ? listeLisible(r.donnees) : null));
    const echec = reponses.find((r) => !r.ok);
    if (lues.every((l) => l !== null)) {
      setUsers((avant) => ajouterSansDoublon(avant, lues.flatMap((l) => l?.lignes ?? [])));
      setTotal(lues[lues.length - 1]?.total ?? total);
      setPage(pages[pages.length - 1] ?? page + 1);
      setRetirees(0);
    } else {
      setErreurSuite(echec && !echec.ok ? echec.message : ERREUR_FORMAT);
    }
    setChargementSuite(false);
  };

  /**
   * Un compte qui quitte le filtre de la liste quitte aussi celle du serveur
   * (effetDuChangementDeRole) : sa ligne reste à l'écran, avec son nouveau
   * rôle, mais le total et la suite à charger en tiennent compte. Avant le
   * 24/12/2026, la suite sautait un compte. Rien n'est compté si la liste a
   * été relue entre-temps (autre recherche, autre filtre) : sa lecture est juste.
   */
  const suivreLeFiltre = useCallback((userId: string, nouveau: string | undefined, appel: number) => {
    if (appel !== generation.current || !nouveau) return;
    const effet = effetDuChangementDeRole(filtreDeLaListe, rolesAffiches.current.get(userId), nouveau);
    rolesAffiches.current.set(userId, nouveau);
    if (effet.total) setTotal((t) => Math.max(0, t + effet.total));
    if (effet.retirees) setRetirees((n) => n + effet.retirees);
  }, [filtreDeLaListe]);

  /** Relit un compte après une écriture : sa ligne reste à sa place dans la liste. */
  const relireCompte = useCallback(async (userId: string, appel = generation.current) => {
    const resultat = await appelAdmin<UserEntry>(`/api/admin/users?userId=${userId}`);
    if (!resultat.ok || !resultat.donnees?.id) return;
    const frais = resultat.donnees;
    suivreLeFiltre(userId, frais.role, appel);
    setUsers((avant) => avant.map((u) => (u.id === userId ? {
      ...u,
      email: frais.email,
      full_name: frais.full_name,
      role: frais.role,
      subscription_status: frais.subscription_status,
      blocked: frais.blocked,
      subscription_start: frais.subscription_start,
      subscription_end: frais.subscription_end,
    } : u)));
  }, [suivreLeFiltre]);

  /** Rend le message d'échec, ou null si la suppression a bien eu lieu. */
  const handleDeleteUser = async (userId: string): Promise<string | null> => {
    setProcessingUser(userId);
    const resultat = await envoiAdmin(`/api/admin/users?userId=${userId}`, 'DELETE');
    setProcessingUser(null);
    if (!resultat.ok) return resultat.message;
    setDeleteConfirmUser(null);
    setExpandedUser(null);
    setUsers((avant) => avant.filter((u) => u.id !== userId));
    setTotal((t) => Math.max(0, t - 1));
    setRetirees((n) => n + 1);
    onStatsRefresh();
    return null;
  };

  const handleUserAction = async (user: UserEntry, action: string, extra: Record<string, string> = {}): Promise<ResultatAction> => {
    const appel = generation.current;
    setProcessingUser(user.id);
    const resultat = await envoiAdmin<ReponseAction>('/api/admin/users', 'PUT', { userId: user.id, action, ...extra });
    if (!resultat.ok) {
      setProcessingUser(null);
      // Un échec peut être partiel (l'accès coupé, l'abonnement pas encore) :
      // la ligne se recale sur ce que la base contient vraiment.
      void relireCompte(user.id, appel);
      return { ok: false, message: resultat.message };
    }
    const donnees = resultat.donnees ?? {};
    const changement = apresAction(user, action, extra, donnees);
    setUsers((avant) => avant.map((u) => (u.id === user.id ? { ...u, ...changement } : u)));
    suivreLeFiltre(user.id, changement.role, appel);
    setProcessingUser(null);
    void relireCompte(user.id, appel);
    onStatsRefresh();
    return { ok: true, donnees };
  };

  // Les comptes sortis du filtre restent à l'écran mais ne comptent plus parmi
  // ceux que le serveur liste : la suite se calcule sur les autres.
  const affichesDansLeFiltre = filtreDeLaListe ? users.filter((u) => u.role === filtreDeLaListe).length : users.length;
  const suite = libelleDeLaSuite(total, affichesDansLeFiltre, PAR_PAGE);

  return (
    <div className="space-y-4">
      {messageLien && (
        <p role="status" className="text-[13px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
          {typographieFr(messageLien)}
        </p>
      )}

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="search"
            placeholder="Nom ou adresse mail"
            aria-label="Rechercher par nom ou adresse mail"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-black/6 rounded-lg text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-black"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filtrer par rôle"
          className="px-4 py-3 bg-white border border-black/6 rounded-lg text-base sm:text-sm focus:outline-hidden"
        >
          <option value="">Tous les comptes</option>
          <option value="reader">Lecteurs</option>
          <option value="premium">Membres NFI+</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {!erreurListe && !loadingData && (
        <p className="text-[12px] text-gray-500">{compte(total, 'utilisateur', 'utilisateurs')}</p>
      )}

      <EtatListe
        chargement={loadingData}
        erreur={erreurListe ? typographieFr(erreurListe) : null}
        horsLigne={horsLigne}
        vide={users.length === 0}
        texteVide="Aucun utilisateur trouvé."
        onReessayer={rechargerListe}
      />

      {!loadingData && !erreurListe && users.length > 0 && (
        <>
          <ul className="bg-white rounded-xl border border-black/6 divide-y divide-black/4">
            {users.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                expanded={expandedUser === u.id}
                processing={processingUser === u.id}
                onToggle={() => setExpandedUser(expandedUser === u.id ? null : u.id)}
                onAction={(action, extra) => handleUserAction(u, action, extra)}
                confirmerSuppression={deleteConfirmUser === u.id}
                setDeleteConfirmUser={setDeleteConfirmUser}
                handleDeleteUser={handleDeleteUser}
              />
            ))}
          </ul>

          {(suite || erreurSuite) && (
            <div className="flex flex-col items-center gap-2 pt-1">
              {users.length < total && (
                <p className="text-[12px] text-gray-500">{`${compte(users.length, 'affiché', 'affichés')} sur ${new Intl.NumberFormat('fr-FR').format(total).replace(/[\u00a0 ]/g, '\u202f')}.`}</p>
              )}
              {suite && (
                <button
                  type="button"
                  onClick={chargerLaSuite}
                  disabled={chargementSuite}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-black/10 bg-white text-[13px] font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                  {chargementSuite && <Loader2 className="w-4 h-4 animate-spin" />}
                  {suite}
                </button>
              )}
              {erreurSuite && <p role="alert" className="text-[12px] text-red-700 text-center">{typographieFr(erreurSuite)}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function UserRow({ user, expanded, processing, onToggle, onAction, confirmerSuppression, setDeleteConfirmUser, handleDeleteUser }: {
  user: UserEntry;
  expanded: boolean;
  processing: boolean;
  onToggle: () => void;
  onAction: (action: string, extra?: Record<string, string>) => Promise<ResultatAction>;
  confirmerSuppression: boolean;
  setDeleteConfirmUser: (id: string | null) => void;
  handleDeleteUser: (id: string) => Promise<string | null>;
}) {
  const statut = statutDuCompte(user);

  return (
    <li>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">{user.full_name || 'Sans nom'}</p>
          <p className="text-[12px] text-gray-500 truncate">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[11px] px-2 py-0.5 rounded ${statut.badge}`}>{statut.libelle}</span>
          {user.role === 'admin' && <span className="text-[11px] px-2 py-0.5 rounded bg-red-100 text-red-700">Admin</span>}
          {user.blocked && <span className="text-[11px] px-2 py-0.5 rounded bg-red-50 text-red-700">Commentaires interdits</span>}
        </div>
        <p className="text-[12px] text-gray-500 sm:shrink-0 whitespace-nowrap">Inscrit le {dateCourte(user.created_at)}</p>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="self-start sm:self-auto text-[13px] text-gray-600 hover:text-black inline-flex items-center gap-1 min-h-11 py-1"
        >
          Gérer {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>
      {expanded && (
        <FicheUtilisateur
          user={user}
          processing={processing}
          onAction={onAction}
          confirmerSuppression={confirmerSuppression}
          setDeleteConfirmUser={setDeleteConfirmUser}
          handleDeleteUser={handleDeleteUser}
        />
      )}
    </li>
  );
}

function statutDuCompte(user: UserEntry): { libelle: string; texte: string; badge: string; fond: string } {
  if (user.subscription_status === 'active') {
    return { libelle: 'Membre NFI+', texte: 'text-emerald-700', badge: 'bg-emerald-50 text-emerald-700', fond: 'bg-emerald-50' };
  }
  if (user.subscription_status === 'expired') {
    return { libelle: 'Accès expiré', texte: 'text-amber-700', badge: 'bg-amber-50 text-amber-700', fond: 'bg-amber-50' };
  }
  return { libelle: 'Lecteur gratuit', texte: 'text-gray-600', badge: 'bg-gray-100 text-gray-600', fond: 'bg-gray-50' };
}

type Confirmation = null | 'ouvrir' | 'retirer' | 'retrograder' | 'nommerAdmin' | 'retirerAdmin';

/**
 * La fiche d'un compte. Chaque action dit ce qu'elle fait avant le clic, et
 * son échec s'affiche : avant, un refus du serveur laissait le bouton cesser
 * de tourner sans un mot (constat du 23/12/2026).
 */
export function FicheUtilisateur({ user, processing, onAction, confirmerSuppression, setDeleteConfirmUser, handleDeleteUser, maintenant }: {
  user: UserEntry;
  processing: boolean;
  onAction: (action: string, extra?: Record<string, string>) => Promise<ResultatAction>;
  confirmerSuppression: boolean;
  setDeleteConfirmUser: (id: string | null) => void;
  handleDeleteUser: (id: string) => Promise<string | null>;
  /** Pour les essais : l'instant du calcul des dates annoncées. */
  maintenant?: Date;
}) {
  const [durationMonths, setDurationMonths] = useState<string>('1');
  const [enJours, setEnJours] = useState(false);
  const [customDays, setCustomDays] = useState('');
  const [joursARetirer, setJoursARetirer] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [erreurSaisie, setErreurSaisie] = useState<string | null>(null);
  const [erreurSuppression, setErreurSuppression] = useState<string | null>(null);

  const instant = maintenant ?? new Date();
  const statut = statutDuCompte(user);
  const actif = user.subscription_status === 'active';
  const nom = user.full_name || user.email;

  // La date annoncée avant le clic est celle que le serveur enregistrera.
  const joursOfferts = enJours ? joursValides(customDays) : null;
  const ajout: Ajout | null = enJours ? (joursOfferts !== null ? { jours: joursOfferts } : null) : { mois: Number(durationMonths) };
  const periode = ajout ? periodeOfferte(user, ajout, instant) : null;

  const retirables = joursRetirables(user, instant);
  const joursRetires = joursValides(joursARetirer);
  const finRetrait = joursRetires !== null ? finApresRetrait(user, joursRetires, instant) : null;

  const lancer = async (action: string, extra: Record<string, string>, message: (r: ReponseAction) => string) => {
    setErreurAction(null);
    setSucces(null);
    const resultat = await onAction(action, extra);
    setConfirmation(null);
    if (resultat.ok) {
      setSucces(message(resultat.donnees));
      setTimeout(() => setSucces(null), 6000);
    } else {
      setErreurAction(resultat.message);
    }
  };

  const mail = (r: ReponseAction) => (r.mailEnvoye ? ' Un mail le lui annonce.' : " Le mail n’est pas parti\u00a0: prévenez-le vous-même.");

  const demanderOuverture = () => {
    setErreurAction(null);
    if (enJours && joursOfferts === null) {
      setErreurSaisie(`Indiquez un nombre de jours entre 1 et ${JOURS_MAX}.`);
      return;
    }
    setErreurSaisie(null);
    setConfirmation('ouvrir');
  };

  const ouvrir = () => {
    const extra: Record<string, string> = enJours && joursOfferts !== null
      ? { customDays: String(joursOfferts) }
      : { durationMonths };
    void lancer('activateSubscription', extra, (r) => {
      const fin = r.subscription_end ? dateDeFin(r.subscription_end) : null;
      const debut = actif ? 'L’accès NFI+ est prolongé' : 'L’accès NFI+ est ouvert';
      return `${fin ? `${debut} jusqu’au ${fin}.` : `${debut}.`}${mail(r)}`;
    });
  };

  const demanderRetrait = () => {
    setErreurAction(null);
    if (joursRetires === null || joursRetires > retirables) {
      setErreurSaisie(`Indiquez un nombre de jours entre 1 et ${retirables}.`);
      return;
    }
    setErreurSaisie(null);
    setConfirmation('retirer');
  };

  const retirer = () => {
    if (joursRetires === null) return;
    void lancer('removeDays', { days: String(joursRetires) }, (r) => {
      const fin = r.subscription_end ? dateDeFin(r.subscription_end) : null;
      return `${compte(joursRetires, 'jour a été retiré', 'jours ont été retirés')}.${fin ? ` L’accès finit désormais le ${fin}.` : ''} Aucun mail n’est parti.`;
    });
  };

  return (
    <div className="bg-gray-50/80 border-t border-black/4 px-4 py-5 space-y-4">
      {succes && (
        <p role="status" className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg text-[13px]">
          <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{typographieFr(succes)}</span>
        </p>
      )}
      {erreurAction && (
        <p role="alert" className="text-[12px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          {typographieFr(erreurAction)}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Statut, rôle, commentaires */}
        <div className="space-y-3">
          <div className={`${statut.fond} rounded-lg p-4 border border-black/4`}>
            <div className="flex items-center gap-2 mb-1">
              {actif ? <Crown className="w-4 h-4 text-amber-500" /> : <Users className="w-4 h-4 text-gray-500" />}
              <span className={`text-sm font-semibold ${statut.texte}`}>{statut.libelle}</span>
            </div>
            {actif && (
              <div className="mt-2 space-y-1 text-[12px] text-gray-600">
                {user.subscription_start && <p>Début&nbsp;: {dateDeFin(user.subscription_start)}</p>}
                {user.subscription_end && <p>Fin&nbsp;: {dateDeFin(user.subscription_end)}</p>}
              </div>
            )}
          </div>

          <div className="bg-white rounded-lg border border-black/6 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-gray-500" />
              <p className="text-[13px] font-medium">{user.role === 'admin' ? 'Ce compte est admin.' : 'Ce compte n’est pas admin.'}</p>
            </div>
            {confirmation === 'nommerAdmin' || confirmation === 'retirerAdmin' ? (
              <Confirmer
                titre={confirmation === 'nommerAdmin' ? `Nommer ${nom} admin\u202f?` : `Retirer le rôle admin de ${nom}\u202f?`}
                texte={confirmation === 'nommerAdmin'
                  ? 'Il aura accès à tout le tableau de bord.'
                  : 'Son accès NFI+ ne change pas.'}
                libelle={confirmation === 'nommerAdmin' ? 'Nommer admin' : 'Retirer le rôle'}
                processing={processing}
                onAnnuler={() => setConfirmation(null)}
                onConfirmer={() => {
                  const role = confirmation === 'nommerAdmin' ? 'admin' : 'reader';
                  void lancer('changeRole', { role }, () => (role === 'admin' ? 'Ce compte est maintenant admin.' : 'Ce compte n’est plus admin.'));
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => { setErreurAction(null); setConfirmation(user.role === 'admin' ? 'retirerAdmin' : 'nommerAdmin'); }}
                disabled={processing}
                className="text-[12px] border border-gray-200 bg-white px-3 py-1.5 rounded hover:border-gray-300 disabled:opacity-50"
              >
                {user.role === 'admin' ? 'Retirer le rôle admin' : 'Nommer admin'}
              </button>
            )}
          </div>

          <div className="bg-white rounded-lg border border-black/6 p-4 space-y-2">
            {user.blocked ? (
              <>
                <p className="text-[13px] font-medium text-red-700">Commentaires interdits</p>
                <p className="text-[12px] text-gray-600">Ce compte ne peut plus commenter ni réagir aux articles. Il garde son compte, sa lecture et son accès NFI+.</p>
                <button
                  type="button"
                  onClick={() => void lancer('unblock', {}, () => 'Ce compte peut de nouveau commenter les articles.')}
                  disabled={processing}
                  className="text-[12px] bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded hover:bg-emerald-100 transition-colors disabled:opacity-50 inline-flex items-center gap-1"
                >
                  <Unlock className="w-3 h-3" /> Autoriser à commenter
                </button>
              </>
            ) : (
              <>
                <p className="text-[12px] text-gray-600">Interdire de commenter&nbsp;: il ne pourra plus commenter ni réagir aux articles. Il garde son compte, sa lecture et son accès NFI+.</p>
                <button
                  type="button"
                  onClick={() => void lancer('block', {}, () => 'Ce compte ne peut plus commenter les articles.')}
                  disabled={processing}
                  className="text-[12px] bg-red-50 text-red-700 px-3 py-1.5 rounded hover:bg-red-100 transition-colors disabled:opacity-50 inline-flex items-center gap-1"
                >
                  <Ban className="w-3 h-3" /> Interdire de commenter
                </button>
              </>
            )}
          </div>
        </div>

        {/* Accès NFI+ */}
        <div className="bg-white rounded-lg border border-black/6 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-gray-500" />
            <p className="text-[13px] font-medium">{actif ? 'Prolonger l’accès NFI+' : 'Ouvrir un accès NFI+'}</p>
          </div>

          <div>
            <p className="text-[12px] text-gray-500 mb-1">Durée offerte</p>
            <div className="grid grid-cols-2 gap-1.5">
              {DUREES_EN_MOIS.map((mois) => (
                <button
                  key={mois}
                  type="button"
                  onClick={() => { setDurationMonths(String(mois)); setEnJours(false); setCustomDays(''); setErreurSaisie(null); }}
                  aria-pressed={!enJours && durationMonths === String(mois)}
                  className={`text-[12px] px-2 py-2 rounded border transition-colors ${
                    !enJours && durationMonths === String(mois) ? 'bg-[#111] text-white border-[#111]' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {mois}&nbsp;mois
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setEnJours(!enJours); setErreurSaisie(null); }}
              aria-pressed={enJours}
              className={`mt-1.5 text-[12px] px-2 py-2 rounded border transition-colors w-full ${
                enJours ? 'bg-[#111] text-white border-[#111]' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              Un nombre de jours
            </button>
            {enJours && (
              <label className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder={`De 1 à ${JOURS_MAX}`}
                  value={customDays}
                  onChange={(e) => { setCustomDays(e.target.value); setErreurSaisie(null); }}
                  className="flex-1 min-w-0 text-base sm:text-[13px] border border-gray-200 rounded px-2 py-1.5 bg-white focus:outline-hidden focus:ring-1 focus:ring-black"
                />
                <span className="text-[12px] text-gray-500">jours</span>
              </label>
            )}
          </div>

          <div className="bg-background rounded-lg p-3 border border-black/4">
            <div className="flex items-center gap-1.5 mb-1">
              <Calendar className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-[12px] text-gray-500">Nouvelle fin de l’accès</span>
            </div>
            <p className="text-[13px] font-medium">{periode ? dateDeFin(periode.fin) : 'Indiquez un nombre de jours.'}</p>
            {periode?.prolonge && user.subscription_end && (
              <p className="text-[11px] text-gray-500 mt-1">{`Comptée depuis la fin en cours, le ${dateDeFin(user.subscription_end)}.`}</p>
            )}
          </div>

          {confirmation === 'ouvrir' && periode ? (
            <Confirmer
              titre={`${actif ? 'Prolonger' : 'Ouvrir'} l’accès NFI+ de ${nom} jusqu’au ${dateDeFin(periode.fin)}\u202f?`}
              texte="Un mail le lui annonce."
              libelle="Confirmer"
              processing={processing}
              onAnnuler={() => setConfirmation(null)}
              onConfirmer={ouvrir}
            />
          ) : (
            <button
              type="button"
              onClick={demanderOuverture}
              disabled={processing}
              className="w-full text-[13px] bg-[#111] text-white px-4 py-2.5 rounded-lg hover:bg-[#333] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 font-medium"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              {actif ? 'Prolonger l’accès NFI+' : 'Ouvrir l’accès NFI+'}
            </button>
          )}

          {actif && retirables > 0 && (
            <div className="pt-3 border-t border-black/6 space-y-2">
              <p className="text-[13px] font-medium">Retirer des jours</p>
              <p className="text-[12px] text-gray-600">{`Remboursez des jours offerts en les retirant de cet accès. Vous pouvez en retirer au plus ${retirables}. Aucun mail ne part.`}</p>
              <label className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder={`De 1 à ${retirables}`}
                  value={joursARetirer}
                  onChange={(e) => { setJoursARetirer(e.target.value); setErreurSaisie(null); }}
                  className="flex-1 min-w-0 text-base sm:text-[13px] border border-gray-200 rounded px-2 py-1.5 bg-white focus:outline-hidden focus:ring-1 focus:ring-black"
                />
                <span className="text-[12px] text-gray-500">jours</span>
              </label>
              {confirmation === 'retirer' && joursRetires !== null && finRetrait ? (
                <Confirmer
                  titre={`Retirer ${compte(joursRetires, 'jour', 'jours')} à l’accès de ${nom}\u202f?`}
                  texte={`Il finira le ${dateDeFin(finRetrait)}. Aucun mail ne part.`}
                  libelle="Retirer"
                  danger
                  processing={processing}
                  onAnnuler={() => setConfirmation(null)}
                  onConfirmer={retirer}
                />
              ) : (
                <button
                  type="button"
                  onClick={demanderRetrait}
                  disabled={processing}
                  className="w-full text-[12px] bg-gray-100 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Retirer ces jours
                </button>
              )}
            </div>
          )}

          {erreurSaisie && <p role="alert" className="text-[12px] text-red-700">{typographieFr(erreurSaisie)}</p>}

          {actif && (
            confirmation === 'retrograder' ? (
              <Confirmer
                titre={'Rétrograder en Lecteur gratuit\u202f?'}
                texte="Il perd aussitôt l’accès NFI+. Un mail le lui annonce."
                libelle="Confirmer"
                danger
                processing={processing}
                onAnnuler={() => setConfirmation(null)}
                onConfirmer={() => void lancer('deactivateSubscription', {}, (r) => `L’accès NFI+ est coupé\u00a0: le compte passe en lecture gratuite.${mail(r)}`)}
              />
            ) : (
              <button
                type="button"
                onClick={() => { setErreurAction(null); setConfirmation('retrograder'); }}
                disabled={processing}
                className="w-full text-[12px] bg-gray-100 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                Rétrograder en Lecteur gratuit
              </button>
            )
          )}
        </div>
      </div>

      {processing && (
        <p className="flex items-center gap-2 text-[12px] text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Enregistrement…
        </p>
      )}

      {/* Suppression du compte */}
      <div className="pt-4 border-t border-red-100">
        {confirmerSuppression ? (
          <Confirmer
            titre={`Supprimer définitivement ${nom}\u202f?`}
            texte="Ses données seront supprimées, sauf ses factures, que la loi oblige à garder dix ans."
            libelle="Supprimer définitivement"
            danger
            processing={processing}
            onAnnuler={() => { setDeleteConfirmUser(null); setErreurSuppression(null); }}
            onConfirmer={async () => {
              setErreurSuppression(null);
              setErreurSuppression(await handleDeleteUser(user.id));
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setDeleteConfirmUser(user.id)}
            disabled={processing}
            className="text-[12px] text-red-600 hover:text-red-800 transition-colors inline-flex items-center gap-1"
          >
            <Ban className="w-3 h-3" /> Supprimer le compte
          </button>
        )}
        {erreurSuppression && <p role="alert" className="mt-2 text-[12px] text-red-700">{typographieFr(erreurSuppression)}</p>}
      </div>
    </div>
  );
}

/** Une confirmation dans la fiche : ce que fait l'action, puis Annuler ou la faire. */
function Confirmer({ titre, texte, libelle, danger, processing, onAnnuler, onConfirmer }: {
  titre: string;
  texte: string;
  libelle: string;
  danger?: boolean;
  processing: boolean;
  onAnnuler: () => void;
  onConfirmer: () => void;
}) {
  return (
    <div className={`${danger ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'} border rounded-lg p-3`}>
      <p className={`text-[12px] mb-1 font-medium break-words ${danger ? 'text-red-800' : 'text-gray-800'}`}>{typographieFr(titre)}</p>
      <p className={`text-[12px] mb-3 ${danger ? 'text-red-700' : 'text-gray-600'}`}>{typographieFr(texte)}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onAnnuler}
          className="flex-1 text-[12px] px-3 py-2 rounded bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={onConfirmer}
          disabled={processing}
          className={`flex-1 text-[12px] px-3 py-2 rounded text-white transition-colors disabled:opacity-50 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#111] hover:bg-[#333]'}`}
        >
          {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin inline" /> : libelle}
        </button>
      </div>
    </div>
  );
}
