/**
 * Le numéro d'exemple du Relevé NFI : celui des maquettes choisies par le propriétaire le 01/01/2027
 * (dernière semaine de 2026, faits vérifiés). Sert aux tests et aux aperçus locaux, jamais à un
 * envoi. Les photos pointent vers des adresses d'exemple ; celles qui ont un crédit ont aussi
 * leur version au crédit gravé.
 */
import type { NewsletterIssue } from '../types';
import type { BriefContenu, BriefPhoto } from './types';

const PHOTO = 'https://exemple.nfireport.test/brief';
const ph = (nom: string, alt: string, credit?: string): BriefPhoto => ({
  url: `${PHOTO}/info-${nom}.jpg`,
  alt,
  ...(credit ? { credit, urlCreditGrave: `${PHOTO}/info-${nom}-credit.jpg` } : {}),
});

export const BRIEF_EXEMPLE: BriefContenu = {
  version: 1,
  citation: {
    texte: 'Le prix d’une chose est la quantité de vie qu’il faut donner en échange.',
    auteur: 'Henry David Thoreau',
    portrait: { url: `${PHOTO}/thoreau-une.jpg`, alt: 'Henry David Thoreau, photographié en 1856' },
  },
  bonjour: 'Très bonne année 2027. Ce premier numéro explique pourquoi le Niger emprunte moins cher qu’il y a un an. Il fait ensuite le tour de la semaine, d’Agadem à Wall Street.',
  info: {
    chiffre: '6,62 %',
    unite: 'contre 9,81 %',
    lieu: 'Niger',
    date: '30 décembre',
    photo: ph('emprunt', 'Une avenue de Niamey, au crépuscule', 'Photo : Eagle Photography'),
    titre: 'Le Niger emprunte moins cher qu’il y a un an',
    graphique: {
      titre: 'Ce que coûte à l’État un emprunt sur cinq ans',
      barres: [
        { nom: 'Décembre 2025', valeur: '9,81 %' },
        { nom: 'Décembre 2026', valeur: '6,62 %' },
      ],
      note: 'Coût par an, intérêts compris. Source : UMOA-Titres.',
    },
    parties: [
      { intertitre: 'Les faits', texte: 'Le 30 décembre, l’État du Niger a emprunté 58,8 milliards FCFA. Les investisseurs installés au Niger en ont apporté 51 milliards.' },
      { intertitre: 'Ce que ça change', texte: 'Au coût de l’an dernier, l’État paierait environ 2 milliards FCFA de plus par an jusqu’en 2029 (calcul de NFI REPORT).' },
      { intertitre: 'À retenir', texte: 'Pour emprunter, l’État vend des obligations (des titres qui rapportent des intérêts et qu’il rembourse à une date fixée d’avance). Plus les investisseurs les achètent cher, moins l’emprunt coûte à l’État.' },
    ],
  },
  // Une photo par rubrique : seule la première brève de chaque rubrique en a une.
  breves: [
    {
      zone: 'niger',
      chiffre: '643',
      unite: 'milliards FCFA',
      precision: 'de budget pour 2027',
      date: '28 décembre',
      photo: ph('petrole', 'Trente-six tours de forage, image de NFI REPORT', 'Image : NFI REPORT'),
      titre: '36 nouveaux puits de pétrole à Agadem',
      texte: 'Le ministère du Pétrole a annoncé ce budget, approuvé à certaines conditions. Les nouveaux puits doivent compenser la baisse naturelle des anciens. L’objectif est de dépasser 110 000 barils par jour dès 2028.',
    },
    {
      zone: 'niger',
      chiffre: '10',
      unite: 'jours',
      precision: 'pour répondre à une réclamation',
      lieu: 'Niger et UEMOA',
      date: '1er janvier',
      titre: 'Le mobile money doit répondre plus vite',
      texte: 'Depuis le 1er janvier, MyNITA, AmanaTa et Airtel\u00a0Money ont 10 jours pour répondre à une réclamation sur un paiement, contre un mois avant. La règle vient de la Commission bancaire (l’autorité qui surveille les banques de l’UEMOA). Faire une réclamation est gratuit.',
    },
    {
      zone: 'afrique',
      chiffre: '+44,93 %',
      unite: 'en 2026',
      lieu: 'Abidjan',
      date: '31 décembre',
      photo: ph('brvm', 'Le siège de la BRVM, à Abidjan'),
      titre: 'La BRVM finit l’année en forte hausse',
      texte: '37 actions sur 48 ont monté en un an à la Bourse régionale, indique son bulletin du 31 décembre. BOA Niger, seule entreprise nigérienne cotée en actions, a pris 7,45 % à la dernière séance.',
    },
    {
      zone: 'afrique',
      chiffre: '20',
      unite: 'milliards FCFA',
      precision: 'de capital au moins par banque',
      lieu: 'UEMOA',
      date: '1er janvier',
      titre: 'Le capital minimum des banques double',
      texte: 'Le capital est l’argent que les propriétaires d’une banque y ont mis. En cas de pertes, il est touché avant l’argent des clients. Fin 2025, 4 banques sur 10 au Niger, 11 sur 14 au Burkina Faso et 12 sur 13 au Mali avaient déjà atteint ce minimum (sans les succursales étrangères).',
    },
    {
      zone: 'monde',
      chiffre: '+6,1 %',
      unite: 'en 2026',
      lieu: 'New York',
      date: '31 décembre',
      photo: ph('nyse', 'La Bourse de New York'),
      titre: 'Wall Street gagne moins qu’en 2025',
      texte: 'Le S&P 500 (l’indice de 500 grandes entreprises américaines) avait pris 16,4 % l’année d’avant. Il a reculé pendant les quatre dernières séances de décembre.',
    },
    {
      zone: 'monde',
      chiffre: '619,70',
      unite: 'FCFA',
      precision: 'pour un dollar',
      lieu: 'Devises',
      date: '31 décembre',
      titre: 'Le dollar remonte face au franc CFA',
      texte: 'Il valait 613,33 FCFA une semaine plus tôt. Quand il monte, les achats payés en dollars coûtent plus cher en FCFA. À prix égal, chaque baril exporté par le Niger rapporte aussi plus de FCFA.',
    },
  ],
  marches: {
    // Dernières clôtures de 2026 et variation sur une semaine.
    tuiles: [
      { nom: 'BRVM Composite', sous: 'Bourse d’Abidjan', valeur: '501,11', variation: 5.2841 },
      { nom: 'BOA Niger', sous: 'action, en FCFA', valeur: '5 045', variation: 12.1111 },
      { nom: 'S&P 500', sous: 'Wall Street', valeur: '7 265,61', variation: -2.2247 },
      { nom: 'Dollar', sous: 'en FCFA', valeur: '619,70', variation: 1.0392 },
      { nom: 'Or', sous: 'le gramme, en FCFA', valeur: '71 660', variation: -0.35 },
      { nom: 'Pétrole', sous: 'le baril, en dollars', valeur: '90,33', variation: -0.52 },
    ],
    resume: '',
    note: 'Clôtures du jeudi 31 décembre et variation sur une semaine. Sources : BRVM, S&P Dow Jones Indices, BCE, COMEX et NYMEX.',
  },
  agenda: [
    { jours: '6', mois: 'janvier', titre: 'L’inflation dans la zone euro', texte: 'Eurostat publie sa première estimation pour décembre. Le franc CFA est arrimé à l’euro : ce chiffre compte aussi pour l’UEMOA.' },
    { jours: '8', mois: 'janvier', titre: 'L’emploi aux États-Unis', texte: 'La Fed (la banque centrale américaine) regarde ce chiffre avant sa réunion des 26 et 27 janvier.' },
  ],
  mot: {
    mot: 'Obligation',
    definition: 'C’est un prêt découpé en parts. L’État ou une entreprise vend ces parts, verse des intérêts chaque année, puis rembourse la somme à une date fixée d’avance.',
  },
};

/** Le numéro du lundi, tel que la table newsletter_issues le range, pour les tests et les aperçus. */
export const NUMERO_EXEMPLE: NewsletterIssue & { brief: BriefContenu } = {
  number: 1,
  slug: 'brief-exemple',
  subject: 'Le Niger emprunte moins cher qu’il y a un an',
  preheader: 'La BRVM gagne 45 % en 2026, 36 nouveaux puits à Agadem et le dollar remonte face au franc CFA.',
  issueDateLabel: 'Lundi 4 janvier 2027',
  editionType: 'standard',
  intro: { heading: '', paragraph: '' },
  market: { rows: [] },
  headlines: [],
  brief: BRIEF_EXEMPLE,
};
