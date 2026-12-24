/**
 * SOURCE UNIQUE DE VERITE DE LA TAXONOMIE DU SITE.
 *
 * Avant ce fichier, la meme liste de rubriques etait recopiee A LA MAIN dans six
 * endroits : Header, Footer, plan du site, sitemap, selecteur de section de
 * l'admin, et mock-data. Ils avaient deja diverge (7 entrees dans la barre, 6
 * dans SECTION_META, 6 dans l'admin, 7 dans le sitemap dont /outils mais pas
 * /premium). Ajouter ou retirer une rubrique demandait six modifications
 * coordonnees, et il suffisait d'en oublier une pour creer une incoherence
 * silencieuse. Tout se declare desormais ICI, une seule fois.
 *
 * REGLE D'OR : on renomme des LIBELLES, jamais des CHEMINS.
 * Exceptions datées, décidées par le propriétaire avant l'ouverture du site au public :
 * /apprendre (ex-/education) et /simulateurs (ex-/outils et /outil/*) le
 * 25/11/2026 ; /entreprises fondue dans /niger le 24/11/2026 ; /marches
 * supprimée et renvoyée vers /finance le 02/12/2026, puis rubrique Bourse à
 * /bourse le 04/12/2026. Les anciennes adresses renvoient vers les nouvelles
 * (next.config.js).
 * Aucune URL existante ne doit changer, aucune redirection n'est a ecrire. Les
 * `path` ci-dessous sont figes ; seuls les `label` sont du ressort editorial.
 */

/** Registre de lecture, qui separe visuellement la barre en deux blocs. */
export type NavRegister = 'comprendre' | 'agir';

export interface NavigationEntry {
  /** Cle stable utilisee en base (colonne articles.sections). Ne jamais renommer. */
  key: string;
  /** Libelle affiche. Modifiable librement, c'est un choix editorial. */
  label: string;
  /**
   * Sous-titre lecteur, affiche dans la barre desktop, le panneau mobile et en
   * tete de hub. C'est le dispositif qui rend Economie et Finance enfin
   * distinguables l'une de l'autre sans avoir a les fusionner.
   */
  subtitle?: string;
  /** URL. FIGEE : ne jamais modifier, des liens externes en dependent. */
  path: string;
  /**
   * Autres chemins sous lesquels la rubrique s'allume dans la barre : les
   * fiches /entreprises/[slug] appartiennent à la rubrique Niger.
   */
  actifSur?: string[];
  order: number;
  register: NavRegister;
  /** Presente dans la barre de navigation principale. */
  inNav: boolean;
  /** Presente dans le pied de page. */
  inFooter: boolean;
  /** Presente dans le sitemap XML et le plan du site. */
  inSitemap: boolean;
  /**
   * Assignable a un article depuis l'admin. `false` pour les hubs qui ne sont
   * pas des rubriques editoriales, comme les simulateurs.
   */
  isEditorial: boolean;
}

