import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Article } from '@/types';
import { ArticleHeader } from '@/app/articles/[slug]/ArticleHeader';

/**
 * Le haut d'un article, version A choisie par le propriétaire le 31/12/2026 : auteur, date
 * et durée sur une ligne, un bouton Partager, les rubriques en lettres normales.
 */

function article(id: string, plus: Partial<Article> = {}): Article {
  return {
    _id: id,
    slug: { current: `article-${id}` },
    title: `Titre ${id} : une question d’économie au Niger`,
    excerpt: `Résumé ${id} de l’article.`,
    category: 'economie',
    sections: ['economie'],
    author: { name: 'NFI REPORT', avatar: null },
    publishedAt: '2026-03-13T10:00:00Z',
    mainImage: null,
    body: [],
    isPremium: false,
    readTime: 3,
    tags: [],
    ...plus,
  };
}

/** Le texte lu, balises retirées, insécables ramenées à des espaces. */
const texte = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u00a0\u202f]|&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

describe('le haut d’un article', () => {
  it('auteur, date et durée se suivent sur une ligne, sans icône devant chacun', () => {
    const html = renderToStaticMarkup(<ArticleHeader article={article('a')} />);
    expect(texte(html)).toContain('NFI REPORT · 13 mars 2026 · 3 min de lecture');
    expect(html.match(/<svg/g)).toHaveLength(1);
  });

  it('un seul bouton Partager, nommé, de 44 px', () => {
    const boutons = renderToStaticMarkup(<ArticleHeader article={article('a')} />).match(/<button[^>]*>/g) ?? [];
    expect(boutons).toHaveLength(1);
    expect(boutons[0]).toContain('aria-label="Partager cet article"');
    expect(boutons[0]).toMatch(/\bh-11 w-11\b/);
  });

  it('les rubriques en lettres normales, chacune avec son lien, et le badge NFI+ d’un article réservé', () => {
    const html = renderToStaticMarkup(<ArticleHeader article={article('a', { sections: ['economie', 'finance'], isPremium: true })} />);
    expect(texte(html)).toMatch(/^· Économie · Finance NFI\+/);
    expect(html).not.toContain('uppercase');
    expect(renderToStaticMarkup(<ArticleHeader article={article('a')} />)).not.toContain('NFI+');
  });

  it('sans durée connue, la ligne s’arrête à la date', () => {
    const html = renderToStaticMarkup(<ArticleHeader article={article('a', { readTime: 0 })} />);
    expect(texte(html)).toContain('NFI REPORT · 13 mars 2026');
    expect(texte(html)).not.toContain('min');
  });
});
