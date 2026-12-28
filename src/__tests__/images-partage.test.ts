import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * IMAGES DE PARTAGE (Open Graph)
 *
 * Next 16 transmet les paramètres de la route sous forme de promesse. Les
 * images des articles et des catégories d'éducation les lisaient sans await :
 * le slug valait undefined, rien n'était trouvé, et chaque partage sur les
 * réseaux montrait le titre générique au lieu de celui de la page.
 */

const { getArticleBySlug, eq, getCoursParSlug } = vi.hoisted(() => ({
  getArticleBySlug: vi.fn(async (slug: string) =>
    slug === 'budget-2027'
      ? { article: { title: 'Budget 2027 : ce qui change', category: 'economie', sections: ['economie'], excerpt: 'Les grandes lignes.' }, htmlBody: '' }
      : slug === 'resume-long'
        ? {
            article: {
              title: 'Marchés sous tension',
              category: 'bourse',
              sections: ['bourse'],
              excerpt:
                'À la veille de l’expiration de l’ultimatum lancé par Donald Trump à l’Iran concernant le détroit d’Ormuz, les marchés financiers basculent dans le rouge. Les indices américains reculent.',
            },
            htmlBody: '',
          }
        : null,
  ),
  eq: vi.fn(),
  getCoursParSlug: vi.fn(async (slug: string) =>
    slug === 'bases-finance' ? { titre: 'Les bases de la finance', numero: 1, minutes: 9, lecons: [{}, {}, {}] } : null,
  ),
}));

// L'image elle-même n'est pas dessinée : seul compte ce qu'on lui demande d'afficher.
vi.mock('next/og', () => ({
  ImageResponse: class {
    constructor(
      public element: unknown,
      public options: unknown,
    ) {}
  },
}));
vi.mock('@/lib/articles', () => ({ getArticleBySlug }));
vi.mock('@/lib/apprendre/donnees', () => ({ getCoursParSlug }));
vi.mock('@/lib/supabase', () => ({
  createServiceClient: () => {
    const requete = {
      select: () => requete,
      eq: (colonne: string, valeur: string) => {
        eq(colonne, valeur);
        return requete;
      },
      single: async () => ({
        data: { title: 'Gérer son budget', description: 'Les bases, pas à pas.' },
      }),
      // Les fiches entreprises lisent par maybeSingle (23/12/2026) : une fiche
      // absente rend null, une vraie erreur de lecture lève.
      maybeSingle: async () => ({
        data: { title: 'Gérer son budget', description: 'Les bases, pas à pas.' },
        error: null,
      }),
    };
    return { from: () => requete };
  },
}));

import ArticleOgImage from '@/app/articles/[slug]/opengraph-image';
import ImageCours from '@/app/apprendre/[cours]/opengraph-image';
import ImageSimulateur from '@/app/simulateurs/[slug]/opengraph-image';

