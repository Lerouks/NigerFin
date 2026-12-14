/**
 * Le numéro d'exemple du Brief NFI : le contenu de la maquette validée par Raouf le 14/12/2026
 * (semaine du 7 au 11 décembre 2026, faits vérifiés). Sert aux tests et aux aperçus locaux,
 * jamais à un envoi. Les photos pointent vers des adresses d'exemple.
 */
import type { NewsletterIssue } from '../types';
import type { BriefContenu } from './types';

const NB = '\u00a0';
const PHOTO = 'https://exemple.nfireport.test/brief';

export const BRIEF_EXEMPLE: BriefContenu = {
  version: 1,
  citation: {
    texte: 'Le travail assidu est la mère de la chance.',
    auteur: 'Benjamin Franklin',
    // « c’est multiplier » reste ensemble : sur un petit écran la coupure tombe après la virgule.
    commentaire: `La chance tombe rarement par hasard. Elle récompense souvent des efforts que personne n’a vus. Travailler un peu chaque jour, c’est${NB}multiplier ses rendez-vous avec la chance.`,
    portrait: { url: `${PHOTO}/franklin-une.jpg`, alt: 'Benjamin Franklin, portrait par Joseph-Siffred Duplessis' },
  },
  bonjour: `Voici le premier numéro du Brief NFI. Chaque lundi à 8${NB}h, il vous donne l’essentiel de l’économie, du Niger à Wall Street.`,
  programme: ['Ce que la facture certifiée change pour les entreprises', 'Le premier lingot d’or de la mine de Dargol', 'La BRVM fête ses 30 ans'],
  marches: {
    // Clôtures du vendredi 11/12 et variation depuis le vendredi 4/12.
    tuiles: [
      { nom: 'BRVM Composite', sous: 'Bourse d’Abidjan', valeur: '483,06', variation: -1.1197 },
      { nom: 'BOA Niger', sous: 'action, en FCFA', valeur: '4 480', variation: 1.8182 },
      { nom: 'S&P 500', sous: 'Wall Street', valeur: '7 066,17', variation: -3.1643 },
      { nom: 'Dollar', sous: 'en FCFA', valeur: '606,24', variation: -0.1756 },
    ],
    resume: `La BRVM a reculé de 1,1${NB}% sur la semaine. Le S&P${NB}500 a perdu 3,2${NB}%. BOA Niger a fait${NB}exception, à +1,8${NB}%. Le dollar a peu bougé face au franc${NB}CFA.`,
    note: `Clôtures du vendredi${NB}11${NB}décembre et variation sur une semaine. Sources : BRVM, S&P Dow Jones Indices, BCE.`,
  },
  info: {
    photo: { url: `${PHOTO}/info-dgi.jpg`, alt: 'Le lancement de la campagne de la DGI sur la facture certifiée, le 8 décembre', credit: 'Photo : DGI' },
    titre: 'La DGI rappelle les règles de la facture certifiée',
    parties: [
      { intertitre: 'Les faits', texte: 'Le 8 décembre, la DGI a lancé à Niamey une campagne sur la facture certifiée, obligatoire depuis septembre 2021.' },
      { intertitre: 'Ce que ça change', texte: `Une facture faite à côté, à la main par exemple, empêche l’entreprise qui achète de déduire la TVA (taxe${NB}sur${NB}la${NB}valeur${NB}ajoutée) qu’elle a payée. Elle ne peut pas non plus compter cette dépense dans ses charges.` },
      { intertitre: 'À retenir', texte: 'Une entreprise qui achète a tout intérêt à exiger une facture certifiée.' },
    ],
  },
  breves: [
    {
      photo: { url: `${PHOTO}/info-dargol.jpg`, alt: 'Le premier lingot d’or de la mine de Dargol', credit: 'Image : RTN' },
      titre: 'Le Niger a une nouvelle mine d’or',
      texte: 'La mine de Dargol, à 120 kilomètres de Niamey, a produit son premier lingot. L’État en détient 30 % et en attend 97 millions de dollars de recettes (chiffre du Conseil des ministres).',
    },
    {
      photo: { url: `${PHOTO}/info-gaz.jpg`, alt: 'Des bouteilles de gaz dans un dépôt de la SONIHY' },
      titre: 'Le gaz domestique manque par endroits',
      texte: 'Le 7 décembre, la SONIDEP a réuni ses fournisseurs de gaz en bouteille. Près de 55 000 tonnes ont été commandées au Nigeria. Un tiers seulement était arrivé au 4 décembre. Les fournisseurs disent livrer à perte, à un prix fixé pour un an, et veulent le rediscuter.',
    },
    {
      photo: { url: `${PHOTO}/info-fed.jpg`, alt: 'Le siège de la Réserve fédérale, à Washington', credit: 'Photo : AgnosticPreachersKid, CC BY-SA 3.0' },
      titre: 'La Fed relève ses taux d’un quart de point',
      texte: 'Le 9 décembre, la banque centrale des États-Unis a porté son taux directeur entre 4 % et 4,25 %. La décision a été prise à l’unanimité, et la Fed juge l’inflation toujours élevée.',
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
  subject: 'Le Brief NFI du 14 décembre 2026',
  preheader: 'La Fed relève ses taux, Dargol sort son premier lingot d’or, la BRVM fête ses 30 ans.',
  issueDateLabel: 'Lundi 14 décembre 2026',
  editionType: 'standard',
  intro: { heading: '', paragraph: '' },
  market: { rows: [] },
  headlines: [],
  brief: BRIEF_EXEMPLE,
};
