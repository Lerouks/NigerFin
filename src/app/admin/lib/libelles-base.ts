/**
 * Les valeurs de la base, traduites pour l'œil.
 *
 * La base garde ses codes (premium, verified, reader, marches…) : rien ne
 * change dans ce qui est enregistré. L'admin et ses exports Excel n'affichent
 * que ces libellés. Avant le 23/12/2026, la liste des articles montrait
 * « PREMIUM » et « MARCHES », l'écran Argent « premium · 1 mois », et les
 * exports « verified » ou « reader ».
 *
 * Une valeur inconnue s'affiche telle quelle : mieux vaut un code lisible
 * qu'une case vide qui ferait croire à une donnée absente.
 */
import { getNavigationEntry } from '@/lib/navigation';
import { PAYMENT_METHODS, type PaymentMethodId } from '@/config/pricing';

/** L'accès d'un article tel qu'on le dit au lecteur : jamais le code « premium ». */
export function libelleAcces(type: string | null | undefined): string {
  return type === 'premium' ? 'NFI+' : 'Gratuit';
}

/** Une rubrique, nommée comme dans le menu du site : marches → Bourse, outils → Simulateurs. */
export function libelleRubrique(cle: string | null | undefined): string {
  if (!cle) return '';
  return getNavigationEntry(cle)?.label ?? cle;
}

/** L'offre d'un paiement : premium → NFI+. */
export function libelleOffre(tier: string | null | undefined): string {
  if (!tier) return '';
  if (tier === 'premium') return 'NFI+';
  if (tier === 'free') return 'Gratuit';
  return tier;
}

const DUREES: Readonly<Record<string, string>> = {
  monthly: '1 mois',
  quarterly: '3 mois',
  semi_annual: '6 mois',
  yearly: '1 an',
  annual: '1 an',
};

/**
 * La durée payée : « 1 mois », « 3 mois » ou « 1 an ». Vide si la base n'en
 * dit rien ; une durée inconnue garde son code, jamais un « 1 mois » supposé.
 */
export function libelleDuree(cycle: string | null | undefined): string {
  if (!cycle) return '';
  return DUREES[cycle] ?? cycle;
}

const STATUTS_DE_PAIEMENT: Readonly<Record<string, string>> = {
  pending: 'En attente',
  verified: 'Validé',
  rejected: 'Rejeté',
  abandoned: 'Abandonné',
};

export function libelleStatutPaiement(statut: string | null | undefined): string {
  if (!statut) return '';
  return STATUTS_DE_PAIEMENT[statut] ?? statut;
}

/** Le moyen de paiement par son nom : Nita, Amana ou iPayMoney. */
export function libelleMoyenPaiement(moyen: string | null | undefined): string {
  if (!moyen) return '';
  return Object.hasOwn(PAYMENT_METHODS, moyen) ? PAYMENT_METHODS[moyen as PaymentMethodId].shortName : moyen;
}

const ROLES: Readonly<Record<string, string>> = {
  reader: 'Lecteur',
  premium: 'Membre NFI+',
  admin: 'Admin',
};

export function libelleRole(role: string | null | undefined): string {
  if (!role) return '';
  return ROLES[role] ?? role;
}

const ACCES_DU_COMPTE: Readonly<Record<string, string>> = {
  active: 'Actif',
  expired: 'Expiré',
  inactive: 'Aucun',
};

/** L'accès NFI+ d'un compte : actif, expiré, ou aucun. */
export function libelleAccesDuCompte(statut: string | null | undefined): string {
  if (!statut) return 'Aucun';
  return ACCES_DU_COMPTE[statut] ?? statut;
}

const STATUTS_D_ARTICLE: Readonly<Record<string, string>> = {
  published: 'Publié',
  draft: 'Brouillon',
  archived: 'Archivé',
};

export function libelleStatutArticle(statut: string | null | undefined): string {
  if (!statut) return '';
  return STATUTS_D_ARTICLE[statut] ?? statut;
}

const STATUTS_DE_MESSAGE: Readonly<Record<string, string>> = {
  unread: 'Non lu',
  read: 'Lu',
  replied: 'Répondu',
};

export function libelleStatutMessage(statut: string | null | undefined): string {
  if (!statut) return '';
  return STATUTS_DE_MESSAGE[statut] ?? statut;
}

const AUDIENCES_DU_RELEVE: Readonly<Record<string, string>> = {
  all: 'Tous les abonnés',
  premium: 'Membres NFI+',
  free: 'Lecteurs gratuits',
};

/** À qui part un numéro du Relevé NFI. */
export function libelleAudience(audience: string | null | undefined): string {
  if (!audience) return '';
  return AUDIENCES_DU_RELEVE[audience] ?? audience;
}

const STATUTS_DU_RELEVE: Readonly<Record<string, string>> = {
  draft: 'Brouillon',
  scheduled: 'Programmé',
  sending: 'Envoi non terminé',
  sent: 'Envoyé',
  cancelled: 'Annulé',
};

/** L'état d'un numéro du Relevé NFI, comme dans son éditeur. */
export function libelleStatutNumero(statut: string | null | undefined): string {
  if (!statut) return '';
  return STATUTS_DU_RELEVE[statut] ?? statut;
}
