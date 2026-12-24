import { describe, expect, it } from 'vitest';
import {
  JOURS_MAX,
  compte,
  dateDeFin,
  dureeValide,
  finApresRetrait,
  finEnCours,
  joursRetirables,
  joursValides,
  periodeOfferte,
} from '@/app/admin/audience/utilisateurs/acces';

/**
 * Les règles d'un accès NFI+ ouvert, prolongé ou raccourci depuis l'admin
 * (constat A2 du 23/12/2026). L'écran annonçait une date de fin comptée depuis
 * aujourd'hui quand le serveur prolongeait depuis la fin en cours, et « -5 »
 * jours offrait un mois entier, mail compris.
 */

const MAINTENANT = new Date('2026-12-23T10:00:00.000Z');
const UN_JOUR = 24 * 60 * 60 * 1000;

/** Texte lu, insécables ramenées à des espaces. */
const lu = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');

describe('saisie des jours et des mois', () => {
  it('accepte un entier de 1 à 366, et rien d’autre', () => {
    expect(joursValides('5')).toBe(5);
    expect(joursValides(' 12 ')).toBe(12);
    expect(joursValides(366)).toBe(JOURS_MAX);
    for (const refuse of ['-5', '0', '367', '2,5', '2.5', '1e2', 'abc', '', null, undefined, -5, 0, 2.5]) {
      expect(joursValides(refuse), String(refuse)).toBeNull();
    }
  });

  it('n’accepte que les durées proposées : 1, 3, 6 ou 12 mois', () => {
    for (const mois of [1, 3, 6, 12]) {
      expect(dureeValide(String(mois))).toBe(mois);
      expect(dureeValide(mois)).toBe(mois);
    }
    for (const refuse of ['2', '-1', '0', '24', 'un', '', null]) {
      expect(dureeValide(refuse), String(refuse)).toBeNull();
    }
  });
});

describe('période offerte', () => {
  const actif = { subscription_status: 'active', subscription_end: '2027-01-12T10:00:00.000Z' };

  it('prolonge un accès qui court encore depuis sa fin, pas depuis aujourd’hui', () => {
    // L'exemple du constat : fin le 12 janvier, un mois offert le 23 décembre.
    const periode = periodeOfferte(actif, { mois: 1 }, MAINTENANT);
    expect(periode.prolonge).toBe(true);
    expect(periode.fin.toISOString()).toBe('2027-02-12T10:00:00.000Z');
    expect(periode.debut.toISOString()).toBe(MAINTENANT.toISOString());
  });

  it('ajoute des jours à la fin en cours', () => {
    expect(periodeOfferte(actif, { jours: 10 }, MAINTENANT).fin.toISOString()).toBe('2027-01-22T10:00:00.000Z');
  });

  it('repart de maintenant pour un accès expiré, coupé ou déjà fini', () => {
    for (const acces of [
      { subscription_status: 'expired', subscription_end: '2027-01-12T10:00:00.000Z' },
      { subscription_status: 'inactive', subscription_end: '2027-01-12T10:00:00.000Z' },
      { subscription_status: 'active', subscription_end: '2026-12-01T10:00:00.000Z' },
      { subscription_status: 'active', subscription_end: null },
      null,
    ]) {
      const periode = periodeOfferte(acces, { mois: 3 }, MAINTENANT);
      expect(periode.prolonge).toBe(false);
      expect(periode.fin.toISOString()).toBe('2027-03-23T10:00:00.000Z');
    }
  });

  it('ne voit un accès en cours que s’il est actif avec une fin future', () => {
    expect(finEnCours(actif, MAINTENANT)?.toISOString()).toBe('2027-01-12T10:00:00.000Z');
    expect(finEnCours({ subscription_status: 'active', subscription_end: 'pas une date' }, MAINTENANT)).toBeNull();
  });
});

describe('retrait de jours', () => {
  // Il reste dix jours et demi.
  const acces = {
    subscription_status: 'active',
    subscription_end: new Date(MAINTENANT.getTime() + 10.5 * UN_JOUR).toISOString(),
  };

  it('recule la fin du nombre de jours retirés', () => {
    const fin = finApresRetrait(acces, 3, MAINTENANT);
    expect(fin?.toISOString()).toBe(new Date(MAINTENANT.getTime() + 7.5 * UN_JOUR).toISOString());
  });

  it('ne coupe jamais l’accès : la fin reste dans le futur, sinon le retrait est refusé', () => {
    expect(joursRetirables(acces, MAINTENANT)).toBe(10);
    expect(finApresRetrait(acces, 10, MAINTENANT)!.getTime()).toBeGreaterThan(MAINTENANT.getTime());
    expect(finApresRetrait(acces, 11, MAINTENANT)).toBeNull();
  });

  it('trois jours pile restants : on peut en retirer deux, pas trois', () => {
    const troisJours = { subscription_status: 'active', subscription_end: new Date(MAINTENANT.getTime() + 3 * UN_JOUR).toISOString() };
    expect(joursRetirables(troisJours, MAINTENANT)).toBe(2);
    expect(finApresRetrait(troisJours, 3, MAINTENANT)).toBeNull();
  });

  it('rien à retirer d’un accès qui ne court pas', () => {
    const expire = { subscription_status: 'expired', subscription_end: acces.subscription_end };
    expect(joursRetirables(expire, MAINTENANT)).toBe(0);
    expect(finApresRetrait(expire, 1, MAINTENANT)).toBeNull();
  });
});

describe('textes de la fiche', () => {
  it('écrit la date de fin à l’heure de Niamey, avec le 1er du mois', () => {
    expect(lu(dateDeFin('2027-02-12T10:00:00.000Z'))).toBe('12 février 2027');
    // 23 h 30 à Paris et à Londres le 31 janvier, mais déjà le 1er février à Niamey.
    expect(lu(dateDeFin('2027-01-31T23:30:00.000Z'))).toBe('1er février 2027');
    expect(dateDeFin('2027-02-12T10:00:00.000Z')).not.toMatch(/ /);
  });

  it('accorde au pluriel à partir de deux, et sépare les milliers', () => {
    expect(lu(compte(0, 'utilisateur', 'utilisateurs'))).toBe('0 utilisateur');
    expect(lu(compte(1, 'utilisateur', 'utilisateurs'))).toBe('1 utilisateur');
    expect(lu(compte(57, 'utilisateur', 'utilisateurs'))).toBe('57 utilisateurs');
    expect(compte(1234, 'utilisateur', 'utilisateurs')).toBe('1\u202f234\u00a0utilisateurs');
  });
});
