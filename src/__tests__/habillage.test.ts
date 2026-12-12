import { describe, expect, it } from 'vitest';
import { cheminAffiche, choisirHabillage } from '@/lib/habillage';

/** Segments d'une adresse, comme les donne useSelectedLayoutSegments depuis le layout racine. */
const seg = (...s: string[]) => s;

describe('cheminAffiche', () => {
  it('reconstruit l’adresse de la page affichée, sans les groupes de routes', () => {
    expect(cheminAffiche(seg())).toBe('/');
    expect(cheminAffiche(seg('cgu'))).toBe('/cgu');
    expect(cheminAffiche(seg('(auth)', 'connexion', 'verification'))).toBe('/connexion/verification');
    expect(cheminAffiche(seg('articles', 'un-article'))).toBe('/articles/un-article');
  });
});

describe('habillage des pages', () => {
  const pendant = (segments: string[], admin = false) => choisirHabillage({ segments, preLancement: true, admin });
  const apres = (segments: string[], admin = false) => choisirHabillage({ segments, preLancement: false, admin });

  it('montre la page d’attente seule, pour tous et à tout moment', () => {
    expect(pendant(seg('attente'))).toBe('seule');
    expect(pendant(seg('attente'), true)).toBe('seule');
    expect(apres(seg('attente'))).toBe('seule');
  });

  it('habille pour un visiteur les pages ouvertes pendant le pré-lancement', () => {
    for (const segments of [
      seg('mentions-legales'), seg('confidentialite'), seg('cgu'), seg('cgv'), seg('cookies'),
      seg('(auth)', 'connexion'), seg('(auth)', 'connexion', 'nouveau-mot-de-passe'),
      seg('newsletter', 'desabonnement'), seg('/_not-found'),
    ]) {
      expect(pendant(segments), segments.join('/')).toBe('visiteur');
    }
  });

  it('montre le site complet à un admin reconnu, sur toutes les pages sauf l’attente', () => {
    for (const segments of [seg('cgu'), seg('(auth)', 'connexion'), seg(), seg('finance'), seg('/_not-found')]) {
      expect(pendant(segments, true), segments.join('/')).toBe('site');
    }
  });

  it('montre le site complet sur une page fermée, que seul un admin peut recevoir du proxy', () => {
    for (const segments of [seg(), seg('finance'), seg('articles', 'un-article'), seg('publicite'), seg('plus', 'tarifs')]) {
      expect(pendant(segments), segments.join('/')).toBe('site');
    }
  });

  it('montre le site complet partout une fois le site lancé', () => {
    for (const segments of [seg(), seg('cgu'), seg('(auth)', 'connexion'), seg('finance'), seg('/_not-found')]) {
      expect(apres(segments), segments.join('/')).toBe('site');
    }
  });

  it('ne prend pas une page voisine pour une page ouverte', () => {
    expect(pendant(seg('cgu-anciennes'))).toBe('site');
    expect(pendant(seg('newsletter'))).toBe('site');
  });
});
