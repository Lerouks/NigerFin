/**
 * Textes des e-mails transactionnels de NFI REPORT : source unique.
 *
 * Les gabarits (src/lib/email-templates.ts) et les blocs modifiables du Cockpit
 * (src/lib/emails/slots.ts) lisent ces mêmes phrases, passées par la même
 * typographie : un texte ne peut donc pas diverger entre l'envoi et l'édition.
 *
 * Règles de rédaction (Le propriétaire, 22-23/11/2026) : phrases complètes, vouvoiement,
 * aucune promesse (ni délai de réponse, ni garantie, ni fonction qui n'existe
 * pas), NFI REPORT comme seul nom public, avantages NFI+ identiques à ceux de
 * la page NFI+ (src/components/nfi-plus/offre.ts).
 */

const AVANTAGES_NFI_PLUS =
  'tout NFI+ : les articles\u00a0réservés, le Relevé\u00a0NFI en\u00a0entier, les simulateurs\u00a0avancés et les leçons\u00a0réservées';

export const TEXTES = {
  welcome_signup: {
    objet: 'Bienvenue sur NFI REPORT',
    apercu: 'Votre compte est actif. Voici par où commencer.',
    folio: 'Votre compte',
    titre: 'Bienvenue sur NFI REPORT',
    intro: 'Votre compte est actif : il vous ouvre nos articles gratuits.',
    articlesTitre: 'Les articles',
    articles: 'Ils expliquent l’économie du Niger.',
    articlesLien: 'Lire les articles',
    simulateursTitre: 'Les simulateurs',
    simulateurs: 'Ils calculent vos emprunts et vos placements.',
    simulateursLien: 'Ouvrir les simulateurs',
    premiumTitre: 'L’offre NFI+',
    premium: 'Elle ouvre les articles\u00a0réservés, le Relevé\u00a0NFI en\u00a0entier, les simulateurs\u00a0avancés et les leçons\u00a0réservées.',
    premiumLien: 'Découvrir NFI+',
    bouton: 'Lire les derniers articles',
    salut: 'Bonne lecture,',
    raison: 'Vous recevez ce message parce que vous avez créé un compte sur nfireport.com.',
  },
  newsletter_welcome: {
    objet: 'Bienvenue au Relevé NFI, la newsletter de NFI REPORT',
    apercu: 'Votre inscription est confirmée.',
    folio: 'Le Relevé NFI',
    titre: 'Merci pour votre inscription',
    intro: 'Votre adresse est bien inscrite au Relevé NFI, la newsletter de NFI REPORT consacrée à l’économie et à la finance du Niger.',
    articles: 'Nos derniers articles sont déjà en ligne, si vous voulez commencer tout de suite.',
    bouton: 'Lire les derniers articles',
    premiumTitre: 'Le Relevé NFI en entier',
    premium: 'Les membres NFI+ reçoivent le Relevé NFI en\u00a0entier. Ils ont aussi accès aux articles\u00a0réservés, aux simulateurs\u00a0avancés et aux leçons\u00a0réservées.',
    premiumLien: 'Découvrir NFI+',
    raison: 'Vous recevez ce message parce que cette adresse vient d’être inscrite au Relevé NFI, la newsletter de NFI REPORT.',
    desabonner: 'Se désabonner du Relevé NFI',
  },
  contact_confirmation: {
    objet: 'Nous avons bien reçu votre message',
    apercu: 'Votre message est bien arrivé à l’équipe de NFI REPORT.',
    folio: 'Contact',
    titre: 'Message bien reçu',
    recu: 'Merci de nous avoir écrit. Votre message est bien arrivé à l’équipe de NFI REPORT.',
    complement: 'Pour ajouter une précision à votre demande, répondez simplement à ce message.',
    bouton: 'Lire nos derniers articles',
    raison: 'Vous recevez ce message parce que vous avez écrit à NFI REPORT depuis le formulaire de contact du site.',
  },
  contact_notification: {
    apercu: 'Un visiteur a écrit depuis le formulaire de contact du site.',
    folio: 'Contact, message reçu',
    titre: 'Nouveau message de contact',
    bouton: 'Répondre',
    raison: 'Message reçu par le formulaire de contact de nfireport.com.',
  },
  // Bienvenue Premium, envoyée à la validation du paiement : lettre de la
  // rédaction (maquette A, choisie le 30/11/2026). Les avantages reprennent
  // PRICING_HIGHLIGHTS de la page des offres ; aucun rythme de newsletter promis.
  payment_confirmation: {
    objet: 'Paiement reçu : votre accès NFI+ est ouvert',
    apercu: 'Votre accès NFI+ est ouvert dès maintenant.',
    folio: 'NFI+',
    titre: 'Votre accès NFI+ est ouvert',
    valide: 'Nous avons bien reçu votre paiement : votre accès NFI+ est ouvert dès maintenant.',
    facture: 'Vous allez recevoir votre facture certifiée par mail.',
    ouvreTitre: 'Ce que votre accès vous ouvre',
    articlesTitre: 'Les articles réservés',
    // Les mêmes mots que la page NFI+ (OUVRE de offre.ts) : « en entier »
    // (23/12/2026), et « Le Relevé NFI », le nom de la newsletter (24/12/2026).
    articles: 'Nos analyses de l’économie du Niger, en entier.',
    newsletterTitre: 'Le Relevé NFI en entier',
    newsletter: 'Vous le recevez complet, là\u00a0où un compte\u00a0gratuit n’en lit que le début.',
    simulateursTitre: 'Les simulateurs avancés',
    simulateurs: 'Salaire net, intérêts composés et budget familial : chaque résultat se télécharge en PDF, même dans un simulateur gratuit.',
    simulateursLien: 'Ouvrir les simulateurs',
    coursTitre: 'Les leçons réservées',
    cours: 'Toutes les leçons d’éducation financière publiées sur le site.',
    coursLien: 'Commencer une leçon',
    bouton: 'Lire les articles',
    salut: 'Bonne lecture,',
    signataire: 'L’équipe NFI REPORT',
    raison: 'Vous recevez ce message parce qu’un paiement NFI+ vient d’être reçu sur votre compte NFI REPORT.',
  },
  payment_rejection: {
    objet: 'Votre paiement n’a pas pu être validé',
    apercu: 'Votre accès NFI+ n’a pas été activé.',
    folio: 'NFI+',
    titre: 'Paiement non validé',
    echec: 'Nous n’avons pas pu valider votre paiement, et votre accès NFI+ n’a donc pas été activé.',
    erreur: 'Si vous pensez qu’il s’agit d’une erreur, vous pouvez refaire une demande, ou répondre à ce message pour nous expliquer ce qui s’est passé.',
    bouton: 'Refaire une demande',
    raison: 'Vous recevez ce message parce qu’une demande de paiement a été faite depuis votre compte NFI REPORT.',
  },
  subscription_expiration_warning: {
    objet7: 'Votre accès NFI+ prend fin dans 7 jours',
    objet3: 'Votre accès NFI+ prend fin dans 3 jours',
    objet0: 'Votre accès NFI+ prend fin aujourd’hui',
    objet0Fini: 'Votre accès NFI+ a pris fin aujourd’hui',
    apercu: 'Prolongez-le pour continuer sans interruption.',
    apercuFini: 'Vous pouvez retrouver votre accès NFI+ quand vous le souhaitez.',
    folio: 'NFI+',
    titre: 'Votre accès NFI+ arrive à sa fin',
    titreFini: 'Votre accès NFI+ a pris fin',
    apres: 'Après cette date, votre compte reviendra en lecture gratuite.',
    apresAujourdhui: 'Après cette heure, votre compte reviendra en lecture gratuite.',
    prolonger: 'Pour continuer sans interruption, prolongez votre accès : la durée choisie s’ajoute à la fin de votre accès en cours, sans perdre un seul jour.',
    gratuit: 'Votre compte est revenu en lecture gratuite.',
    reprendre: 'Pour retrouver votre accès NFI+, choisissez la durée qui vous convient : 1 mois, 3 mois ou 1 an.',
    bouton: 'Prolonger mon accès',
    boutonFini: 'Retrouver mon accès',
    raison: 'Vous recevez ce message parce que votre accès NFI+ arrive à sa fin.',
    raisonFini: 'Vous recevez ce message parce que votre accès NFI+ a pris fin aujourd’hui.',
  },
  subscription_expired: {
    objet: 'Votre accès NFI+ a pris fin',
    apercu: 'Vous pouvez retrouver votre accès NFI+ quand vous le souhaitez.',
    folio: 'NFI+',
    titre: 'Votre accès NFI+ a pris fin',
    gratuit: 'Votre compte est revenu en lecture gratuite.',
    reprendre: 'Pour retrouver votre accès NFI+, choisissez la durée qui vous convient : 1 mois, 3 mois ou 1 an.',
    bouton: 'Retrouver mon accès',
    raison: 'Vous recevez ce message parce que votre accès NFI+ a pris fin il y a trois jours.',
  },
  admin_premium_granted: {
    objet: 'Votre accès NFI+ est ouvert',
    apercu: 'L’équipe de NFI REPORT vient de l’activer.',
    folio: 'NFI+',
    titre: 'Votre accès NFI+ est ouvert',
    active: 'L’équipe de NFI REPORT vient d’activer votre accès NFI+.',
    acces: `Vous avez maintenant accès à ${AVANTAGES_NFI_PLUS}.`,
    bouton: 'Accéder à mon compte',
    raison: 'Vous recevez ce message parce qu’un accès NFI+ vient d’être ouvert sur votre compte.',
  },
  admin_downgrade_to_free: {
    objet: 'Votre compte est passé en lecture gratuite',
    apercu: 'Votre accès NFI+ a été retiré.',
    folio: 'Votre compte',
    titre: 'Votre compte est passé en lecture gratuite',
    retire: 'Votre accès NFI+ a été retiré, avec effet immédiat.',
    effet: 'Vous gardez l’accès à tous nos articles gratuits.',
    retour: 'Vous pouvez retrouver l’accès NFI+ à tout\u00a0moment depuis la page des tarifs.',
    bouton: 'Voir les tarifs',
    raison: 'Vous recevez ce message parce que le statut de votre compte NFI REPORT a changé.',
  },
  password_changed: {
    objet: 'Votre mot de passe a été modifié',
    apercu: 'Si c’était bien vous, vous n’avez rien à faire.',
    folio: 'Votre compte',
    titre: 'Mot de passe modifié',
    modifie: 'Le mot de passe de votre compte NFI REPORT vient d’être modifié.',
    vous: 'Si c’était bien vous, vous n’avez rien à faire.',
    pasVous: 'Si ce n’est pas vous, choisissez tout de suite un nouveau mot de passe avec “Mot de passe oublié” sur la page de connexion.',
    prevenir: 'Prévenez-nous ensuite en répondant à ce message.',
    bouton: 'Ouvrir la page de connexion',
    raison: 'Vous recevez ce message parce que votre mot de passe a été modifié.',
  },
  password_created: {
    objet: 'Un mot de passe a été ajouté à votre compte',
    apercu: 'Si c’était bien vous, vous n’avez rien à faire.',
    folio: 'Votre compte',
    titre: 'Mot de passe ajouté',
    ajoute: 'Un mot de passe vient d’être ajouté à votre compte NFI REPORT : vous pouvez désormais vous connecter avec votre adresse e‑mail et ce mot de passe, en plus de Google.',
    raison: 'Vous recevez ce message parce qu’un mot de passe a été ajouté à votre compte.',
  },
  account_deleted: {
    objet: 'Votre compte NFI REPORT a été supprimé',
    apercu: 'La suppression de votre compte est terminée.',
    folio: 'Votre compte',
    titre: 'Compte supprimé',
    supprime: 'Votre compte NFI REPORT a été supprimé définitivement, avec les données qui y étaient rattachées.',
    supprimeFactures: 'Votre compte NFI REPORT a été supprimé définitivement, avec les données qui y étaient rattachées, sauf vos factures : la loi nous oblige à les garder dix ans.',
    adresse: 'Adresse du compte',
    pasVous: 'Si vous n’avez pas demandé cette suppression, répondez à ce message pour nous prévenir.',
    raison: 'Vous recevez ce message parce que votre compte NFI REPORT vient d’être supprimé.',
  },
  waitlist_confirmation: {
    objet: 'C’est noté : nous vous préviendrons de l’ouverture',
    apercu: 'Votre adresse est bien inscrite sur la liste d’attente de NFI REPORT.',
    folio: 'Liste d’attente',
    titre: 'C’est noté',
    inscrit: 'Votre adresse est bien inscrite sur la liste d’attente de NFI REPORT, le média de l’économie et de la finance du Niger.',
    suite: 'Nous vous écrirons à l’approche de l’ouverture du site, puis le jour même, et votre adresse ne sert qu’à cela.',
    contacts: 'Pour que nos messages ne se perdent pas dans les indésirables, ajoutez notre adresse à vos contacts.',
    attenteTitre: 'En attendant l’ouverture',
    attente: 'Suivez l’actualité économique du Niger sur nos réseaux.',
    attenteAvecChaine: 'Suivez l’actualité économique du Niger sur notre chaîne WhatsApp et sur nos réseaux.',
    whatsapp: 'Rejoindre la chaîne WhatsApp',
    partage: 'Si un proche s’intéresse à l’économie du Niger, vous pouvez lui envoyer la page d’attente.',
    partageLien: 'Partager sur WhatsApp',
    partageMessage: 'NFI REPORT, le média de l’économie et de la finance du Niger, ouvre bientôt son site. Inscrivez-vous pour être prévenu : https://nfireport.com',
    raison: 'Vous recevez ce message parce que cette adresse vient d’être inscrite sur la liste d’attente de NFI REPORT.',
  },
  invoice: {
    objet: 'Votre facture certifiée NFI+',
    apercu: 'Votre facture certifiée est jointe à ce message.',
    folio: 'Facture certifiée',
    titre: 'Votre facture certifiée',
    intro: 'Voici la facture certifiée de votre paiement NFI+. Elle est jointe à ce message au format PDF, et vous la retrouvez aussi dans votre compte.',
    bouton: 'Télécharger la facture',
    toutes: 'Voir toutes mes factures',
    conservation: 'Cette facture est un document comptable : conservez-la avec vos pièces.',
    raison: 'Vous recevez ce message parce qu’un paiement NFI+ a été reçu sur votre compte NFI REPORT.',
  },
} as const;

/**
 * Durée lisible d'une formule Premium (1 mois, 3 mois, 6 mois, 1 an). Le
 * paiement écrit « yearly » (src/config/pricing.ts) : sans ce cas, un abonné
 * d'un an lisait « Premium, 1 mois ». « annual » et « semi_annual » restent lus
 * pour d'anciennes lignes.
 */
export function dureeFormule(cycle: string): string {
  switch (cycle) {
    case 'quarterly': return '3 mois';
    case 'semi_annual': return '6 mois';
    case 'yearly':
    case 'annual': return '1 an';
    default: return '1 mois';
  }
}

/** « mensuel », « trimestriel », « semestriel » ou « annuel » : la formule écrite sur la facture. */
export function libelleFormule(cycle: string | undefined): string {
  switch (cycle) {
    case 'quarterly': return 'trimestriel';
    case 'semi_annual': return 'semestriel';
    case 'yearly':
    case 'annual': return 'annuel';
    default: return 'mensuel';
  }
}
