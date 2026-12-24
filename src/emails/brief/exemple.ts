/**
 * Le numéro d'exemple du Relevé NFI : le numéro complet des maquettes choisies par le propriétaire le
 * 19/12/2026 (semaine du 7 au 11 décembre 2026, faits vérifiés), sur le gabarit validé le 14/12.
 * Sert aux tests et aux aperçus locaux, jamais à un envoi. Les photos pointent vers des adresses
 * d'exemple ; celles qui ont un crédit ont aussi leur version au crédit gravé.
 */
import type { NewsletterIssue } from '../types';
import type { BriefContenu, BriefPhoto } from './types';

const NB = '\u00a0';
const PHOTO = 'https://exemple.nfireport.test/brief';
const ph = (nom: string, alt: string, credit?: string): BriefPhoto => ({
  url: `${PHOTO}/info-${nom}.jpg`,
  alt,
  ...(credit ? { credit, urlCreditGrave: `${PHOTO}/info-${nom}-credit.jpg` } : {}),
});

export const BRIEF_EXEMPLE: BriefContenu = {
  version: 1,
  citation: {
    texte: 'Le travail assidu est la mère de la chance.',
    auteur: 'Benjamin Franklin',
    commentaire: `La chance tombe rarement par hasard. Elle récompense souvent des efforts que personne n’a vus. Travailler un peu chaque jour, c’est${NB}multiplier ses rendez-vous avec la chance.`,
    portrait: { url: `${PHOTO}/franklin-une.jpg`, alt: 'Benjamin Franklin, portrait par Joseph-Siffred Duplessis' },
  },
  bonjour: `Voici le premier numéro du Relevé NFI. Chaque lundi à 8${NB}h, il vous donne l’essentiel de l’économie, du Niger à Wall Street.`,
  programme: [
    'Ce que la facture certifiée change pour les entreprises',
    'Le Mali recueille plus de 100 milliards FCFA d’engagements',
    'Le pétrole tombe à son plus bas depuis août',
  ],
  marches: {
    // Clôtures du vendredi 11/12 et variation depuis le vendredi 4/12.
    tuiles: [
      { nom: 'BRVM Composite', sous: 'Bourse d’Abidjan', valeur: '483,06', variation: -1.1197 },
      { nom: 'BOA Niger', sous: 'action, en FCFA', valeur: '4 480', variation: 1.8182 },
      { nom: 'S&P 500', sous: 'Wall Street', valeur: '7 066,17', variation: -3.1643 },
      { nom: 'Dollar', sous: 'en FCFA', valeur: '606,24', variation: -0.1756 },
      { nom: 'Or', sous: 'le gramme, en FCFA', valeur: '72 969', variation: -1.2205 },
      { nom: 'Pétrole', sous: 'le baril, en dollars', valeur: '84,77', variation: -7.4866 },
    ],
    resume: `La BRVM a reculé de 1,1${NB}% sur la semaine, et le S&P${NB}500 de 3,2${NB}%. BOA Niger a fait exception, à +1,8${NB}%. Le pétrole a chuté de 7,5${NB}%, à son plus bas niveau depuis août. Le dollar a peu bougé face au franc${NB}CFA.`,
    note: `Clôtures du vendredi${NB}11${NB}décembre et variation sur une semaine. Sources : BRVM, S&P${NB}Dow${NB}Jones${NB}Indices, BCE, COMEX et NYMEX.`,
  },
  info: {
    photo: ph('dgi', 'Le lancement de la campagne de la DGI sur la facture certifiée, le 8 décembre', 'Photo : DGI'),
    titre: 'La DGI rappelle les règles de la facture certifiée',
    parties: [
      { intertitre: 'Les faits', texte: 'Le 8 décembre, la DGI a lancé à Niamey une campagne sur la facture certifiée, obligatoire depuis septembre 2021.' },
      { intertitre: 'Ce que ça change', texte: `Une facture faite à côté, à la main par exemple, empêche l’entreprise qui achète de déduire la TVA (taxe${NB}sur${NB}la${NB}valeur${NB}ajoutée) qu’elle a payée. Elle ne peut pas non plus compter cette dépense dans ses charges.` },
      { intertitre: 'À retenir', texte: 'Une entreprise qui achète a tout intérêt à exiger une facture certifiée.' },
    ],
  },
  // Une photo par rubrique : seule la première brève de chaque rubrique en a une.
  breves: [
    {
      zone: 'niger',
      photo: ph('dargol', 'Le premier lingot d’or de la mine de Dargol', 'Image : RTN'),
      titre: 'Le Niger a une nouvelle mine d’or',
      texte: 'La mine de Dargol, à 120 kilomètres de Niamey, a produit son premier lingot le 10 décembre. L’État en détient 30 % et en attend 97 millions de dollars de recettes (chiffre du Conseil des ministres).',
    },
    {
      zone: 'niger',
      titre: 'Le gaz domestique manque par endroits',
      texte: 'Le 7 décembre, la SONIDEP a réuni ses fournisseurs de gaz en bouteille. Près de 55 000 tonnes ont été commandées au Nigeria. Un tiers seulement était arrivé au 4 décembre. Les fournisseurs disent livrer à perte, à un prix fixé pour un an, et veulent le rediscuter.',
    },
    {
      zone: 'afrique',
      photo: ph('mali', 'Le panel d’ouverture du forum Mali Kura, à Bamako, le 11 décembre', 'Photo : API-Mali'),
      titre: 'Le Mali recueille plus de 100 milliards FCFA d’engagements',
      texte: 'Le forum Mali Kura s’est achevé samedi à Bamako sur plus de 100 milliards FCFA d’engagements d’investissement et cinq conventions signées. Celles que cite l’API-Mali portent sur l’agroalimentaire, l’élevage de volailles et l’assemblage de pièces détachées automobiles. La cérémonie d’ouverture a réuni plus de 3 000 participants.',
    },
    {
      zone: 'afrique',
      titre: 'Le naira recule chaque jour face au dollar',
      texte: 'À la Banque centrale du Nigeria, le dollar est passé de 1 385 à 1 396 nairas entre le 4 et le 11 décembre. Le naira a reculé à chaque séance de la semaine. Vendredi, 100 nairas valaient 43,51 FCFA, contre 43,97 une semaine plus tôt.',
    },
    {
      zone: 'monde',
      photo: ph('fed', 'Le siège de la Réserve fédérale, à Washington', 'Photo : AgnosticPreachersKid, CC BY-SA 3.0'),
      titre: 'La Fed relève ses taux d’un quart de point',
      texte: 'Le 9 décembre, la banque centrale des États-Unis a porté son taux directeur entre 4 % et 4,25 %. La décision a été prise à l’unanimité, et la Fed juge l’inflation toujours élevée.',
    },
    {
      zone: 'monde',
      titre: 'Le pétrole tombe à son plus bas depuis août',
      texte: 'Le baril de Brent a fini la semaine à 84,77 dollars, en baisse de 7,5 %. Il a perdu 6 % le seul vendredi. Le pétrole brut a fait 93,7 % des exportations du Niger au deuxième trimestre (INS).',
    },
  ],
  agenda: [
    { jours: '16 et 17', mois: 'décembre', titre: 'La BCE fixe ses taux', texte: 'La Banque centrale européenne annonce sa décision jeudi. Le franc CFA est arrimé à l’euro : ses choix comptent aussi pour l’UEMOA.' },
    { jours: '17 et 18', mois: 'décembre', titre: 'La BRVM fête ses 30 ans', texte: 'La Bourse régionale, créée le 18 décembre 1996, célèbre son anniversaire à Abidjan, où elle remettra vendredi son Prix de la recherche.' },
  ],
  mot: {
    mot: 'Taux directeur',
    definition: 'C’est le taux auquel une banque centrale prête de l’argent aux banques. Quand il monte, emprunter coûte plus cher, aux banques puis à leurs clients, et la hausse des prix ralentit en général.',
    actualite: 'La Fed vient de relever le sien, la BCE fixe le sien jeudi. Celui de la BCEAO est resté à 3 % le 2 décembre.',
  },
};

/** Le numéro complet tel que la table newsletter_issues le range, pour les tests et les aperçus. */
export const NUMERO_EXEMPLE: NewsletterIssue & { brief: BriefContenu } = {
  number: 1,
  slug: 'brief-exemple',
  subject: 'Le Relevé NFI du 14 décembre 2026',
  preheader: 'La DGI rappelle les règles de la facture certifiée, le Mali recueille plus de 100 milliards d’engagements, le pétrole tombe à son plus bas depuis août.',
  issueDateLabel: 'Lundi 14 décembre 2026',
  editionType: 'standard',
  intro: { heading: '', paragraph: '' },
  market: { rows: [] },
  headlines: [],
  brief: BRIEF_EXEMPLE,
};
