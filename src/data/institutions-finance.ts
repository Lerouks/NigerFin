/**
 * Les neuf institutions de la carte « Le système financier de l'UEMOA », puis
 * ses trois partenaires internationaux (FMI, Banque mondiale, BAD : choix du
 * propriétaire, 03/12/2026, « Oui, groupe à part », sans BIDC, banque de l'AES ni
 * Banque islamique de développement ; textes à valider par lui), dans
 * la page Apprendre sous les cours depuis le 03/12/2026 (/apprendre#institutions ;
 * avant, dans la page Finance), dans l'ordre de la grille de logos
 * (carte blanche depuis le 02/12/2026, choix du propriétaire : « B · Logos avec
 * rôle » ; avant, une carte noire, choisie le 26/11/2026).
 *
 * Les textes sont ceux de la page vérifiée le 25/11/2026 (sites des
 * institutions) ; quelques phrases ont été retournées le 26/11/2026, sans en
 * changer le sens, pour qu'aucune ne finisse sur deux ou trois mots seuls de
 * 320 à 1 440 px dans la nouvelle mise en page. Les chiffres ne vivent pas ici : la page les lit chaque jour
 * (BCEAO, relevé de la BRVM) ou les prend à l'INS, et ne montre rien d'incertain
 * ni d'antérieur à 2025 (règle du propriétaire, 26/11/2026).
 *
 * Aucune fiche ne porte de chiffre ni de fait daté, rien qu'il faudrait tenir
 * à jour (règle du propriétaire, 04/12/2026) : les chiffres de 2025 et 2026 du FMI,
 * de la Banque mondiale et de la BAD, ajoutés le 03/12/2026, ont été retirés.
 * Une fiche garde ce qui reste vrai ; un chiffre n'y entre que lu
 * automatiquement à sa source.
 *
 * Logos : fichiers des sites officiels, dans public/logos/institutions/,
 * `<id>.png` (couleurs d'origine, fond transparent). Les versions « sur noir »
 * de la carte noire ont été retirées le 02/12/2026 avec elle. Partenaires
 * (03/12/2026), rendus en PNG de 360 px de haut : sceau du FMI et logo de la
 * BAD de Wikimedia Commons (domaine public), emblème du fichier officiel de la
 * Banque mondiale.
 */

export interface InstitutionFinance {
  id: string;
  sigle: string;
  nomComplet: string;
  /** Le rôle en quelques mots, sous le sigle de la tuile. */
  role: string;
  /** Dimensions réelles du fichier de logo. */
  logo: { largeur: number; hauteur: number };
  /** Une phrase par élément : un début de phrase ne reste jamais en bout de ligne. */
  presentation: string[];
  pourVous: string[];
  site?: { libelle: string; url: string };
  lienInterne?: { libelle: string; href: string };
  /** « partenaires » : sous le titre « Les partenaires internationaux », après les neuf institutions. */
  groupe?: 'partenaires';
}

