import { describe, expect, it } from 'vitest';
import { dateACorriger, dateDuMail, estUnLundi, jourEnLettres, lireDate, veilleDeBourse } from '../brief/jour';
import { aVerifier } from '@/app/admin/newsletter/[id]/edit/ApercuBrief';
import { NUMERO_EXEMPLE } from '../brief/exemple';
import { briefVide } from '../brief/types';

describe('le jour d’un numéro se lit dans la date en haut du mail', () => {
  it('écrit la date à la française', () => {
    expect(dateDuMail('2027-01-04')).toBe('Lundi 4 janvier 2027');
    expect(dateDuMail('2027-01-01')).toBe('Vendredi 1er janvier 2027');
    expect(jourEnLettres('2026-12-11')).toBe('vendredi 11 décembre');
  });

  it.each([
    ['Lundi 4 janvier 2027', '2027-01-04'],
    ['lundi 1er février 2027', '2027-02-01'],
    ['Lundi\u00a04\u00a0janvier\u00a02027', '2027-01-04'],
    ['Édition spéciale du 6 août 2027', '2027-08-06'],
    ['Lundi 31 février 2027', null],
    ['Lundi', null],
    ['', null],
  ])('lit « %s »', (libelle, date) => expect(lireDate(libelle)).toBe(date));

  it.each([
    ['Lundi 4 janvier 2027', true],
    ['4 janvier 2027', true],
    ['Lundi', true],
    ['Jeudi 7 janvier 2027', false],
    // Le calendrier l'emporte sur un jour mal tapé : le 5 est un mardi.
    ['Lundi 5 janvier 2027', false],
    ['Édition spéciale', false],
    ['', false],
  ])('« %s » est un lundi : %s', (libelle, oui) => expect(estUnLundi(libelle)).toBe(oui));

  it('donne la veille de Bourse, sans le samedi ni le dimanche', () => {
    expect(['2027-01-04', '2027-01-03', '2027-01-02', '2027-01-07', '2027-03-01'].map(veilleDeBourse)).toEqual(['2027-01-01', '2027-01-01', '2027-01-01', '2027-01-06', '2027-02-26']);
  });

  it('rend la date à écrire quand celle du mail est fausse', () => {
    expect(dateACorriger('Lundi 4 janvier 2027')).toBeNull();
    expect(dateACorriger('Lundi 4 janvier 2027', '2027-01-04T07:00:00+00:00')).toBeNull();
    expect(dateACorriger('Lundi 4 janvier 2027', '2027-01-07T07:00:00.000Z')).toBe('Jeudi 7 janvier 2027');
    expect(dateACorriger('Lundi 5 janvier 2027')).toBe('Mardi 5 janvier 2027');
    // Une date libre n'est pas une faute.
    expect(dateACorriger('Édition spéciale', '2027-01-07T07:00:00.000Z')).toBeNull();
  });
});

describe('ce qu’il reste à remplir avant l’envoi', () => {
  const envoi = { subject: 'Un objet', preheader: 'Un aperçu', date: 'Lundi 4 janvier 2027' };

  it('rien pour le numéro d’exemple, le lundi comme un autre jour', () => {
    for (const date of ['Lundi 4 janvier 2027', 'Jeudi 7 janvier 2027']) expect(aVerifier({ ...envoi, date }, NUMERO_EXEMPLE.brief)).toEqual([]);
  });

  it('la citation et son portrait, le lundi seulement', () => {
    const b = { ...NUMERO_EXEMPLE.brief, citation: briefVide().citation };
    expect(aVerifier(envoi, b)).toEqual(['La citation de la une']);
    expect(aVerifier(envoi, { ...b, citation: { texte: 'Une citation', auteur: 'Un auteur' } })).toEqual(['Le portrait de la une']);
    expect(aVerifier({ ...envoi, date: 'Jeudi 7 janvier 2027' }, b)).toEqual([]);
  });

  it('des cours trop vieux pour ce départ, et seulement ceux-là', () => {
    const avec = (au: string) => ({ ...NUMERO_EXEMPLE.brief, marches: { ...NUMERO_EXEMPLE.brief.marches, au } });
    expect(aVerifier({ ...envoi, depart: '2027-01-04T07:00:00+00:00' }, avec('2027-01-01'))).toEqual([]);
    expect(aVerifier({ ...envoi, depart: '2027-01-04T07:00:00+00:00' }, avec('2026-12-31'))).toEqual(['Les cours du vendredi 1er janvier']);
    expect(aVerifier({ ...envoi, date: 'Jeudi 7 janvier 2027' }, avec('2027-01-01'))).toEqual(['Les cours du mercredi 6 janvier']);
  });

  it('une info sans chiffre, un graphique sans chiffre, une date qui n’est pas celle du départ', () => {
    const b = structuredClone(NUMERO_EXEMPLE.brief);
    b.breves[0]!.chiffre = ' ';
    b.info.graphique!.barres[1]!.valeur = '';
    expect(aVerifier({ ...envoi, depart: '2027-01-07T07:00:00+00:00' }, b)).toEqual([
      'La date en haut du mail\u00a0: Jeudi 7 janvier 2027',
      'Le chiffre de «\u00a036 nouveaux puits de pétrole à Agadem\u00a0»',
      'Les chiffres du graphique',
    ]);
  });
});
