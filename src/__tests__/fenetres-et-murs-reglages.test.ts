import { describe, expect, it } from 'vitest';
import { CADRAGES, cadrer } from '@/lib/nfi-plus/cadrage';
import {
  changements,
  DELAIS,
  lireReglages,
  LONGUEURS,
  photoValide,
  refusDesTextes,
  REGLAGES_D_ORIGINE,
  TEXTES,
} from '@/lib/nfi-plus/reglages';

/** Les réglages de l'écran « Fenêtres et murs » : ce que la base garde, et ce qu'elle ne peut pas casser. */

const PHOTO = { base: 'https://exemple.supabase.co/storage/v1/object/public/article-images/nfi-plus/1766-ab12', alt: 'Le marché de Niamey' };

describe('lire les réglages', () => {
  it('une base vide, absente ou illisible donne les réglages d’origine', () => {
    for (const brut of [undefined, null, {}, [], 'fin', 3]) expect(lireReglages(brut)).toEqual(REGLAGES_D_ORIGINE);
  });

  it('un seul réglage faux n’entraîne pas les autres', () => {
    const lus = lireReglages({ fleuve: 'non', quand: 'jamais', delai: 5, titre: '   ', bouton: 'x'.repeat(23), photo: { base: 'https://ailleurs.com/a', alt: 'x' }, telephone: false });
    expect(lus).toEqual({ ...REGLAGES_D_ORIGINE, telephone: false });
  });

  it('garde ce qui est juste, espaces insécables ramenées à des espaces', () => {
    const lus = lireReglages({ nfiPlus: false, quand: 'moitie', delai: 14, bouton: ' Je\u00a0m’inscris ', photo: PHOTO });
    expect(lus).toMatchObject({ nfiPlus: false, quand: 'moitie', delai: 14, bouton: 'Je m’inscris', photo: PHOTO });
  });

  it('chaque texte d’origine tient dans sa longueur, chaque délai proposé est accepté', () => {
    for (const cle of TEXTES) expect(REGLAGES_D_ORIGINE[cle].length, cle).toBeLessThanOrEqual(LONGUEURS[cle]);
    for (const delai of DELAIS) expect(lireReglages({ delai }).delai).toBe(delai);
  });
});

describe('ce que garde la base', () => {
  it('rien quand tout est d’origine, et seulement ce qui a changé sinon', () => {
    expect(changements(REGLAGES_D_ORIGINE)).toEqual({});
    expect(changements({ ...REGLAGES_D_ORIGINE, fleuve: false, photo: PHOTO })).toEqual({ fleuve: false, photo: PHOTO });
  });

  it('relire ce qu’elle garde redonne exactement l’écran', () => {
    const ecran = { ...REGLAGES_D_ORIGINE, quand: 'moitie' as const, delai: 30, murLecon: 'Cette leçon continue avec NFI+.', photo: PHOTO };
    expect(lireReglages(JSON.parse(JSON.stringify(changements(ecran))))).toEqual(ecran);
  });
});

describe('ce qui est refusé, dit en clair', () => {
  it('un texte vide ou trop long nomme le champ', () => {
    expect(refusDesTextes(REGLAGES_D_ORIGINE)).toBeNull();
    expect(refusDesTextes({})).toBeNull();
    expect(refusDesTextes({ bouton: '  ' })).toBe('Le bouton de la fenêtre est vide.');
    expect(refusDesTextes({ titre: 'x'.repeat(41) })).toBe('Le titre de la fenêtre dépasse 40 caractères.');
    expect(refusDesTextes({ murArticle: 4 })).toBe('La phrase du mur des articles est vide.');
  });

  it('une photo vient du rangement du site, avec sa description', () => {
    expect(photoValide(PHOTO)).toBe(true);
    for (const photo of [
      null,
      { ...PHOTO, alt: ' ' },
      { ...PHOTO, alt: 'x'.repeat(121) },
      { ...PHOTO, base: 'https://exemple.supabase.co/storage/v1/object/public/autre/nfi-plus/a' },
      { ...PHOTO, base: `${PHOTO.base}" onerror="x` },
      { ...PHOTO, base: `${PHOTO.base}/../../secret` },
    ]) {
      expect(photoValide(photo), JSON.stringify(photo)).toBe(false);
    }
  });
});

describe('cadrer une photo', () => {
  const photo = { largeur: 4000, hauteur: 3000 };

  it('au bon format, sans jamais sortir de la photo, où que soit le point', () => {
    for (const format of CADRAGES) {
      for (const point of [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }, { x: 0.9, y: 0.2 }]) {
        const c = cadrer(photo, format, point);
        expect(c.width / c.height).toBeCloseTo(format.largeur / format.hauteur, 2);
        expect(c.left).toBeGreaterThanOrEqual(0);
        expect(c.top).toBeGreaterThanOrEqual(0);
        expect(c.left + c.width).toBeLessThanOrEqual(photo.largeur);
        expect(c.top + c.height).toBeLessThanOrEqual(photo.hauteur);
      }
    }
  });

  it('prend toute la largeur ou toute la hauteur, autour du point choisi', () => {
    const large = cadrer(photo, CADRAGES[0], { x: 0.5, y: 0.6 });
    expect(large.width).toBe(4000);
    expect(large.top + large.height / 2).toBeCloseTo(1800, -1);
    const haut = cadrer(photo, CADRAGES[2], { x: 0.4, y: 0.5 });
    expect(haut.height).toBe(3000);
    expect(haut.left + haut.width / 2).toBeCloseTo(1600, -1);
  });
});