export const NAVIGATION: NavigationEntry[] = [
  // --- Registre « comprendre » : le contexte, ce qui se passe ---
  {
    key: 'economie',
    label: 'Économie',
    subtitle: 'Les enjeux',
    path: '/economie',
    order: 1,
    register: 'comprendre',
    inNav: true,
    inFooter: true,
    inSitemap: true,
    isEditorial: true,
  },
  {
    key: 'finance',
    label: 'Finance',
    subtitle: 'Votre argent',
    path: '/finance',
    order: 2,
    register: 'comprendre',
    inNav: true,
    inFooter: true,
    inSitemap: true,
    isEditorial: true,
  },
  {
    // Bourse, après Finance (choix du propriétaire, 04/12/2026 : « Bourse », sous-titre
    // « Les marchés », adresse /bourse). Les cours du jour, la séance de la BRVM,
    // le franc CFA, les matières premières et les Bourses du monde y sont tous
    // ouverts (maquette « S1 · Tableau de bord ») ; Finance garde ses articles.
    // La clé reste « marches » : c'est celle des articles déjà enregistrés en
    // base, que la rubrique rassemble. L'ancienne /marches, qui renvoyait vers
    // /finance depuis le 02/12/2026, renvoie vers /bourse (next.config.js).
    key: 'marches',
    label: 'Bourse',
    subtitle: 'Les marchés',
    path: '/bourse',
    order: 3,
    register: 'comprendre',
    inNav: true,
    inFooter: true,
    inSitemap: true,
    isEditorial: true,
  },

  // --- Registre « agir » : les ressources, ce qu'on en fait ---
  {
    // Entreprises sort de la barre le 24/11/2026 (décision du propriétaire), puis son
    // Atlas est fondu dans la page Niger le même jour : /entreprises renvoie
    // (301, next.config.js) vers la section « Les entreprises » de /niger. Les
    // fiches gardent leur adresse /entreprises/[slug].
    // Le 01/12/2026, le propriétaire range aussi les ARTICLES sur les entreprises dans
    // Niger : la clé reste lue en base (anciens articles), mais elle n'est plus
    // proposée dans l'admin et s'affiche partout comme Niger
    // (RUBRIQUE_DE_RANGEMENT ci-dessous, SECTION_META dans sections.ts).
    key: 'entreprises',
    label: 'Entreprises',
    path: '/entreprises',
    order: 7,
    register: 'agir',
    inNav: false,
    inFooter: false,
    inSitemap: false,
    isEditorial: false,
  },
  {
    // « Éducation » devient « Apprendre » le 24/11/2026, puis son adresse suit
    // le 25/11/2026 : /education renvoie vers /apprendre (308, next.config.js).
    // La clé reste « education » : c'est aussi la rubrique des articles.
    key: 'education',
    label: 'Apprendre',
    path: '/apprendre',
    order: 5,
    register: 'agir',
    inNav: true,
    inFooter: true,
    inSitemap: true,
    isEditorial: true,
  },
  {
    // « Outils » devient « Simulateurs » : le libellé le 24/11/2026, l'adresse le
    // 25/11/2026 (/outils renvoie vers /simulateurs, choix du propriétaire). La clé reste
    // « outils » : elle est enregistrée en base.
    // Hub de simulateurs, pas une rubrique sous laquelle classer un article :
    // isEditorial reste false, ce qui etait deja le cas de fait, mais par
    // omission silencieuse plutot que par declaration explicite.
    key: 'outils',
    label: 'Simulateurs',
    path: '/simulateurs',
    order: 6,
    register: 'agir',
    inNav: true,
    inFooter: true,
    inSitemap: true,
    isEditorial: false,
  },

  {
    // Niger revient dans la barre le 24/11/2026 (décision du propriétaire), à la place
    // d'Entreprises : une page de référence, les chiffres du pays et ses
    // entreprises. Le libellé seul, « Niger », attire le clic ; le filet qui
    // sépare les deux registres suffit à le distinguer d'Économie et Finance,
    // et tout le groupe de droite tient ainsi sur une ligne.
    key: 'niger',
    label: 'Niger',
    path: '/niger',
    actifSur: ['/entreprises'],
    order: 4,
    register: 'agir',
    inNav: true,
    inFooter: true,
    inSitemap: true,
    isEditorial: true,
  },
];

/**
 * Anciennes rubriques d'articles, rangées dans une rubrique du menu (choix du
 * propriétaire, 01/12/2026) : un article classé Entreprises est un article Niger. La
 * clé reste en base ; le site la lit avec la rubrique qui l'accueille. Les
 * articles Marchés, rangés dans Finance du 01/12 au 04/12/2026, ont depuis leur
 * propre rubrique, Bourse.
 */
export const RUBRIQUE_DE_RANGEMENT: Readonly<Record<string, string>> = {
  entreprises: 'niger',
};

/** La rubrique du menu qui accueille une clé d'article (elle-même si elle en est une). */
export function rubriqueDuMenu(cle: string): string {
  return RUBRIQUE_DE_RANGEMENT[cle] ?? cle;
}

