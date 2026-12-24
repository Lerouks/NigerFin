import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Article } from '@/types';

/**
 * Les métadonnées d'un article, lot du 23/12/2026 (L2, L9, L10, X24, X25) :
 * titre et description jamais coupés par « … » au milieu d'une phrase, la
 * photo partagée sans dimensions inventées, l'image du site (marque en
 * capitales) pour un article sans photo, dans les métadonnées comme dans le
 * JSON-LD, et la typographie du site dans les données structurées.
 */

const etat = vi.hoisted(() => ({ article: null as Article | null }));

vi.mock('@/lib/articles', () => ({
  getArticleBySlug: vi.fn(async () => (etat.article ? { article: etat.article, htmlBody: '<p>Corps.</p>' } : null)),
  getAllArticles: vi.fn(async () => ({ articles: [], total: 0 })),
  getRelatedArticles: vi.fn(async () => []),
  getAllArticleSlugs: vi.fn(async () => []),
}));
vi.mock('@/app/articles/[slug]/ArticleContent', () => ({ ArticleContent: () => null }));
vi.mock('@/app/articles/[slug]/ArticleHeader', () => ({ ArticleHeader: () => null }));
vi.mock('@/components/EncadreCoursDuJour', () => ({ EncadreCoursDuJour: () => null }));

import { IMAGE_DE_PARTAGE, NOM_DU_SITE, SITE_URL } from '@/lib/config';
import ArticlePage, { generateMetadata } from '@/app/articles/[slug]/page';

const TITRE_LONG = "Créer une startup à Niamey : trois fois plus difficile qu'à Abidjan, pour quelles raisons ?";
const CHAPO =
  "Les démarches, le coût du crédit et l'accès aux marchés pèsent plus lourd à Niamey qu'à Abidjan pour un jeune entrepreneur. Le classement régional le montre point par point, démarche après démarche, du registre au premier client.";

function article(photo: boolean): Article {
  return {
    _id: 'a1',
    slug: { current: 'creer-une-startup-a-niamey' },
    title: TITRE_LONG,
    excerpt: CHAPO,
    category: 'economie',
    sections: ['economie'],
    author: { name: NOM_DU_SITE, avatar: null },
    publishedAt: '2026-12-01T10:00:00Z',
    mainImage: photo ? { url: 'https://images.exemple.com/niamey.jpg', width: 800, height: 533 } : null,
    body: [],
    isPremium: false,
    readTime: 4,
    tags: [],
  };
}

const params = { params: Promise.resolve({ slug: 'creer-une-startup-a-niamey' }) };

describe('les métadonnées d’un article', () => {
  it('un titre long reste entier, une description en phrases entières, jamais « … »', async () => {
    etat.article = article(true);
    const m = await generateMetadata(params);
    expect(m.title).toEqual({ absolute: 'Créer une startup à Niamey\u00a0: trois fois plus difficile qu’à Abidjan, pour quelles raisons\u202f?' });
    expect(String(m.description)).toBe(
      'Les démarches, le coût du crédit et l’accès aux marchés pèsent plus lourd à Niamey qu’à Abidjan pour un jeune entrepreneur.',
    );
    expect(JSON.stringify(m)).not.toContain('…');
  });

  it('la photo est partagée sans largeur ni hauteur inventées', async () => {
    etat.article = article(true);
    const m = await generateMetadata(params);
    expect(m.openGraph).toMatchObject({
      type: 'article',
      url: '/articles/creer-une-startup-a-niamey',
      siteName: NOM_DU_SITE,
      locale: 'fr_FR',
      images: [{ url: 'https://images.exemple.com/niamey.jpg', alt: 'Créer une startup à Niamey\u00a0: trois fois plus difficile qu’à Abidjan, pour quelles raisons\u202f?' }],
    });
    const [image] = (m.openGraph as { images: Record<string, unknown>[] }).images;
    expect(image).not.toHaveProperty('width');
    expect(image).not.toHaveProperty('height');
  });

  it('sans photo : l’image du site, marque en capitales, plus /og-default.jpg', async () => {
    etat.article = article(false);
    const m = await generateMetadata(params);
    expect((m.openGraph as { images: unknown[] }).images).toEqual([IMAGE_DE_PARTAGE]);
    expect((m.twitter as { images: unknown[] }).images).toEqual([IMAGE_DE_PARTAGE.url]);
    expect(JSON.stringify(m)).not.toContain('og-default');
  });

  it('article absent : aucune métadonnée, la 404 porte les siennes', async () => {
    etat.article = null;
    await expect(generateMetadata(params)).resolves.toEqual({});
  });
});

describe('le JSON-LD d’un article', () => {
  async function donnees(photo: boolean) {
    etat.article = article(photo);
    const html = renderToStaticMarkup(await ArticlePage(params));
    return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1] ?? '{}'));
  }

  it('sans photo, l’image du site ; titre et chapô à la typographie du site', async () => {
    const [nouvelle, fil] = await donnees(false);
    expect(nouvelle.image).toBe(`${SITE_URL}${IMAGE_DE_PARTAGE.url}`);
    expect(nouvelle.headline).toContain('qu’à Abidjan');
    expect(nouvelle.description).toContain('l’accès aux marchés');
    expect(nouvelle.author).toEqual({ '@type': 'Organization', name: NOM_DU_SITE, url: SITE_URL });
    expect(fil.itemListElement[2].name).toContain('qu’à Abidjan');
  });

  it('avec photo, la photo de l’article', async () => {
    const [nouvelle] = await donnees(true);
    expect(nouvelle.image).toBe('https://images.exemple.com/niamey.jpg');
  });
});
