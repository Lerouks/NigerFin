import { describe, expect, it } from 'vitest';
import { meilleuresCoupures, type EspaceMesure, type MotMesure } from '@/lib/article/coupures';

describe('choix des fins de ligne', () => {
  // Mots de 10 px, espaces de 4 px : une colonne de 100 px tient sept mots.
  const bloc = (textes: string[], insecables: number[] = []) => {
    const mots: MotMesure[] = textes.map((t) => ({ texte: t, largeur: 10 }));
    const espaces: EspaceMesure[] = textes.map((_, i) => ({ largeur: 4, secable: i > 0 && !insecables.includes(i) }));
    return { mots, espaces };
  };

  it('ne laisse jamais un mot-outil en fin de ligne quand une autre coupure existe', () => {
    const { mots, espaces } = bloc(['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'de', 'Gg', 'Hh', 'Ii', 'Jj', 'Kk', 'Ll', 'Mm']);
    const debuts = meilleuresCoupures(mots, espaces, 100, 'texte')!;
    for (const d of debuts) expect(mots[d - 1]!.texte).not.toBe('de');
  });

  it('ne laisse jamais une dernière ligne de un à trois mots quand c’est évitable', () => {
    const { mots, espaces } = bloc(['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'Gg', 'Hh', 'Ii']);
    const debuts = meilleuresCoupures(mots, espaces, 100, 'texte')!;
    const dernierDebut = debuts[debuts.length - 1] ?? 0;
    expect(mots.length - dernierDebut).toBeGreaterThanOrEqual(4);
  });

  it('ne coupe jamais à une espace insécable', () => {
    const { mots, espaces } = bloc(['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'Gg', 'Hh', 'Ii', 'Jj'], [7]);
    const debuts = meilleuresCoupures(mots, espaces, 100, 'texte')!;
    expect(debuts).not.toContain(7);
  });

  it('texte centré : la dernière ligne garde au moins la moitié de la largeur', () => {
    // Colonne de 140 px : dix mots par ligne. Hors texte centré, 10 + 4 (dernière ligne au tiers).
    const { mots, espaces } = bloc(Array.from({ length: 14 }, (_, i) => `M${i}`));
    expect(meilleuresCoupures(mots, espaces, 140, 'texte')).toEqual([10]);
    expect(meilleuresCoupures(mots, espaces, 140, 'texte', true)).toEqual([7]);
  });

  it('texte centré : deux lignes équilibrées plutôt qu’une pyramide (mesures réelles du 07/12/2026)', () => {
    // « L’information économique et financière sur le Niger est rare et dispersée. », 17 px, colonne de 544 px.
    const donnees: [string, number, boolean][] = [
      ['L’information', 105, false], ['économique', 99, true], ['et', 16, true], ['financière', 80, false], ['sur', 25, true],
      ['le', 14, false], ['Niger', 44, false], ['est', 24, true], ['rare', 32, false], ['et', 15, false], ['dispersée.', 84, false],
    ];
    const mots: MotMesure[] = donnees.map(([texte, largeur]) => ({ texte, largeur }));
    const espaces: EspaceMesure[] = donnees.map(([, , secable], i) => ({ largeur: i === 0 ? 0 : 4.4, secable: i > 0 && secable }));
    // Après « financière » : « L’information économique et financière / sur le Niger est rare et dispersée. »
    expect(meilleuresCoupures(mots, espaces, 544, 'texte', true)).toEqual([4]);
  });

  it('texte centré : coupe plutôt après une ponctuation (mesures réelles du 07/12/2026)', () => {
    // « Économie, finances publiques, bourse et entreprises : le Niger d’abord, puis la sous-région. »
    const donnees: [string, number, boolean][] = [
      ['Économie,', 84, false], ['finances', 69, true], ['publiques,', 83, true], ['bourse', 56, true], ['et', 15, true],
      ['entreprises', 91, false], [':', 5, false], ['le', 14, true], ['Niger', 44, false], ['d’abord,', 65, true],
      ['puis', 34, false], ['la', 14, false], ['sous‑région.', 102, false],
    ];
    const mots: MotMesure[] = donnees.map(([texte, largeur]) => ({ texte, largeur }));
    const espaces: EspaceMesure[] = donnees.map(([, , secable], i) => ({ largeur: i === 0 ? 0 : 4.4, secable: i > 0 && secable }));
    expect(meilleuresCoupures(mots, espaces, 544, 'texte', true)).toEqual([7]);
  });

  it('texte centré : jamais « vous » ni « est » en bout de ligne', () => {
    const { mots, espaces } = bloc(['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'vous', 'Gg', 'Hh', 'Ii', 'est', 'Jj', 'Kk', 'Ll', 'Mm']);
    const debuts = meilleuresCoupures(mots, espaces, 100, 'texte', true)!;
    for (const d of debuts) expect(['vous', 'est']).not.toContain(mots[d - 1]!.texte);
  });

  it('titre court : une fin d’au moins la moitié de la colonne (mesures réelles du 31/12/2026)', () => {
    // « Une recomposition des partenaires économiques en Afrique », 20 px, colonne de 344 px (iPhone 17).
    const donnees: [string, number, boolean][] = [
      ['Une', 37, false], ['recomposition', 143, true], ['des', 36, true], ['partenaires', 112, false],
      ['économiques', 122, true], ['en', 24, true], ['Afrique', 70, false],
    ];
    const mots: MotMesure[] = donnees.map(([texte, largeur]) => ({ texte, largeur }));
    const espaces: EspaceMesure[] = donnees.map(([, , secable], i) => ({ largeur: i === 0 ? 0 : 5.3, secable: i > 0 && secable }));
    // « … des partenaires / économiques en Afrique », et non « en Afrique » seul sur la dernière ligne.
    expect(meilleuresCoupures(mots, espaces, 344, 'titre')).toEqual([2, 4]);
    // Bien remplie, une fin de trois mots reste permise : « Conditions / générales de vente ».
    const court = [['Conditions', 104], ['générales', 92], ['de', 24], ['vente', 54]] as const;
    expect(
      meilleuresCoupures(court.map(([texte, largeur]) => ({ texte, largeur })), court.map((_, i) => ({ largeur: 5.3, secable: i === 1 || i === 2 })), 230, 'titre'),
    ).toEqual([1]);
  });

  it('rend null quand un mot ne tient pas seul sur la ligne', () => {
    const mots: MotMesure[] = [{ texte: 'Immense', largeur: 200 }, { texte: 'mot', largeur: 10 }];
    const espaces: EspaceMesure[] = [{ largeur: 0, secable: false }, { largeur: 4, secable: true }];
    expect(meilleuresCoupures(mots, espaces, 100, 'texte')).toBeNull();
  });

  it('raccourcit les premières lignes à côté d’une lettrine', () => {
    const { mots, espaces } = bloc(Array.from({ length: 18 }, (_, i) => `M${i}`));
    // 3 mots font 38 px et 4 mots 52 px : à côté de la lettrine (50 px), 3 mots au plus.
    const debuts = meilleuresCoupures(mots, espaces, [50, 50, 100], 'texte')!;
    expect(debuts[0]).toBeLessThanOrEqual(3);
    expect(debuts[1]! - debuts[0]!).toBeLessThanOrEqual(3);
    for (let k = 2; k < debuts.length; k += 1) expect(debuts[k]! - debuts[k - 1]!).toBeLessThanOrEqual(7);
    expect(debuts.length).toBeLessThan(6);
  });

  it('donne le même choix avec une seule largeur, en nombre ou en liste', () => {
    const { mots, espaces } = bloc(['Aa', 'Bb', 'Cc', 'Dd', 'Ee', 'Ff', 'de', 'Gg', 'Hh', 'Ii', 'Jj', 'Kk', 'Ll', 'Mm']);
    expect(meilleuresCoupures(mots, espaces, [100], 'texte')).toEqual(meilleuresCoupures(mots, espaces, 100, 'texte'));
  });
});
