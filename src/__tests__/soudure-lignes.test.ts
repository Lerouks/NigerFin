import { describe, it, expect } from 'vitest';
import { souder } from '@/lib/soudure-lignes';

const INS = ' ';
/** Les morceaux qu'une fin de ligne ne peut pas couper. */
const blocs = (t: string) => souder(t).split(' ');
const mots = (b: string) => b.split(/[  ]/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;

describe('Soudure des fins de ligne (page Niger)', () => {
  it('un mot-outil reste collé au mot qui le suit', () => {
    for (const b of blocs('Pour 100 francs produits, l’État dépense 2,5 francs de plus qu’il ne reçoit, dons compris.')) {
      expect(b).not.toMatch(/(^| )(de|ne|plus|pour)$/);
    }
  });

  it('« sauf » et « hormis » restent collés au mot qui les suit (07/12/2026)', () => {
    const t = souder('Il ne peut plus être annulé, sauf dans les cas prévus par les conditions générales.', 32);
    expect(t).toContain('sauf\u00a0dans');
    expect(souder('Tout est ouvert, hormis les leçons réservées aux membres.', 32)).toContain('hormis\u00a0les');
  });

  it('une phrase finit sur au moins quatre mots soudés', () => {
    const fin = blocs('Sur 100 francs de richesse, 47,4 viennent de l’agriculture et de l’élevage réunis.').at(-1)!;
    expect(mots(fin)).toBeGreaterThanOrEqual(4);
  });

  it('aucune soudure ne dépasse 24 signes, pour tenir sur un petit écran', () => {
    const t = 'Les dépenses de l’État dépassent ses recettes de 2,5 % du PIB, et sa dette atteint 47,9 % du PIB, alors que l’UEMOA fixe la limite à 70 %.';
    for (const b of blocs(t)) expect(b.length).toBeLessThanOrEqual(24);
  });

  it('un texte court ne garde pas un mot seul à la fin', () => {
    expect(souder('Les carburants du pays')).toBe(`Les${INS}carburants du${INS}pays`);
  });

  it('les passages en gras ne comptent pas dans la longueur', () => {
    expect(souder('Pour **100 francs** achetés')).toContain(`Pour${INS}**100${INS}francs**`);
  });
});