export const INSTITUTIONS_FINANCE: InstitutionFinance[] = [
  {
    id: 'bceao',
    sigle: 'BCEAO',
    nomComplet: 'Banque centrale des États de l’Afrique de l’Ouest',
    role: 'La banque centrale des huit pays',
    logo: { largeur: 810, hauteur: 360 },
    presentation: [
      'La Banque centrale des États de l’Afrique de l’Ouest émet le franc CFA et conduit la politique monétaire des huit pays de l’Union, depuis son siège de Dakar.',
    ],
    pourVous: [
      'Son taux directeur fixe le prix de l’argent que les banques empruntent auprès d’elle : quand il monte, le crédit coûte plus cher à leurs clients.',
      'Pour protéger le pouvoir d’achat, elle cherche à maintenir l’inflation entre 1 % et 3 % par an.',
      'Elle fixe les règles que suivent les banques, la microfinance et le mobile money.',
    ],
    site: { libelle: 'Le site de la BCEAO', url: 'https://www.bceao.int' },
    lienInterne: { libelle: 'Les cours du jour', href: '/bourse#cours-du-jour' },
  },
  {
    id: 'uemoa',
    sigle: 'UEMOA',
    nomComplet: 'Union économique et monétaire ouest-africaine',
    role: 'L’union économique',
    logo: { largeur: 287, hauteur: 360 },
    presentation: [
      'L’Union économique et monétaire ouest-africaine réunit le Bénin, le Burkina Faso, la Côte d’Ivoire, la Guinée-Bissau, le Mali, le Niger, le Sénégal et le Togo.',
      'Sa Commission, son organe exécutif, siège à Ouagadougou.',
    ],
    pourVous: [
      'Son union douanière supprime les droits de douane sur les produits originaires des huit pays et applique un tarif commun aux produits venus d’ailleurs.',
      'Ses règles budgétaires plafonnent le déficit public à 3 % du PIB et la dette publique à 70 % du PIB, dans chacun des huit pays.',
    ],
    site: { libelle: 'Le site de l’UEMOA', url: 'https://www.uemoa.int' },
    lienInterne: { libelle: 'Le Niger en chiffres', href: '/niger' },
  },
  {
    id: 'brvm',
    sigle: 'BRVM',
    nomComplet: 'Bourse régionale des valeurs mobilières',
    role: 'La Bourse commune',
    logo: { largeur: 521, hauteur: 267 },
    presentation: [
      'La Bourse régionale des valeurs mobilières, installée à Abidjan, est la Bourse des huit pays.',
      'Son dépositaire central, le DC/BR, conserve les titres et règle les achats et les ventes.',
    ],
    pourVous: [
      'Pour acheter une action ou une obligation, il faut ouvrir un compte titres dans une SGI, une société de gestion et d’intermédiation.',
      // La phrase sur Bank of Africa Niger est ajoutée par la page, avec le
      // nombre de sociétés cotées lu dans le dernier relevé.
    ],
    site: { libelle: 'Le site de la BRVM', url: 'https://www.brvm.org' },
    lienInterne: { libelle: 'La séance du jour', href: '/bourse#seance-brvm' },
  },
  {
    id: 'amf-umoa',
    sigle: 'AMF-UMOA',
    nomComplet: 'Autorité des marchés financiers de l’UMOA',
    role: 'Le gendarme de la Bourse',
    logo: { largeur: 375, hauteur: 98 },
    presentation: [
      'L’Autorité des marchés financiers de l’UMOA surveille le marché financier régional.',
      'Elle s’appelait auparavant le CREPMF, le Conseil régional de l’épargne publique et des marchés financiers.',
    ],
    pourVous: [
      'Elle agrée les SGI et les sociétés de gestion, qui ne peuvent pas exercer sans son autorisation.',
      'Elle contrôle les emprunts et les titres proposés au public avant leur vente.',
      'Avant de confier votre épargne à un intermédiaire, vérifiez auprès d’elle qu’il est bien agréé.',
    ],
    site: { libelle: 'Le site de l’AMF-UMOA', url: 'https://www.amf-umoa.org' },
  },
  {
    id: 'umoa-titres',
    sigle: 'UMOA-Titres',
    nomComplet: 'Agence UMOA-Titres',
    role: 'Là où les États empruntent',
    logo: { largeur: 623, hauteur: 183 },
    presentation: [
      'L’Agence UMOA-Titres, basée à Dakar, organise avec la BCEAO les emprunts des huit États sur le marché régional des titres publics.',
    ],
    pourVous: [
      'Les États y vendent des bons du Trésor à court terme et des obligations à plus long terme, aux investisseurs qui font les meilleures offres.',
      'Le Niger y emprunte souvent pour financer son budget.',
      'Un particulier peut y souscrire en passant par une banque ou par une SGI de l’Union.',
    ],
    site: { libelle: 'Le site d’UMOA-Titres', url: 'https://www.umoatitres.org' },
  },
  {
    id: 'boad',
    sigle: 'BOAD',
    nomComplet: 'Banque ouest-africaine de développement',
    role: 'La banque de développement',
    logo: { largeur: 199, hauteur: 360 },
    presentation: [
      'La Banque ouest-africaine de développement, installée à Lomé, finance des routes, de l’énergie et d’autres projets dans les huit pays.',
    ],
    pourVous: [],
    site: { libelle: 'Le site de la BOAD', url: 'https://www.boad.org' },
  },
  {
    id: 'commission-bancaire',
    sigle: 'Commission bancaire',
    nomComplet: 'Commission bancaire de l’UMOA',
    role: 'Le contrôle des banques',
    logo: { largeur: 245, hauteur: 244 },
    presentation: ['La Commission bancaire de l’UMOA contrôle les banques de l’Union et peut les sanctionner.'],
    pourVous: [],
    site: { libelle: 'Le site de la Commission bancaire', url: 'https://www.cb-umoa.org' },
  },
  {
    id: 'fgdr-umoa',
    sigle: 'FGDR-UMOA',
    nomComplet: 'Fonds de garantie des dépôts et de résolution dans l’UMOA',
    role: 'La garantie de vos dépôts',
    logo: { largeur: 900, hauteur: 342 },
    presentation: [
      'Le Fonds de garantie des dépôts et de résolution indemnise les déposants si leur banque ou leur institution de microfinance fait faillite, jusqu’à un plafond fixé par les ministres de l’Union.',
    ],
    pourVous: [],
    site: { libelle: 'Le site du FGDR-UMOA', url: 'https://www.fgd-umoa.org' },
  },
  {
    id: 'cima',
    sigle: 'CIMA',
    nomComplet: 'Conférence interafricaine des marchés d’assurances',
    role: 'Le contrôle des assurances',
    // L'emblème seul depuis le 23/12/2026 : le logo entier, avec le nom en toutes
    // lettres (869 × 118), devenait illisible à la taille d'un logo de la carte.
    logo: { largeur: 117, hauteur: 117 },
    presentation: [
      'La Conférence interafricaine des marchés d’assurances encadre les assureurs de plusieurs pays africains, dont le Niger.',
    ],
    pourVous: [],
    site: { libelle: 'Le site de la CIMA', url: 'https://cima-afrique.org' },
  },
  {
    id: 'fmi',
    sigle: 'FMI',
    nomComplet: 'Fonds monétaire international',
    role: 'L’appui aux finances de l’État',
    logo: { largeur: 360, hauteur: 360 },
    presentation: [
      'Le Fonds monétaire international, basé à Washington, prête à ses pays membres pour les aider à garder des finances solides, en échange de réformes vérifiées lors de revues régulières.',
    ],
    pourVous: [],
    site: { libelle: 'Le site du FMI', url: 'https://www.imf.org/fr/Home' },
    groupe: 'partenaires',
  },
  {
    id: 'banque-mondiale',
    sigle: 'Banque mondiale',
    nomComplet: 'Groupe de la Banque mondiale',
    role: 'Le financement du développement',
    logo: { largeur: 360, hauteur: 360 },
    presentation: [
      // « à long terme » soudé : la locution se coupait après « long » à 320, 393 et 768 px (04/12/2026).
      'La Banque mondiale, basée à Washington, finance par des dons et des prêts à long\u00a0terme des projets de développement : routes, énergie, eau, santé, agriculture.',
      'Sa filiale IFC, la Société financière internationale, finance des entreprises privées.',
    ],
    pourVous: [],
    site: { libelle: 'Le site de la Banque mondiale', url: 'https://www.banquemondiale.org/ext/fr/country/niger' },
    groupe: 'partenaires',
  },
  {
    id: 'bad',
    sigle: 'BAD',
    nomComplet: 'Banque africaine de développement',
    role: 'Le développement du continent',
    logo: { largeur: 689, hauteur: 360 },
    presentation: [
      'La Banque africaine de développement, installée à Abidjan, finance des projets dans les pays africains.',
      'Elle prête aussi par le Fonds africain de développement, son guichet de prêts à conditions très favorables.',
    ],
    pourVous: [],
    site: { libelle: 'Le site de la BAD', url: 'https://www.afdb.org/fr' },
    groupe: 'partenaires',
  },
];