/** Tout le texte d'un arbre d'éléments React, dans l'ordre. */
function texte(noeud: unknown): string {
  if (noeud === null || noeud === undefined || typeof noeud === 'boolean') return '';
  if (typeof noeud === 'string' || typeof noeud === 'number') return String(noeud);
  if (Array.isArray(noeud)) return noeud.map(texte).join(' ');
  const props = (noeud as { props?: { children?: unknown } }).props;
  return props ? texte(props.children) : '';
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Les images de partage montrent la page partagée', () => {
  it('article : le titre et la rubrique de l’article, pas le titre par défaut', async () => {
    const image = await ArticleOgImage({ params: Promise.resolve({ slug: 'budget-2027' }) });
    const contenu = texte((image as unknown as { element: unknown }).element);

    expect(getArticleBySlug).toHaveBeenCalledWith('budget-2027');
    expect(contenu).toContain('Budget 2027 : ce qui change');
    expect(contenu).toContain('ÉCONOMIE');
    expect(contenu).not.toContain('Actualités économiques et financières du Niger');
  });

  it('article introuvable : le titre par défaut, sans erreur', async () => {
    const image = await ArticleOgImage({ params: Promise.resolve({ slug: 'inconnu' }) });
    expect(texte((image as unknown as { element: unknown }).element)).toContain(
      'NFI REPORT\u00a0: actualités économiques et financières du Niger',
    );
  });

  it('résumé trop long : coupé après un mot entier, jamais au milieu (« basculen… », 17/12/2026)', async () => {
    const image = await ArticleOgImage({ params: Promise.resolve({ slug: 'resume-long' }) });
    const contenu = texte((image as unknown as { element: unknown }).element);

    expect(contenu).toContain('les marchés financiers basculent…');
    expect(contenu).not.toContain('basculen…');
    // La marque en majuscules, comme partout ailleurs (décision du 23/11/2026).
    expect(contenu).toContain('NFI REPORT');
    expect(contenu).not.toContain('NFI Report');
  });

  it('Apprendre : le cours demandé, cherché par son adresse', async () => {
    const image = await ImageCours({ params: Promise.resolve({ cours: 'bases-finance' }) });
    const contenu = texte((image as unknown as { element: unknown }).element);

    expect(getCoursParSlug).toHaveBeenCalledWith('bases-finance');
    expect(contenu).toContain('Les bases de la finance');
    // « Cours 1 » ne disait rien au lecteur (retour du propriétaire, 26/11/2026) : le nombre de leçons et la durée.
    expect(contenu).toContain('3 leçons · 9 min');
    expect(contenu).not.toContain('Cours 1');
  });

  it('simulateur : son nom et sa phrase du menu, « NFI+ » pour un simulateur réservé (28/12/2026)', async () => {
    const libre = texte((await ImageSimulateur({ params: Promise.resolve({ slug: 'emprunt' }) }) as unknown as { element: unknown }).element);
    expect(libre).toContain('Emprunt');
    expect(libre).toContain('Mensualités, coût\u00a0total et intérêts');
    expect(libre).toContain('Simulateurs');
    expect(libre).toContain('nfireport.com/simulateurs');
    expect(libre).not.toContain('NFI+');
    expect(libre).not.toContain('Apprendre');

    const reserve = texte((await ImageSimulateur({ params: Promise.resolve({ slug: 'salaire' }) }) as unknown as { element: unknown }).element);
    expect(reserve).toContain('Salaire net');
    expect(reserve).toContain('· NFI+');

    const inconnu = texte((await ImageSimulateur({ params: Promise.resolve({ slug: 'inconnu' }) }) as unknown as { element: unknown }).element);
    expect(inconnu).toContain('Des simulateurs d’économie et de finance');
  });
});

describe('Les images de partage sont écrites avec Inter, la police du site', () => {
  // Sans police donnée, le moteur des images prenait sa police par défaut, qui
  // espaçait mal certains mots (« ACTUALITÉS  ÉCONOMIQUES », 17/12/2026).
  it.each([
    ['accueil', () => import('@/app/opengraph-image').then((m) => m.default())],
    ['Niger', () => import('@/app/niger/opengraph-image').then((m) => m.default())],
    ['Tarifs', () => import('@/app/plus/tarifs/opengraph-image').then((m) => m.default())],
    ['article', () => ArticleOgImage({ params: Promise.resolve({ slug: 'budget-2027' }) })],
    ['cours', () => ImageCours({ params: Promise.resolve({ cours: 'bases-finance' }) })],
    ['entreprise', () => import('@/app/entreprises/[slug]/opengraph-image').then((m) => m.default({ params: Promise.resolve({ slug: 'sonidep' }) }))],
  ])('%s', async (_nom, dessiner) => {
    const image = (await dessiner()) as unknown as {
      element: { props: { style?: { fontFamily?: string } } };
      options: { fonts?: { name: string; data: Buffer }[] };
    };
    expect(image.options.fonts?.map((f) => f.name)).toEqual(['Inter']);
    expect(image.options.fonts?.[0]?.data.length).toBeGreaterThan(30_000);
    expect(image.element.props.style?.fontFamily).toBe('Inter');
  });
});
