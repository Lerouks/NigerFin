import { resumerDependants } from '@/lib/corbeille/libelles';

/**
 * Le libellé et la couleur de chaque action du journal du cockpit. Une action
 * sans libellé s'affiche sous son nom technique (« email.transactional_edit ») :
 * le test libelles-du-journal vérifie que chaque action écrite par le code a
 * la sienne.
 */

export interface ActionDuJournal {
  libelle: string;
  couleur: string;
}

const ROUGE = 'bg-red-100 text-red-700';
const VERT = 'bg-emerald-100 text-emerald-700';
const BLEU = 'bg-blue-100 text-blue-700';
const GRIS = 'bg-gray-100 text-gray-700';
const ORANGE = 'bg-orange-100 text-orange-700';
const VIOLET = 'bg-purple-100 text-purple-700';
const AMBRE = 'bg-amber-100 text-amber-700';

export const ACTIONS_DU_JOURNAL: Readonly<Record<string, ActionDuJournal>> = {
  // Paiements et prix
  verify_payment: { libelle: 'Paiement confirmé par iPay à la demande de l’admin', couleur: VERT },
  reject_payment: { libelle: 'Paiement rejeté', couleur: ROUGE },
  ipaymoney_payment_verified: { libelle: 'Paiement iPayMoney validé', couleur: VERT },
  ipaymoney_payment_failed: { libelle: 'Paiement iPayMoney refusé', couleur: ROUGE },
  ipaymoney_underpayment: { libelle: 'Paiement iPayMoney inférieur au prix', couleur: ROUGE },
  ipaymoney_paiement_sans_compte: { libelle: 'Payé après la suppression du compte, à rembourser', couleur: ROUGE },
  facture_certifiee_deposee: { libelle: 'Facture certifiée déposée', couleur: VERT },
  facture_certifiee_remplacee: { libelle: 'Facture certifiée remplacée', couleur: ORANGE },
  jours_offerts_ajoutes: { libelle: 'Jours ajoutés à tous les accès en cours', couleur: VIOLET },
  update_price: { libelle: 'Prix modifié', couleur: AMBRE },
  // Abonnements
  activate_subscription: { libelle: 'Accès NFI+ ouvert', couleur: VIOLET },
  deactivate_subscription: { libelle: 'Accès NFI+ coupé', couleur: GRIS },
  subscription_expired: { libelle: 'Accès NFI+ expiré', couleur: ORANGE },
  // Écrite par PUT /api/admin/users, action removeDays.
  jours_acces_retires: { libelle: 'Jours retirés d’un accès NFI+', couleur: ORANGE },
  // Comptes
  change_role: { libelle: 'Rôle modifié', couleur: BLEU },
  // L'action n'interdit que de commenter et d'aimer : le compte reste ouvert.
  block_user: { libelle: 'Commentaires interdits', couleur: ROUGE },
  unblock_user: { libelle: 'Commentaires autorisés', couleur: VERT },
  delete_user: { libelle: 'Utilisateur supprimé', couleur: ROUGE },
  password_created: { libelle: 'Mot de passe créé', couleur: VERT },
  password_changed: { libelle: 'Mot de passe changé', couleur: VERT },
  password_create_failed: { libelle: 'Mot de passe non créé', couleur: ROUGE },
  password_change_failed: { libelle: 'Mot de passe non changé', couleur: ROUGE },
  password_change_wrong_current: { libelle: 'Ancien mot de passe faux', couleur: ORANGE },
  password_change_rate_limited: { libelle: 'Trop d’essais de mot de passe', couleur: ORANGE },
  password_reset_done: { libelle: 'Mot de passe réinitialisé', couleur: VERT },
  email_change_requested: { libelle: 'Changement d’adresse demandé', couleur: BLEU },
  email_change_wrong_password: { libelle: 'Changement d’adresse refusé (mot de passe faux)', couleur: ORANGE },
  account_delete_wrong_password: { libelle: 'Suppression refusée (mot de passe faux)', couleur: ORANGE },
  // Messages et commentaires
  update_message_status: { libelle: 'Statut du message modifié', couleur: GRIS },
  delete_message: { libelle: 'Message supprimé', couleur: ROUGE },
  delete_comment: { libelle: 'Commentaire supprimé', couleur: ROUGE },
  // Mails et Relevé NFI
  'email.transactional_edit': { libelle: 'Mail automatique modifié', couleur: AMBRE },
  'email.transactional_test': { libelle: 'Mail d’essai envoyé', couleur: BLEU },
  'email.transactional_resend': { libelle: 'Mail renvoyé', couleur: BLEU },
  'newsletter.send': { libelle: 'Numéro du Relevé NFI envoyé', couleur: BLEU },
  'newsletter.test': { libelle: 'Essai du Relevé NFI envoyé', couleur: BLEU },
  'newsletter.unsubscribe': { libelle: 'Abonné désinscrit', couleur: GRIS },
  // Exports et corbeille
  export_csv: { libelle: 'Export CSV', couleur: BLEU },
  export_xlsx: { libelle: 'Export Excel', couleur: BLEU },
  'corbeille.mise': { libelle: 'Mis à la corbeille', couleur: GRIS },
  'corbeille.restauration': { libelle: 'Restauré', couleur: VERT },
  'corbeille.suppression_definitive': { libelle: 'Supprimé définitivement', couleur: ROUGE },
};

