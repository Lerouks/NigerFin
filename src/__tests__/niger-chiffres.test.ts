import { describe, it, expect } from 'vitest';
import {
  CHIFFRES_CLES,
  DETTE_PUBLIQUE,
  NIGER_CHIFFRES_MIS_A_JOUR,
  NIGER_CHIFFRES_VALABLES_JUSQU_AU,
  SECTEURS_PIB,
  chiffresNigerAJour,
  pourcentFr,
  secteurFr,
  villeDuSiege,
} from '@/data/niger-chiffres';

describe('Chiffres de la page Niger : sourcés, datés, cohérents', () => {
  it('chaque chiffre clé porte une source', () => {
    for (const c of CHIFFRES_CLES) expect(c.source.length).toBeGreaterThan(2);
  });

  it('la date de mise à jour est une vraie date', () => {
    expect(Number.isNaN(Date.parse(NIGER_CHIFFRES_MIS_A_JOUR))).toBe(false);
  });

  it('les chiffres se cachent seuls après leur date de validité, heure de Niamey', () => {
    expect(NIGER_CHIFFRES_VALABLES_JUSQU_AU).toBe('2027-06-30');
    expect(chiffresNigerAJour(new Date('2026-12-26T12:00:00+01:00'))).toBe(true);
    expect(chiffresNigerAJour(new Date('2027-06-30T23:59:00+01:00'))).toBe(true);
    expect(chiffresNigerAJour(new Date('2027-07-01T00:00:00+01:00'))).toBe(false);
  });

  it('les trois secteurs font tout le PIB', () => {
    const total = SECTEURS_PIB.reduce((s, x) => s + x.part, 0);
    expect(total).toBeCloseTo(100, 0);
  });

  it('la dette extérieure et intérieure font la dette totale', () => {
    expect(DETTE_PUBLIQUE.exterieure + DETTE_PUBLIQUE.interieure).toBeCloseTo(DETTE_PUBLIQUE.totale, 1);
    expect(DETTE_PUBLIQUE.totale).toBeLessThan(DETTE_PUBLIQUE.plafondUemoa);
  });

  it('aucun chiffre clé ne porte une année antérieure à 2025 (règle du 26/11/2026)', () => {
    for (const c of CHIFFRES_CLES) {
      const texte = [c.libelle, c.valeur, c.complement, c.source].join(' ');
      for (const annee of texte.match(/\b(?:19|20)\d{2}\b/g) ?? []) expect(Number(annee)).toBeGreaterThanOrEqual(2025);
    }
  });

  it('la croissance et l’inflation disent leur mesure, et chaque chiffre a son pourcentage', () => {
    const parLibelle = new Map(CHIFFRES_CLES.map((c) => [c.libelle, c]));
    expect(parLibelle.get('Croissance 2025')).toMatchObject({ valeur: '+6,9\u00a0%', complement: 'du PIB réel' });
    expect(parLibelle.get('Inflation 2025')).toMatchObject({ valeur: '\u22124,7\u00a0%', complement: 'en moyenne annuelle' });
    for (const c of CHIFFRES_CLES) if (c.valeur.endsWith('%')) expect(c.valeur).toMatch(/\d\u00a0%$/);
  });
});

describe('Écriture à la française', () => {
  it('pourcentage avec virgule et espace insécable', () => {
    expect(pourcentFr(47.4)).toBe('47,4\u00a0%');
    expect(pourcentFr(19)).toBe('19,0\u00a0%');
  });

  it('secteurs : « & » devient « et », sans majuscule à l\u2019anglaise', () => {
    expect(secteurFr('Mines & Ressources')).toBe('Mines et ressources');
    expect(secteurFr('Pétrole & Énergie')).toBe('Pétrole et énergie');
    expect(secteurFr('Agriculture & Agroalimentaire')).toBe('Agriculture et agroalimentaire');
    expect(secteurFr('Télécommunications')).toBe('Télécommunications');
    expect(secteurFr('Mines, BTP & Industrie')).toBe('Mines, BTP et industrie');
  });

  it('ville du siège sans le pays', () => {
    expect(villeDuSiege('Arlit, Niger')).toBe('Arlit');
    expect(villeDuSiege('Niamey')).toBe('Niamey');
    expect(villeDuSiege(null)).toBe('');
  });
});
