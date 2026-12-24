/**
 * Affichage des simulateurs à la française (30/11/2026).
 *
 * Le propriétaire a demandé de corriger l'affichage des simulateurs SANS toucher aux
 * calculs : ces tests vérifient les formats (virgule décimale, espace fine
 * avant « % », milliers espacés) et que le champ de saisie transmet au
 * simulateur exactement la chaîne brute qu'un champ « number » transmettait.
 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ESPACE_FINE, graduationFr, nombreFr, pourcentFr, tauxSaisiFr, variationFr } from '@/components/tools/format';
import { ChampNombre, afficher, nettoyer } from '@/components/tools/ChampNombre';

const F = ESPACE_FINE;

describe('formats des simulateurs', () => {
  it('écrit les pourcentages à la française', () => {
    expect(pourcentFr(92.1234, 1)).toBe(`92,1${F}%`);
    expect(pourcentFr(7.9, 1)).toBe(`7,9${F}%`);
    expect(pourcentFr(15.8, 2)).toBe(`15,80${F}%`);
    expect(pourcentFr(12, 0)).toBe(`12${F}%`);
  });

  it('écrit un taux tel que saisi, sans zéro inutile', () => {
    expect(tauxSaisiFr(8)).toBe(`8${F}%`);
    expect(tauxSaisiFr(8.5)).toBe(`8,5${F}%`);
  });

  it('signe les variations avec un vrai signe moins', () => {
    expect(variationFr(9.7, 1)).toBe(`+9,7${F}%`);
    expect(variationFr(-1.25, 1)).toBe(`−1,3${F}%`);
    expect(variationFr(0, 1)).toBe(`0,0${F}%`);
  });

  it('gradue les axes sans « k » ni point décimal', () => {
    expect(graduationFr(6_000_000)).toBe(`6${F}M`);
    expect(graduationFr(4_500_000)).toBe(`4,5${F}M`);
    expect(graduationFr(750_000).replace(/\s/g, ' ')).toBe('750 000');
    expect(graduationFr(16_000).replace(/\s/g, ' ')).toBe('16 000');
    expect(graduationFr(0)).toBe('0');
  });

  it('espace les milliers', () => {
    expect(nombreFr(5_427_275).replace(/\s/g, ' ')).toBe('5 427 275');
    expect(nombreFr(7.94, 1)).toBe('7,9');
  });
});

describe('ChampNombre', () => {
  const rendu = (props: Partial<Parameters<typeof ChampNombre>[0]>) =>
    renderToStaticMarkup(<ChampNombre id="essai" valeur="" surChange={() => {}} {...props} />);

  it('affiche un montant avec ses milliers espacés, en 16 px, clavier numérique', () => {
    const html = rendu({ valeur: '5000000', milliers: true });
    expect(html).toContain(`value="5${F}000${F}000"`);
    expect(html).toContain('inputMode="numeric"');
    expect(html).toContain('text-[16px]');
    expect(html).toContain('type="text"');
  });

  it('affiche un taux avec une virgule et le clavier décimal', () => {
    const html = rendu({ valeur: '8.5', decimales: true });
    expect(html).toContain('value="8,5"');
    expect(html).toContain('inputMode="decimal"');
  });

  it('laisse une durée sans espace', () => {
    expect(rendu({ valeur: '24' })).toContain('value="24"');
  });
});

describe('ChampNombre transmet la même valeur brute qu\'avant', () => {
  it('retire les espaces des milliers et ce qui n\'est pas un chiffre', () => {
    expect(nettoyer(`5${F}000${F}000`, false)).toBe('5000000');
    expect(nettoyer('5 000 000', false)).toBe('5000000');
    expect(nettoyer('abc12', false)).toBe('12');
    expect(nettoyer('0005', false)).toBe('5');
    expect(nettoyer('', false)).toBe('');
  });

  it('accepte la virgule comme le point pour un taux, et rend un point', () => {
    expect(nettoyer('8,5', true)).toBe('8.5');
    expect(nettoyer('8.5', true)).toBe('8.5');
    expect(nettoyer('8,', true)).toBe('8.');
    expect(nettoyer('1,2,3', true)).toBe('1.23');
    expect(Number(nettoyer('8,5', true))).toBe(8.5);
  });

  it('réaffiche la saisie en cours sans la déformer', () => {
    expect(afficher('8.', true, false)).toBe('8,');
    expect(afficher('1234567', false, true)).toBe(`1${F}234${F}567`);
    expect(afficher('', false, true)).toBe('');
  });
});