/** Libellé et couleur d'une action ; une action inconnue garde son nom technique. */
export function actionDuJournal(action: string): ActionDuJournal {
  return ACTIONS_DU_JOURNAL[action] ?? { libelle: action, couleur: 'bg-gray-100 text-gray-600' };
}

/**
 * Le nom en français de ce sur quoi porte une action (colonne « Type »). Les
 * tables de la corbeille y sont toutes : le test libelles-du-journal le vérifie.
 */
export const TYPES_DU_JOURNAL: Readonly<Record<string, string>> = {
  user: 'Compte',
  users: 'Comptes',
  payment: 'Paiement',
  payment_request: 'Paiement',
  payments: 'Paiements',
  subscription: 'Accès NFI+',
  pricing: 'Tarifs',
  email: 'Mail',
  newsletter: 'Relevé NFI',
  newsletter_subscribers: 'Abonnés au Relevé NFI',
  subscribers: 'Abonnés au Relevé NFI',
  newsletter_issues: 'Numéro du Relevé NFI',
  message: 'Message',
  messages: 'Messages',
  comment: 'Commentaire',
  stats: 'Statistiques',
  cron: 'Tâche planifiée',
  article: 'Article',
  articles: 'Article',
  education: 'Apprendre',
  education_lessons: 'Leçon',
  education_categories: 'Catégorie d’Apprendre',
  enterprise: 'Fiche entreprise',
  strategic_enterprises: 'Fiche entreprise',
  legal_sections: 'Page légale',
  market_data: 'Donnée de marché',
  niger_presentation: 'Page Niger',
  site_features: 'Visibilité du site',
  flash_banner: 'Flash info',
};

/** Le nom en français d'un type ; un type inconnu garde son nom technique. */
export function typeDuJournal(type: string): string {
  return TYPES_DU_JOURNAL[type] ?? type;
}

const ouiNon = (v: unknown) => (v === true ? 'oui' : 'non');
const jour = (v: unknown) => {
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('fr-FR', { timeZone: 'Africa/Niamey', day: 'numeric', month: 'long', year: 'numeric' });
};
const nombre = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : String(v));
const montant = (v: unknown) => `${nombre(v)}\u00a0FCFA`;
const parmi = (noms: Readonly<Record<string, string>>) => (v: unknown) => noms[String(v)] ?? String(v);
const DUREES = { monthly: '1 mois', quarterly: '3 mois', yearly: '1 an' };
const STATUTS = { unread: 'non lu', read: 'lu', replied: 'répondu', pending: 'en attente', verified: 'validé', rejected: 'refusé', failed: 'échoué', expired: 'expiré', cancelled: 'annulé' };

/**
 * Le nom en français de chaque information qu'une action écrit au journal, et sa
 * mise en forme. `null` : un identifiant interne, utile à la base mais pas à lire.
 * Avant le 29/12/2026, la colonne « Détails » montrait le code brut
 * (« {"newRole":"premium"} »). Le test libelles-du-journal vérifie que chaque
 * information écrite par le code est ici.
 */
