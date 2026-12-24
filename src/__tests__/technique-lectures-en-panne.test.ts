import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Une panne passagère de la base ne doit jamais être gardée en cache comme une
 * absence de contenu (constat du 23/12/2026) : une lecture en échec lève son
 * erreur, unstable_cache ne la garde pas, et Next.js garde la dernière version
 * de la page. Seul un article réellement absent répond 404. Sans base
 * configurée, comme au build de contrôle (adresse et clé publique factices,
 * aucune clé de service), chaque lecture garde son repli sans aucune requête.
 *
 * Le client est un vrai client Supabase dont seul le réseau est simulé : les
 * erreurs ont donc la forme exacte de celles de la production.
 */

const etat = vi.hoisted(() => ({
  client: null as unknown,
  reel: false,
}));

vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));
vi.mock('@/lib/supabase', async () => {
  const vrai = await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase');
  return {
    ...vrai,
    createServiceClient: vi.fn(() => (etat.reel ? vrai.createServiceClient() : etat.client)),
  };
});

const {
  getAllArticles,
  getArticleBySlug,
  getArticlesByCategory,
  getLatestBySection,
  getRelatedArticles,
  searchArticles,
  getArticleViewRanking,
  getAllArticleSlugs,
} = await import('@/lib/articles');
const { fetchLegalSections } = await import('@/lib/legal-sections');
const { getStrategicEnterprises } = await import('@/lib/strategic-enterprises');

type Reponse = (url: string, init?: RequestInit) => Promise<Response>;

/** Un vrai client Supabase dont le réseau répond par `reponse`, sans nouvel essai automatique. */
function clientQuiRepond(reponse: Reponse): SupabaseClient {
  return createClient('https://exemple.supabase.co', 'cle-de-service', {
    db: { retry: false },
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: ((url: string, init?: RequestInit) => reponse(String(url), init)) as typeof fetch },
  });
}

const panneReseau: Reponse = async () => {
  throw new TypeError('fetch failed');
};

const erreurDuServeur: Reponse = async () =>
  new Response(JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout', details: null, hint: null }), {
    status: 500,
    headers: { 'Content-Type': 'application/json' },
  });

const LIGNE_ARTICLE = {
  id: 'a1',
  title: 'Le budget 2027',
  subtitle: null,
  slug: 'budget-2027',
  excerpt: 'Le résumé.',
  category: 'economie',
  sections: ['economie'],
  content_type: 'free',
  author_name: 'NFI REPORT',
  author_avatar: null,
  main_image_url: null,
  main_image_alt: null,
  main_image_caption: null,
  main_image_source: null,
  body: 'Le texte.',
  read_time: 3,
  tags: [],
  seo_title: null,
  seo_description: null,
  status: 'published',
  published_at: '2026-12-01T08:00:00Z',
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-01T08:00:00Z',
};

/** PostgREST qui répond 200 avec `lignes` (et leur nombre dans Content-Range). */
function baseQuiRepond(lignes: unknown[]): Reponse {
  return async () =>
    new Response(JSON.stringify(lignes), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Content-Range': `0-${Math.max(lignes.length - 1, 0)}/${lignes.length}` },
    });
}

const LECTURES: [string, () => Promise<unknown>][] = [
  ['liste des articles (accueil, /articles)', () => getAllArticles(1, 10)],
  ['article', () => getArticleBySlug('budget-2027')],
  ['rubrique', () => getArticlesByCategory('economie', 1, 10)],
  ['derniers articles par rubrique (accueil)', () => getLatestBySection(['economie', 'finance'], 4)],
  ['articles liés', () => getRelatedArticles('budget-2027', 'economie', ['budget'])],
  ['recherche (fenêtre de recherche, fiches entreprises)', () => searchArticles('budget', 6)],
  ['classement des plus lus', () => getArticleViewRanking()],
  ['adresses des articles', () => getAllArticleSlugs()],
  ['sections d’une page légale', () => fetchLegalSections('cgu')],
  ['entreprises stratégiques (page Niger, fiches)', () => getStrategicEnterprises()],
];

afterEach(() => {
  etat.client = null;
  etat.reel = false;
});

describe('une lecture en échec lève son erreur au lieu de rendre « rien »', () => {
  it.each(LECTURES)('%s : panne du réseau', async (_nom, lire) => {
    etat.client = clientQuiRepond(panneReseau);
    await expect(lire()).rejects.toThrow(/impossible/);
  });

  it.each(LECTURES)('%s : erreur du serveur de la base', async (_nom, lire) => {
    etat.client = clientQuiRepond(erreurDuServeur);
    await expect(lire()).rejects.toThrow(/statement timeout/);
  });

  it('garde l’erreur d’origine en cause, pour le journal', async () => {
    etat.client = clientQuiRepond(erreurDuServeur);
    const erreur = await getArticleBySlug('budget-2027').catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(Error);
    expect((erreur as Error).cause).toMatchObject({ code: '57014' });
  });
});

describe('un contenu réellement absent reste une absence', () => {
  it('un article qui n’existe pas donne null, donc une page 404', async () => {
    etat.client = clientQuiRepond(baseQuiRepond([]));
    await expect(getArticleBySlug('article-inconnu')).resolves.toBeNull();
  });

  it('un article publié est lu', async () => {
    etat.client = clientQuiRepond(baseQuiRepond([LIGNE_ARTICLE]));
    const lu = await getArticleBySlug('budget-2027');
    expect(lu?.article.slug.current).toBe('budget-2027');
    expect(lu?.htmlBody).toContain('Le texte.');
  });

  it('une rubrique sans article et une page légale sans section restent vides, sans erreur', async () => {
    etat.client = clientQuiRepond(baseQuiRepond([]));
    await expect(getArticlesByCategory('economie', 1, 10)).resolves.toEqual({ articles: [], total: 0 });
    await expect(fetchLegalSections('cgu')).resolves.toEqual([]);
    await expect(getStrategicEnterprises()).resolves.toEqual([]);
  });
});

describe('sans base configurée (build de contrôle), le repli reste, sans aucune requête', () => {
  const CLES = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const;
  const avant = Object.fromEntries(CLES.map((cle) => [cle, process.env[cle]]));

  beforeEach(() => {
    // Les variables du build de contrôle (.github/workflows/ci.yml) : aucune clé de service.
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    etat.reel = true;
  });

  afterEach(() => {
    for (const cle of CLES) {
      if (avant[cle] === undefined) delete process.env[cle];
      else process.env[cle] = avant[cle];
    }
  });

  it('chaque lecture rend son repli et ne touche jamais au réseau', async () => {
    const reseau = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('aucune requête attendue'));
    onTestFinished(() => reseau.mockRestore());
    await expect(getAllArticles(1, 10)).resolves.toEqual({ articles: [], total: 0 });
    await expect(getArticleBySlug('budget-2027')).resolves.toBeNull();
    await expect(getArticlesByCategory('economie', 1, 10)).resolves.toEqual({ articles: [], total: 0 });
    await expect(getLatestBySection(['economie'], 4)).resolves.toEqual({ economie: [] });
    await expect(getRelatedArticles('budget-2027', 'economie', [])).resolves.toEqual([]);
    await expect(searchArticles('budget', 6)).resolves.toEqual([]);
    await expect(getArticleViewRanking()).resolves.toEqual([]);
    await expect(getAllArticleSlugs()).resolves.toEqual([]);
    await expect(fetchLegalSections('cgu')).resolves.toEqual([]);
    await expect(getStrategicEnterprises()).resolves.toEqual([]);
    expect(reseau).not.toHaveBeenCalled();
  });
});
