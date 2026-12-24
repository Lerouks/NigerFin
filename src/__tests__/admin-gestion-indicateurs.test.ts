import { describe, expect, it } from 'vitest';
import { getIPayChargeAmount } from '@/config/pricing';
import {
  calendrierNiamey,
  cleJourNiamey,
  cleMoisNiamey,
  derniersJoursNiamey,
  derniersMoisNiamey,
  encaisseDuMois,
  encaisseEntre,
  encaisseParMois,
  evolution,
  periodesNiamey,
  type PaiementVerifie,
} from '@/app/api/admin/overview/indicateurs';
import { etapesDuMois, pour100, rapportPour100 } from '@/app/admin/audience/entonnoir';

/**
 * Les mesures communes du Cockpit, d'Argent, d'Audience et des Statistiques
 * (constats A14, A15, A36 et A37 du 23/12/2026).
 */

const iso = (d: Date) => d.toISOString();

describe('le calendrier de Niamey (UTC+1, sans heure d’été)', () => {
  it('le 1er janvier à 0 h 30 à Niamey, « aujourd’hui » et « ce mois » sont déjà janvier', () => {
    // 23 h 30 UTC le 31 décembre : le serveur, à l'heure UTC, comptait encore décembre.
    const instant = new Date('2026-12-31T23:30:00.000Z');
    expect(calendrierNiamey(instant)).toEqual({ annee: 2027, mois: 0, jour: 1 });
    const p = periodesNiamey(instant);
    expect(iso(p.debutJour)).toBe('2026-12-31T23:00:00.000Z');
    expect(iso(p.debutMois)).toBe('2026-12-31T23:00:00.000Z');
    expect(iso(p.debutHier)).toBe('2026-12-30T23:00:00.000Z');
    expect(iso(p.debutMoisPrecedent)).toBe('2026-11-30T23:00:00.000Z');
    expect(cleMoisNiamey(instant)).toBe('2027-01');
    expect(cleJourNiamey(instant)).toBe('2027-01-01');
  });

  it('à 0 h 30 UTC, il est 1 h 30 à Niamey : la journée a commencé à 23 h UTC la veille', () => {
    const p = periodesNiamey(new Date('2026-12-23T00:30:00.000Z'));
    expect(iso(p.debutJour)).toBe('2026-12-22T23:00:00.000Z');
    expect(iso(p.debutMois)).toBe('2026-11-30T23:00:00.000Z');
  });

  it('les sept derniers jours se suivent sans trou, aujourd’hui compris', () => {
    const jours = derniersJoursNiamey(new Date('2026-12-23T12:00:00.000Z'), 7);
    expect(jours.map((j) => j.cle)).toEqual([
      '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23',
    ]);
    for (let i = 1; i < jours.length; i++) expect(iso(jours[i]!.debut)).toBe(iso(jours[i - 1]!.fin));
    expect(iso(jours[6]!.fin)).toBe('2026-12-23T23:00:00.000Z');
  });

  it('les six derniers mois franchissent l’année, avec leur libellé français', () => {
    const mois = derniersMoisNiamey(new Date('2027-01-05T12:00:00.000Z'), 6);
    expect(mois.map((m) => m.cle)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
    expect(mois[5]!.libelle).toBe('janv. 27');
    expect(iso(mois[4]!.debut)).toBe('2026-11-30T23:00:00.000Z');
    expect(iso(mois[4]!.fin)).toBe('2026-12-31T23:00:00.000Z');
  });
});

describe('évolution d’une période à l’autre', () => {
  it('est inconnue (null) quand la période précédente vaut zéro : plus de « +100 % » inventé', () => {
    expect(evolution(10, 0)).toBeNull();
    expect(evolution(0, 0)).toBeNull();
  });

  it('se calcule en pour cent, arrondie à l’unité', () => {
    expect(evolution(15, 10)).toBe(50);
    expect(evolution(5, 10)).toBe(-50);
    expect(evolution(10, 3)).toBe(233);
  });
});

describe('l’encaissé : ce que NFI reçoit, frais d’iPay déduits, au mois de la validation à Niamey', () => {
  const paiement = (montant: number, methode: string, validation: string): PaiementVerifie => ({
    user_id: null,
    amount: montant,
    billing_cycle: 'monthly',
    payment_method: methode,
    created_at: validation,
    verified_at: validation,
    subscription_expires_at: null,
  });

  const paiements = [
    paiement(5000, 'ipaymoney', '2026-12-10T09:00:00.000Z'),
    paiement(13500, 'nita', '2026-12-15T09:00:00.000Z'),
    // 23 h 30 UTC le 30 novembre : 0 h 30 le 1er décembre à Niamey.
    paiement(5000, 'ipaymoney', '2026-11-30T23:30:00.000Z'),
    paiement(50000, 'ipaymoney', '2026-11-12T09:00:00.000Z'),
  ];

  it('déduit les frais d’iPay et range chaque paiement dans son mois de Niamey', () => {
    const recu5000 = getIPayChargeAmount(5000);
    expect(recu5000).toBeLessThan(5000);
    const parMois = encaisseParMois(paiements);
    expect(parMois['2026-12']).toBe(recu5000 + 13500 + recu5000);
    expect(parMois['2026-11']).toBe(getIPayChargeAmount(50000));
    expect(encaisseDuMois(paiements, new Date('2026-12-23T12:00:00.000Z'))).toBe(parMois['2026-12']);
  });

  it('compte une tranche de debut (compris) à fin (exclue)', () => {
    const debut = new Date('2026-11-30T23:00:00.000Z');
    const fin = new Date('2026-12-10T09:00:00.000Z');
    expect(encaisseEntre(paiements, debut, fin)).toBe(getIPayChargeAmount(5000));
  });

  it('un mois sans paiement vaut zéro', () => {
    expect(encaisseDuMois(paiements, new Date('2027-03-01T12:00:00.000Z'))).toBe(0);
  });
});

describe('l’entonnoir du mois (Audience)', () => {
  it('ses trois étapes portent sur le même mois', () => {
    const [vues, inscrits, membres] = etapesDuMois({ viewsThisMonth: 2000, newUsersThisMonth: 50, newPremiumThisMonth: 3 });
    expect([vues.valeur, inscrits.valeur, membres.valeur]).toEqual([2000, 50, 3]);
    expect(vues.libelle).toBe('Pages vues');
    expect(inscrits.precision).toBe('comptes créés ce mois');
    expect(membres.libelle).toBe('Nouveaux membres NFI+');
  });

  it('un rapport sans base ne se calcule pas, et ne dépasse plus 100 par erreur de période', () => {
    expect(pour100(5, 0)).toBeNull();
    expect(pour100(null, 10)).toBeNull();
    expect(pour100(50, 2000)).toBe(2.5);
  });

  it('se lit comme un nombre pour 100, au pluriel à partir de deux', () => {
    expect(rapportPour100(2.5, 'inscription', 'inscriptions', 'pages vues')).toBe('2,5\u00a0inscriptions pour 100\u00a0pages vues');
    expect(rapportPour100(1, 'nouveau membre NFI+', 'nouveaux membres NFI+', 'inscrits')).toBe('1\u00a0nouveau membre NFI+ pour 100\u00a0inscrits');
    expect(rapportPour100(1.5, 'inscription', 'inscriptions', 'pages vues')).toBe('1,5\u00a0inscription pour 100\u00a0pages vues');
  });
});