export const DETAILS_DU_JOURNAL: Readonly<Record<string, { nom: string; lire?: (valeur: unknown) => string } | null>> = {
  titre: { nom: 'Titre' },
  userName: { nom: 'Nom' },
  name: { nom: 'Nom' },
  userEmail: { nom: 'Mail' },
  email: { nom: 'Mail' },
  to: { nom: 'Envoyé à' },
  newRole: { nom: 'Nouveau rôle', lire: parmi({ reader: 'lecteur gratuit', premium: 'membre NFI+', admin: 'administration' }) },
  tier: { nom: 'Accès', lire: parmi({ premium: 'NFI+' }) },
  duration: { nom: 'Durée' },
  billingCycle: { nom: 'Durée', lire: parmi(DUREES) },
  billing_cycle: { nom: 'Durée', lire: parmi(DUREES) },
  startDate: { nom: 'Début', lire: jour },
  endDate: { nom: 'Fin', lire: jour },
  expiresAt: { nom: 'Fin', lire: jour },
  expiredAt: { nom: 'Fin', lire: jour },
  ancienneFin: { nom: 'Ancienne fin', lire: jour },
  nouvelleFin: { nom: 'Nouvelle fin', lire: jour },
  prolonge: { nom: 'Accès prolongé', lire: ouiNon },
  jours: { nom: 'Jours', lire: nombre },
  comptes: { nom: 'Comptes', lire: nombre },
  amount: { nom: 'Montant', lire: montant },
  paid: { nom: 'Payé', lire: montant },
  expected: { nom: 'Attendu', lire: montant },
  payment_method: { nom: 'Moyen', lire: parmi({ ipaymoney: 'iPayMoney' }) },
  ipaymoney_ref: { nom: 'Référence iPay' },
  ipay_reference: { nom: 'Référence iPay' },
  external_reference: { nom: 'Référence NFI' },
  statut_precedent: { nom: 'Statut d’avant', lire: parmi(STATUTS) },
  status: { nom: 'Statut', lire: parmi(STATUTS) },
  reason: { nom: 'Motif' },
  motif: { nom: 'Motif' },
  decision: { nom: 'Décidé le' },
  error: { nom: 'Erreur' },
  par: { nom: 'Par', lire: parmi({ 'tache-de-nuit': 'la tâche de nuit' }) },
  action: { nom: 'Cause' },
  content: { nom: 'Texte' },
  commentaires: { nom: 'Commentaires', lire: nombre },
  jaime: { nom: 'J’aime', lire: nombre },
  dependants: { nom: 'Avec', lire: (v) => resumerDependants(v as Record<string, unknown>) ?? '' },
  subjectChanged: { nom: 'Objet modifié', lire: ouiNon },
  blocks: { nom: 'Textes modifiés' },
  recipientsCount: { nom: 'Destinataires', lire: nombre },
  refuses: { nom: 'Refusés', lire: nombre },
  rowCount: { nom: 'Lignes', lire: nombre },
  truncated: { nom: 'Liste coupée', lire: ouiNon },
  idCorbeille: null,
  articleId: null,
  userId: null,
  user_id: null,
  target_user_id: null,
};

/** Une valeur sans mise en forme prévue : texte tel quel, liste en clair. */
function valeurLisible(valeur: unknown): string {
  if (Array.isArray(valeur)) return valeur.map(valeurLisible).join(', ');
  return typeof valeur === 'object' ? JSON.stringify(valeur) : String(valeur);
}

/**
 * Les détails d'une action, en français (« Nom : Aïcha Moussa · Fin : 18 juin 2026 »).
 * Une information vide ou interne ne s'affiche pas, deux informations identiques
 * (la durée, écrite de deux façons) une seule fois ; une information inconnue
 * garde son nom technique.
 */
export function detailsDuJournal(details: Record<string, unknown> | null | undefined): string {
  const lignes = new Set<string>();
  for (const [cle, valeur] of Object.entries(details ?? {})) {
    const connu = DETAILS_DU_JOURNAL[cle];
    if (connu === null || valeur === null || valeur === undefined || valeur === '') continue;
    const texte = connu?.lire ? connu.lire(valeur) : valeurLisible(valeur);
    if (texte) lignes.add(`${connu?.nom ?? cle}\u00a0: ${texte}`);
  }
  return [...lignes].join(' · ');
}

/**
 * Ajoute une page plus ancienne du journal à ce qui est déjà affiché. Si des
 * actions sont arrivées entre-temps, les pages ont glissé d'autant : une ligne
 * déjà affichée peut revenir, et elle n'est gardée qu'une fois.
 */
export function ajouterLaSuite<T extends { id: string }>(affichees: readonly T[], suite: readonly T[]): T[] {
  const vues = new Set(affichees.map((ligne) => ligne.id));
  return [...affichees, ...suite.filter((ligne) => !vues.has(ligne.id))];
}
