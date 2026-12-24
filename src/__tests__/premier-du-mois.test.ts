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

const PAIEMENT = { name: 'Lecteur', billingCycle: 'yearly', amount: 50000, reference: 'NFI-0000000000000001', paidAt: '2026-12-01T09:00:00Z' };

describe('dates des mails : « 1er » et heure de Niamey', () => {
  it('paiement reçu : accès jusqu’au 1er décembre 2027, payé le 1er décembre 2026', () => {
    const { html } = paymentConfirmationEmail({ ...PAIEMENT, expiresAt: '2027-12-01T12:00:00Z' });
    expect(lisible(html)).toContain('1er décembre 2027');
    expect(lisible(html)).toContain('1er décembre 2026');
    expect(lisible(html)).not.toMatch(/[^0-9]1 décembre 2027/);
  });

  it('une échéance à 23 h 30 UTC tombe déjà le lendemain à Niamey, comme sur Mon compte', () => {
    const { html } = paymentConfirmationEmail({ ...PAIEMENT, expiresAt: '2027-11-30T23:30:00Z' });
    expect(lisible(html)).toContain('1er décembre 2027');
    expect(lisible(html)).not.toContain('30 novembre 2027');
  });

  it('le jour de la fin, l’heure est celle de Niamey', () => {
    const texte = (html: string) => lisible(html).replace(/<[^>]+>/g, '');
    expect(texte(subscriptionExpirationWarningEmail('Lecteur', '2027-03-07T13:32:00Z', 0, 'monthly').html)).toContain('prend fin aujourd’hui, à 14 h 32');
    expect(texte(subscriptionExpirationWarningEmail('Lecteur', '2027-03-07T02:05:00Z', 0, 'monthly', true).html)).toContain('a pris fin aujourd’hui, à 3 h 05');
  });

  it('fin proche, fin d’accès, accès offert et facture certifiée', () => {
    expect(lisible(subscriptionExpirationWarningEmail('Lecteur', '2027-01-01T08:00:00Z', 7, 'yearly').html)).toContain('1er janvier 2027');
    expect(lisible(subscriptionExpiredEmail('Lecteur', '2027-03-01T08:00:00Z', 'monthly').html)).toContain('1er mars 2027');
    const offert = lisible(adminPremiumGrantedEmail('Lecteur', '2026-12-01T08:00:00Z', '2027-06-01T08:00:00Z').html);
    expect(offert).toContain('1er décembre 2026');
    expect(offert).toContain('1er juin 2027');
    const facture = lisible(invoiceEmail({
      customerName: 'Lecteur',
      amountXof: 50000,
      paidAt: '2026-12-01T09:00:00Z',
      billingCycle: 'yearly',
      reference: 'NFI-0000000000000001',
      downloadUrl: 'https://nfireport.com/api/invoices/x/download',
    }).html);
    expect(facture).toContain('1er décembre 2026');
    expect(facture).toContain('50 000 FCFA');
    // La TVA ne regarde pas l'abonné (Le propriétaire, 07/12/2026) : seule la facture certifiée la détaille.
    expect(facture).not.toContain('TVA');
  });
});
