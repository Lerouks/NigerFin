import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Article } from '@/types';
import { HomeRubriqueSection } from '@/components/home/HomeRubriqueSection';

/**
 * Les rubriques de l'accueil, version A choisie par le propriétaire le 31/12/2026 : sur
 * téléphone, le premier article en grand, les suivants en petites lignes.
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

describe('une rubrique de l’accueil', () => {
  const rubrique = (n: number) =>
    renderToStaticMarkup(
      <HomeRubriqueSection
        sectionKey="economie"
        sectionLabel="Économie"
        sectionPath="/economie"
        articles={['a', 'b', 'c', 'd'].slice(0, n).map((id) => article(id))}
      />,
    );
  const cartes = (html: string) => html.split('href="/articles/').slice(1);

  it('montre au plus trois articles, tous avec leur titre', () => {
    const html = rubrique(4);
    expect(cartes(html)).toHaveLength(3);
    for (const id of ['a', 'b', 'c']) expect(texte(html)).toContain(`Titre ${id} : une question d’économie au Niger`);
  });

  it('sur téléphone, seul le premier garde son résumé et sa date', () => {
    const [premier, ...suivants] = cartes(rubrique(3));
    expect(premier).not.toContain('hidden sm:block');
    expect(suivants).toHaveLength(2);
    for (const s of suivants) expect(s.match(/hidden sm:block/g)).toHaveLength(2);
  });

  it('un article seul garde sa grande carte', () => {
    expect(rubrique(1)).not.toContain('hidden sm:block');
  });
});
