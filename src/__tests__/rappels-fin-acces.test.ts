import { describe, expect, it } from 'vitest';
import { ecartEnJours, jourANiamey, rappelDuJour } from '@/lib/paiement/rappels';

/**
 * Les rappels de fin d'accès NFI+ (décision du propriétaire du 07/12/2026) : 7 jours
 * avant pour 3 mois et 1 an, 3 jours avant, le jour même, 3 jours après.
 * La tâche tourne à 9 h à Niamey (8 h UTC) et compte en jours de Niamey.
 */

const NEUF_HEURES = new Date('2027-03-01T08:00:00Z');

function acces(fin: string, statut = 'active', debut: string | null = '2026-03-01T08:00:00Z') {
  return { subscription_status: statut, subscription_start: debut, subscription_end: fin };
}

describe('jours de calendrier à Niamey', () => {
  it('23 h 30 UTC est déjà le lendemain à Niamey', () => {
    expect(jourANiamey(new Date('2027-02-28T23:30:00Z'))).toBe('2027-03-01');
    expect(ecartEnJours('2027-02-28', '2027-03-07')).toBe(7);
  });
});

describe('rappelDuJour', () => {
  it('7 jours avant : pour 1 an et 3 mois, jamais pour 1 mois', () => {
    const fin = '2027-03-08T15:00:00Z';
    expect(rappelDuJour(acces(fin), NEUF_HEURES, 'yearly')).toBe('j-7');
    expect(rappelDuJour(acces(fin), NEUF_HEURES, 'quarterly')).toBe('j-7');
    expect(rappelDuJour(acces(fin, 'active', '2027-02-08T15:00:00Z'), NEUF_HEURES, 'monthly')).toBeNull();
  });

  it('7 jours avant, un mois prolongé reste un mois : pas de rappel à 7 jours', () => {
    // Prolongé : le début est la date du dernier paiement, la fin est loin.
    expect(rappelDuJour(acces('2027-03-08T15:00:00Z', 'active', '2027-01-05T10:00:00Z'), NEUF_HEURES, 'monthly')).toBeNull();
  });

  it('7 jours avant, un accès offert sans formule suit sa durée', () => {
    expect(rappelDuJour(acces('2027-03-08T15:00:00Z', 'active', '2026-12-08T15:00:00Z'), NEUF_HEURES, null)).toBe('j-7');
    expect(rappelDuJour(acces('2027-03-08T15:00:00Z', 'active', '2027-02-22T15:00:00Z'), NEUF_HEURES, null)).toBeNull();
  });

  it('3 jours avant, quelle que soit la formule', () => {
    expect(rappelDuJour(acces('2027-03-04T22:00:00Z'), NEUF_HEURES, 'monthly')).toBe('j-3');
  });

  it('le jour même : avant la fin (actif) comme après (déjà expiré par la tâche de nuit)', () => {
    expect(rappelDuJour(acces('2027-03-01T20:00:00Z'), NEUF_HEURES, 'monthly')).toBe('j0');
    expect(rappelDuJour(acces('2027-03-01T03:00:00Z', 'expired'), NEUF_HEURES, 'monthly')).toBe('j0');
  });

  it('3 jours après, seulement si l’accès n’a pas été prolongé', () => {
    expect(rappelDuJour(acces('2027-02-26T10:00:00Z', 'expired'), NEUF_HEURES, 'monthly')).toBe('j+3');
    // Prolongé entre-temps : la fin a changé, il n'y a plus rien à rappeler pour l'ancienne.
    expect(rappelDuJour(acces('2027-03-26T10:00:00Z'), NEUF_HEURES, 'monthly')).toBeNull();
  });

  it('aucun rappel les autres jours, ni pour un accès coupé à la main', () => {
    expect(rappelDuJour(acces('2027-03-06T10:00:00Z'), NEUF_HEURES, 'yearly')).toBeNull();
    expect(rappelDuJour(acces('2027-03-04T10:00:00Z', 'inactive'), NEUF_HEURES, 'yearly')).toBeNull();
    expect(rappelDuJour({ subscription_status: 'active', subscription_start: null, subscription_end: null }, NEUF_HEURES)).toBeNull();
  });
});