/** Les clés d'article qu'une rubrique du menu rassemble : la sienne et celles qu'elle accueille. */
export function clesDeLaRubrique(rubrique: string): string[] {
  return [rubrique, ...Object.keys(RUBRIQUE_DE_RANGEMENT).filter((cle) => RUBRIQUE_DE_RANGEMENT[cle] === rubrique)];
}

/** La rubrique est-elle celle de la page affichée ? Son chemin ou un de ses chemins associés. */
export function estRubriqueActive(entry: Pick<NavigationEntry, 'path' | 'actifSur'>, pathname: string): boolean {
  return [entry.path, ...(entry.actifSur ?? [])].some((chemin) => pathname === chemin || pathname.startsWith(chemin + '/'));
}

/** Rubriques de la barre principale, dans l'ordre, tous registres confondus. */
export const NAV_ENTRIES = NAVIGATION.filter((e) => e.inNav).sort((a, b) => a.order - b.order);

/** Rubriques du pied de page. */
export const FOOTER_ENTRIES = NAVIGATION.filter((e) => e.inFooter).sort((a, b) => a.order - b.order);

/** Rubriques a exposer dans le sitemap XML et le plan du site. */
export const SITEMAP_ENTRIES = NAVIGATION.filter((e) => e.inSitemap).sort((a, b) => a.order - b.order);

/** Rubriques assignables a un article depuis l'admin. */
export const EDITORIAL_ENTRIES = NAVIGATION.filter((e) => e.isEditorial).sort((a, b) => a.order - b.order);

export interface NavGroup {
  register: NavRegister;
  entries: NavigationEntry[];
}

/**
 * Entrees de la barre groupees par registre, dans l'ordre d'affichage.
 * Le Header insere un filet vertical de 1 px entre deux groupes consecutifs.
 */
export const NAV_GROUPS: NavGroup[] = (['comprendre', 'agir'] as NavRegister[])
  .map((register) => ({ register, entries: NAV_ENTRIES.filter((e) => e.register === register) }))
  .filter((groupe) => groupe.entries.length > 0);

export function getNavigationEntry(key: string): NavigationEntry | undefined {
  return NAVIGATION.find((e) => e.key === key);
}

/** Un lien de la liste déroulante des Simulateurs. */
export interface LienSousMenu {
  href: string;
  label: string;
  /** Une ligne d'explication, affichée sur ordinateur. */
  detail?: string;
  /** Réservé aux membres NFI+. */
  premium?: boolean;
}

/**
 * Les six simulateurs, dans l'ordre de la liste déroulante. Leurs pages vivent
 * dans src/app/simulateurs/[slug] (calculs à ne jamais modifier) : un test vérifie que cette
 * liste reprend exactement leurs adresses et leur statut Premium.
 */
export const SIMULATEURS_MENU: LienSousMenu[] = [
  { href: '/simulateurs/salaire', label: 'Salaire net', detail: 'Du brut au net, avec la CNSS et l\u2019ITS', premium: true },
  { href: '/simulateurs/emprunt', label: 'Emprunt', detail: 'Mensualités, coût\u00a0total et intérêts' },
  { href: '/simulateurs/budget-familial', label: 'Budget familial', detail: 'Chaque poste face à son\u00a0repère', premium: true },
  { href: '/simulateurs/interets-composes', label: 'Intérêts composés', detail: 'L\u2019effet boule\u00a0de\u00a0neige de l\u2019épargne', premium: true },
  { href: '/simulateurs/interets-simples', label: 'Intérêts simples', detail: 'Placement, épargne ou crédit\u00a0court' },
  // Ce que la page affiche vraiment : PIB, croissance, inflation, dette publique (le taux de la BCEAO n'y est pas).
  { href: '/simulateurs/indices-economiques', label: 'Indices économiques', detail: 'PIB, inflation, dette\u00a0publique' },
];

