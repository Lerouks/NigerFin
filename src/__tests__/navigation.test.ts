import { describe, it, expect } from 'vitest';
import {
  NAVIGATION,
  NAV_ENTRIES,
  NAV_GROUPS,
  FOOTER_ENTRIES,
  SITEMAP_ENTRIES,
  EDITORIAL_ENTRIES,
  SIMULATEURS_MENU,
  RUBRIQUE_DE_RANGEMENT,
  clesDeLaRubrique,
  rubriqueDuMenu,
} from '@/lib/navigation';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECTION_META, etiquettesDeRubriques } from '@/lib/sections';

/**
 * TAXONOMIE DE NAVIGATION
 *
 * La meme liste de rubriques etait recopiee a la main dans six fichiers, qui
 * avaient deja diverge : 7 entrees dans la barre, 6 dans SECTION_META, 6 dans le
 * selecteur admin, 7 dans le sitemap dont /outils mais pas /premium. Aucun test
 * ne protegeait cette coherence.
 */

describe('Regle d\'or : on renomme des LIBELLES, jamais des CHEMINS', () => {
  // Ce test est un CONTRAT. Si une modification le fait echouer, c'est qu'elle
  // casse des URL publiques, des liens externes et le referencement. La bonne
  // reaction est de revenir en arriere, pas de mettre a jour cette liste.
  // Seule exception, voulue et datée : le 25/11/2026, avant l'ouverture du
  // site au public (aucune page indexée, aucun lien extérieur), « Apprendre »
  // a pris son adresse /apprendre. L'ancienne /education et ses sous-pages
  // renvoient vers la nouvelle (308, next.config.js), et ce contrat repart de là.
  // Deuxième exception, le même jour et pour la même raison : « Simulateurs »
  // prend /simulateurs, et chaque simulateur une adresse courte
  // (/simulateurs/salaire…) ; /outils et /outil/* renvoient vers les nouvelles.
  const CHEMINS_FIGES = [
    '/apprendre',
    '/economie',
    '/entreprises',
    '/finance',
    '/marches',
    '/niger',
    '/simulateurs',
  ];

  it('l\'ensemble des chemins declares est exactement celui d\'origine', () => {
    expect(NAVIGATION.map((e) => e.path).sort()).toEqual(CHEMINS_FIGES);
  });

  it('chaque cle de section conserve son chemin d\'origine', () => {
    const attendu: Record<string, string> = {
      economie: '/economie',
      finance: '/finance',
      marches: '/marches',
      entreprises: '/entreprises',
      niger: '/niger',
      education: '/apprendre',
      outils: '/simulateurs',
    };
    for (const [cle, chemin] of Object.entries(attendu)) {
      expect(NAVIGATION.find((e) => e.key === cle)?.path).toBe(chemin);
    }
  });
});

describe('Barre de navigation cible : cinq entrees, deux registres', () => {
  it('expose exactement les cinq rubriques voulues, dans l\'ordre', () => {
    expect(NAV_ENTRIES.map((e) => e.label)).toEqual([
      'Économie',
      'Finance',
      'Niger',
      'Apprendre',
      'Simulateurs',
    ]);
  });

  it('« Apprendre » vit à /apprendre, « Simulateurs » à /simulateurs', () => {
    expect(NAV_ENTRIES.find((e) => e.label === 'Apprendre')?.path).toBe('/apprendre');
    expect(NAV_ENTRIES.find((e) => e.label === 'Simulateurs')?.path).toBe('/simulateurs');
  });

  it('les sous-titres choisis par Raouf le 24/11/2026 disent ce que contient chaque rubrique', () => {
    expect(NAVIGATION.find((e) => e.key === 'economie')?.subtitle).toBe('Les enjeux');
    expect(NAVIGATION.find((e) => e.key === 'finance')?.subtitle).toBe('Votre argent');
    // Niger, Apprendre et Simulateurs tiennent sur une ligne, sans sous-titre.
    expect(NAVIGATION.find((e) => e.key === 'niger')?.subtitle).toBeUndefined();
  });

  it('aucun sous-titre ne répète le mot « Niger », déjà libellé de rubrique', () => {
    for (const entry of NAV_ENTRIES) {
      expect(entry.subtitle ?? '').not.toMatch(/Niger/);
    }
  });

  it('les entrees se repartissent en deux registres, separes par un filet', () => {
    expect(NAV_GROUPS).toHaveLength(2);
    expect(NAV_GROUPS[0]!.entries.map((e) => e.key)).toEqual(['economie', 'finance']);
    expect(NAV_GROUPS[1]!.entries.map((e) => e.key)).toEqual([
      'niger',
      'education',
      'outils',
    ]);
  });
});

