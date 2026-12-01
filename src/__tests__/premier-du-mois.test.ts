import { describe, expect, it } from 'vitest';
import { premierDuMois } from '@/lib/typographie-fr';
import { premierDuMois as premierDuMoisCorbeille } from '@/lib/corbeille/libelles';
import {
  adminPremiumGrantedEmail,
  invoiceEmail,
  paymentConfirmationEmail,
  subscriptionExpirationWarningEmail,
  subscriptionExpiredEmail,
} from '@/lib/email-templates';

// Espaces insécables et entités ramenés à une espace simple, pour lire le texte.
const lisible = (html: string) => html.replace(/&nbsp;| | /g, ' ');

describe('premierDuMois : le premier jour du mois en ordinal', () => {
  it('écrit « 1er » devant un mois, long ou abrégé, avec ou sans jour de la semaine', () => {
    expect(premierDuMois('1 décembre 2027')).toBe('1er décembre 2027');
    expect(premierDuMois('mardi 1 décembre')).toBe('mardi 1er décembre');
    expect(premierDuMois('1 déc. 2026, 14:05')).toBe('1er déc. 2026, 14:05');
    expect(premierDuMois('1 janvier 2027')).toBe('1er janvier 2027');
    expect(premierDuMois('du 1 août 2026 au 1 août 2027')).toBe('du 1er août 2026 au 1er août 2027');
  });

  it('ne touche ni aux autres jours ni aux nombres', () => {
    for (const s of ['11 décembre 2027', '21 décembre 2027', '31 décembre', 'mardi 15 décembre', '1 500 FCFA', '1 an']) {
      expect(premierDuMois(s)).toBe(s);
    }
  });

  it('la corbeille garde la même règle', () => {
    expect(premierDuMoisCorbeille('1 novembre 2026 à 17:45')).toBe('1er novembre 2026 à 17:45');
  });
});

describe('dates des mails : « 1er » et heure de Niamey', () => {
  it('bienvenue Premium : accès jusqu’au 1er décembre 2027', () => {
    const { html } = paymentConfirmationEmail('Raouf', 'premium', 'annual', '2027-12-01T12:00:00Z');
    expect(lisible(html)).toContain('1er décembre 2027');
    expect(lisible(html)).not.toMatch(/[^0-9]1 décembre 2027/);
  });

  it('une échéance à 23 h 30 UTC tombe déjà le lendemain à Niamey, comme sur Mon compte', () => {
    const { html } = paymentConfirmationEmail('Raouf', 'premium', 'annual', '2027-11-30T23:30:00Z');
    expect(lisible(html)).toContain('1er décembre 2027');
    expect(lisible(html)).not.toContain('30 novembre 2027');
  });

  it('fin proche, fin d’accès, accès offert et facture', () => {
    expect(lisible(subscriptionExpirationWarningEmail('Raouf', '2027-01-01T08:00:00Z').html)).toContain('1er janvier 2027');
    expect(lisible(subscriptionExpiredEmail('Raouf', '2027-03-01T08:00:00Z').html)).toContain('1er mars 2027');
    const offert = lisible(adminPremiumGrantedEmail('Raouf', '2026-12-01T08:00:00Z', '2027-06-01T08:00:00Z').html);
    expect(offert).toContain('1er décembre 2026');
    expect(offert).toContain('1er juin 2027');
    const facture = lisible(invoiceEmail({
      customerName: 'Raouf',
      invoiceNumber: 'FAC-2026-0001',
      amountXof: 25000,
      paidAt: '2026-12-01T09:00:00Z',
      periodStart: '2026-12-01T09:00:00Z',
      periodEnd: '2027-12-01T09:00:00Z',
      downloadUrl: 'https://nfireport.com/api/invoices/x/download',
    }).html);
    expect(facture).toContain('du 1er décembre 2026 au 1er décembre 2027');
  });
});
