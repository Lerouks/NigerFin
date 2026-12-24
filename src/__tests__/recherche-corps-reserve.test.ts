import { describe, expect, it } from 'vitest';
import { filtreRecherche } from '@/lib/articles';

// Un résultat NFI+ trouvé par son corps prouvait qu'une phrase figure dans la
// partie réservée : le corps n'est cherché que dans les articles gratuits.
describe('filtre de la recherche', () => {
  it('ne cherche dans le corps que des articles gratuits', () => {
    const filtre = filtreRecherche('uranium');
    expect(filtre).toContain('and(content_type.eq.free,body.ilike.%uranium%)');
    expect(filtre.replace('and(content_type.eq.free,body.ilike.%uranium%)', '')).not.toContain('body.');
  });

  it('cherche toujours le titre, le chapô, la rubrique et l’auteur de tous les articles', () => {
    const filtre = filtreRecherche('uranium');
    for (const champ of ['title', 'excerpt', 'category', 'author_name']) {
      expect(filtre).toContain(`${champ}.ilike.%uranium%`);
    }
  });
});