describe('Marchés et Entreprises hors de la barre, Niger dedans (24/11/2026)', () => {
  it('Marchés et Entreprises ne figurent pas dans la barre principale, Niger si', () => {
    expect(NAV_ENTRIES.map((e) => e.key)).not.toContain('marches');
    expect(NAV_ENTRIES.map((e) => e.key)).not.toContain('entreprises');
    expect(NAV_ENTRIES.map((e) => e.key)).toContain('niger');
  });

  it('Niger reste dans le pied de page ; Marchés en sort avec sa page (02/12/2026)', () => {
    expect(FOOTER_ENTRIES.map((e) => e.key)).not.toContain('marches');
    expect(FOOTER_ENTRIES.map((e) => e.key)).toContain('niger');
  });

  it('Niger reste indexé dans le sitemap et le plan du site ; /marches n\'y est plus', () => {
    expect(SITEMAP_ENTRIES.map((e) => e.path)).not.toContain('/marches');
    expect(SITEMAP_ENTRIES.map((e) => e.path)).toContain('/niger');
  });

  it('la page Marchés est supprimée (02/12/2026) : /marches renvoie vers Finance, qui garde la séance de la BRVM et les devises', () => {
    // Choix de Raouf : « supprime totalement la page marché », puis « 8 cours +
    // détail replié » et « B · Deux volets ».
    const racine = process.cwd();
    expect(existsSync(join(racine, 'src', 'app', 'marches', 'page.tsx'))).toBe(false);
    const config = readFileSync(join(racine, 'next.config.js'), 'utf8');
    expect(config).toMatch(/source: '\/marches',\s*destination: '\/finance',\s*permanent: true/);
    const finance = readFileSync(join(racine, 'src', 'app', 'finance', 'page.tsx'), 'utf8');
    expect(finance).toContain('<SeanceBrvm />');
    expect(finance).toContain('<DevisesBceao />');
    expect(finance).toContain('<BoursesMonde />');
  });

  it('Finance en deux colonnes à partir de 1 280 px, les cours avant les articles dans la page (choix de Raouf, 03/12/2026 : « F3 · Deux colonnes »)', () => {
    const finance = readFileSync(join(process.cwd(), 'src', 'app', 'finance', 'page.tsx'), 'utf8');
    expect(finance).toContain('xl:grid xl:grid-cols-[minmax(0,1fr)_380px]');
    // Sur téléphone, les cours passent en premier ; sur ordinateur, ils vont à droite.
    expect(finance.indexOf('<CoursDuJour />')).toBeLessThan(finance.indexOf('<SectionArticlesFiltered'));
    expect(finance).toContain('xl:col-start-2 xl:row-start-1');
    expect(finance).not.toMatch(/sticky/);
  });

  it('les liens vers les cours de Finance visent des ancres qui existent', () => {
    const lire = (...chemin: string[]) => readFileSync(join(process.cwd(), 'src', ...chemin), 'utf8');
    expect(lire('components', 'finance', 'CoursDuJour.tsx')).toContain('id="cours-du-jour"');
    expect(lire('components', 'finance', 'SeanceBrvm.tsx')).toContain('id="seance-brvm"');
    expect(lire('components', 'finance', 'DevisesBceao.tsx')).toContain('id="devises-bceao"');
    expect(lire('components', 'finance', 'BoursesMonde.tsx')).toContain('id="bourses-monde"');
    expect(lire('components', 'MarketDataWidget.tsx')).toContain('href="/finance#cours-du-jour"');
    const institutions = lire('data', 'institutions-finance.ts');
    expect(institutions).toContain("href: '/finance#cours-du-jour'");
    expect(institutions).toContain("href: '/finance#seance-brvm'");
  });

  it('plus aucun lien du site ne mène à /marches', () => {
    const src = join(process.cwd(), 'src');
    const fichiers = (readdirSync(src, { recursive: true }) as string[]).filter(
      (f) => /\.(tsx?|mdx?)$/.test(f) && !f.includes('__tests__'),
    );
    for (const f of fichiers) {
      const texte = readFileSync(join(src, f), 'utf8');
      expect(texte, f).not.toMatch(/href[=:]\s*\{?\s*["'`]\/marches(?:["'`?#/])/);
      // Ni rafraîchissement d'une page qui n'existe plus.
      expect(texte, f).not.toMatch(/revalidatePath\(\s*["'`]\/marches["'`]/);
    }
  });

  it('l\'Atlas /entreprises est fondu dans la page Niger : redirection permanente, ni pied de page ni sitemap', () => {
    // Choix de Raouf le 24/11/2026. Les fiches /entreprises/[slug] restent.
    expect(FOOTER_ENTRIES.map((e) => e.key)).not.toContain('entreprises');
    expect(SITEMAP_ENTRIES.map((e) => e.path)).not.toContain('/entreprises');
    const config = readFileSync(join(process.cwd(), 'next.config.js'), 'utf8');
    expect(config).toMatch(/source: '\/entreprises',\s*destination: '\/niger#entreprises',\s*permanent: true/);
  });

  it('« marches » reste une cle connue ; son etiquette ouvre Finance, theme Marchés deja choisi (01/12/2026)', () => {
    // Retirer la cle aurait casse les liens de tag des articles deja publies.
    expect(SECTION_META.marches).toBeDefined();
    expect(SECTION_META.marches!.path).toBe('/finance?sujet=marches');
    expect(SECTION_META.marches!.label).toBe('Marchés');
  });

  it('n\'est plus proposee a la redaction d\'un nouvel article', () => {
    expect(EDITORIAL_ENTRIES.map((e) => e.key)).not.toContain('marches');
  });
});

describe('Les articles Entreprises sont rangés dans Niger, les articles Marchés dans Finance (01/12/2026)', () => {
  it('chaque ancienne rubrique a une rubrique du menu pour l\'accueillir', () => {
    expect(RUBRIQUE_DE_RANGEMENT).toEqual({ entreprises: 'niger', marches: 'finance' });
    for (const accueil of Object.values(RUBRIQUE_DE_RANGEMENT)) {
      expect(NAV_ENTRIES.map((e) => e.key)).toContain(accueil);
    }
  });

  it('une rubrique du menu lit aussi les clés qu\'elle accueille', () => {
    expect(clesDeLaRubrique('niger')).toEqual(['niger', 'entreprises']);
    expect(clesDeLaRubrique('finance')).toEqual(['finance', 'marches']);
    expect(clesDeLaRubrique('economie')).toEqual(['economie']);
    expect(rubriqueDuMenu('entreprises')).toBe('niger');
    expect(rubriqueDuMenu('economie')).toBe('economie');
  });

  it('l\'étiquette d\'un article Entreprises dit « Niger » et ouvre la page Niger', () => {
    expect(SECTION_META.entreprises).toEqual({ label: 'Niger', path: '/niger' });
  });

  it('Entreprises n\'est plus proposée à la rédaction d\'un nouvel article', () => {
    expect(EDITORIAL_ENTRIES.map((e) => e.key)).not.toContain('entreprises');
  });

  it('un article Entreprises et Niger ne montre qu\'une étiquette « Niger »', () => {
    expect(etiquettesDeRubriques(['entreprises', 'niger']).map((e) => e.label)).toEqual(['Niger']);
    expect(etiquettesDeRubriques(['marches', 'economie', 'finance']).map((e) => e.label)).toEqual(['Marchés', 'Économie', 'Finance']);
  });

  it('aucune étiquette ne mène à une page qui redirige', () => {
    const config = readFileSync(join(process.cwd(), 'next.config.js'), 'utf8');
    const redirigees = [...config.matchAll(/source: '([^']+)'/g)].map((m) => m[1]);
    for (const cle of Object.keys(SECTION_META)) {
      const chemin = SECTION_META[cle]!.path.split(/[?#]/)[0];
      expect(redirigees, `étiquette ${cle}`).not.toContain(chemin);
    }
  });
});

describe('Les fichiers derives ne peuvent plus diverger', () => {
  it('SECTION_META couvre toutes les rubriques, « outils » compris', () => {
    // « outils » manquait, ce qui privait les simulateurs de libelle et de lien
    // partout ou SECTION_META sert de reference.
    for (const entry of NAVIGATION) {
      expect(SECTION_META[entry.key]).toBeDefined();
    }
    expect(SECTION_META.outils).toBeDefined();
    expect(SECTION_META.outils!.path).toBe('/simulateurs');
  });

  it('les simulateurs ne sont pas une rubrique editoriale', () => {
    // Un hub de simulateurs n'est pas une rubrique sous laquelle classer un
    // article. C'etait deja vrai de fait, mais par omission silencieuse.
    expect(NAVIGATION.find((e) => e.key === 'outils')?.isEditorial).toBe(false);
    expect(EDITORIAL_ENTRIES.map((e) => e.key)).not.toContain('outils');
  });

  it('aucune cle ni aucun chemin en double', () => {
    expect(new Set(NAVIGATION.map((e) => e.key)).size).toBe(NAVIGATION.length);
    expect(new Set(NAVIGATION.map((e) => e.path)).size).toBe(NAVIGATION.length);
  });

  it('aucun ordre en double, sinon l\'affichage devient non deterministe', () => {
    expect(new Set(NAVIGATION.map((e) => e.order)).size).toBe(NAVIGATION.length);
  });
});

describe('La liste déroulante des simulateurs suit leurs vraies pages', () => {
  // Les calculs des simulateurs (src/app/simulateurs/[slug]) ne se modifient jamais :
  // on lit leur fichier pour vérifier que le menu reprend exactement leurs
  // adresses et leur statut Premium.
  const source = readFileSync(join(process.cwd(), 'src/app/simulateurs/[slug]/page.tsx'), 'utf8');
  const meta = [...source.matchAll(/'([a-z0-9-]+)': \{[^}]*?premium: (true|false)/g)].map((m) => ({
    slug: m[1]!,
    premium: m[2] === 'true',
  }));

  it('lit bien les six simulateurs du site', () => {
    expect(meta).toHaveLength(6);
  });

  it('chaque simulateur du site est dans le menu, et rien d\'autre', () => {
    expect(SIMULATEURS_MENU.map((s) => s.href.replace('/simulateurs/', '')).sort()).toEqual(
      meta.map((m) => m.slug).sort(),
    );
  });

  it('le statut Premium du menu est celui de la page', () => {
    for (const m of meta) {
      const lien = SIMULATEURS_MENU.find((s) => s.href === `/simulateurs/${m.slug}`);
      expect(Boolean(lien?.premium)).toBe(m.premium);
    }
  });
});
