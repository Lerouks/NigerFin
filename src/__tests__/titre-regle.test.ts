import { describe, expect, it } from 'vitest';
import { titreRegle } from '@/components/article/titre-regle';

/** Le titre d'un article suit les mêmes règles partout : accueil, cartes, page de l'article. */

describe('le titre d’un article', () => {
  it('garde les noms de pays entiers, les nombres avec « fois » et la fin soudée', () => {
    expect(titreRegle('RDC - Émirats arabes unis : un partenariat').__html).toContain('Émirats\u00a0arabes\u00a0unis');
    expect(titreRegle('Niamey : trois fois plus difficile').__html).toContain('trois\u00a0fois\u00a0plus\u00a0difficile');
    expect(titreRegle('Le coût de la crise de liquidité ?', 16).__html).toContain('de\u00a0liquidité');
  });

  it('protège les caractères du HTML', () => {
    expect(titreRegle('Pétrole & gaz <b>').__html).toContain('&amp; gaz &lt;b&gt;');
  });
});
