import { describe, expect, it } from 'vitest';
import { invoiceEmail, paymentConfirmationEmail } from '@/lib/email-templates';

// La référence d'un paiement (NFI- et 16 signes, insécable) ne tient pas à côté
// de son libellé sur un téléphone de 375 ou 390 px : dans une ligne ordinaire
// de la fiche, elle élargissait tout le mail à 413 px (11/12/2026). Elle ferme
// donc la fiche sur toute sa largeur, sous son libellé.
const reference = 'NFI-3F2A9C1B0D4E5F60';
const mails = {
  'paiement reçu': paymentConfirmationEmail({
    name: 'Aïcha',
    billingCycle: 'yearly',
    expiresAt: '2027-12-11T10:00:00.000Z',
    amount: 50000,
    reference,
    paidAt: '2026-12-11T10:00:00.000Z',
  }).html,
  'facture certifiée': invoiceEmail({
    customerName: 'Aïcha',
    amountXof: 50000,
    paidAt: '2026-12-11T10:00:00.000Z',
    billingCycle: 'yearly',
    reference,
    downloadUrl: 'https://nfireport.com/compte/factures',
  }).html,
};

describe('la référence du paiement dans la fiche des mails', () => {
  for (const [nom, html] of Object.entries(mails)) {
    it(`${nom} : sur toute la largeur de la fiche, jamais à côté de son libellé`, () => {
      const pied = html.match(/<td colspan="2"[^>]*class="fp\b[\s\S]*?<\/td>/)?.[0] ?? '';
      expect(pied).toContain('Référence');
      expect(pied).toContain(reference);
      const cellulesValeur = html.match(/<td[^>]*class="fv\b[\s\S]*?<\/td>/g) ?? [];
      expect(cellulesValeur.some((c) => c.includes(reference))).toBe(false);
    });
  }
});
