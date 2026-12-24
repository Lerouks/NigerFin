import { describe, expect, it } from 'vitest';
import { BILLING_OPTIONS } from '@/config/pricing';
import { dureeFormule, libelleFormule } from '@/lib/emails/textes';
import { paymentConfirmationEmail } from '@/lib/email-templates';

/**
 * Le paiement écrit « monthly », « quarterly » ou « yearly ». Jusqu'au
 * 01/12/2026, « yearly » tombait dans le cas par défaut : la bienvenue Premium
 * d'un abonné d'un an disait « Premium, 1 mois » et sa facture « mensuel ».
 */

const lisible = (html: string) => html.replace(/&nbsp;| | /g, ' ');
const attendu = { monthly: ['1 mois', 'mensuel'], quarterly: ['3 mois', 'trimestriel'], yearly: ['1 an', 'annuel'] } as const;

describe('chaque formule vendue a sa durée et son nom', () => {
  it('pour toutes les formules de la grille de prix', () => {
    for (const option of BILLING_OPTIONS) {
      expect(dureeFormule(option.cycle)).toBe(attendu[option.cycle][0]);
      expect(libelleFormule(option.cycle)).toBe(attendu[option.cycle][1]);
    }
  });

  it('les anciennes valeurs restent lues', () => {
    expect(dureeFormule('annual')).toBe('1 an');
    expect(dureeFormule('semi_annual')).toBe('6 mois');
    expect(libelleFormule('annual')).toBe('annuel');
    expect(libelleFormule(undefined)).toBe('mensuel');
  });

  it('le mail « paiement reçu » d’un abonné d’un an dit « NFI+, 1 an »', () => {
    const paiement = { name: 'Lecteur', amount: 50000, reference: 'NFI-0000000000000001', paidAt: '2026-12-01T12:00:00Z' };
    expect(lisible(paymentConfirmationEmail({ ...paiement, billingCycle: 'yearly', expiresAt: '2027-12-01T12:00:00Z' }).html)).toContain('NFI+, 1 an');
    expect(lisible(paymentConfirmationEmail({ ...paiement, billingCycle: 'quarterly', amount: 13500, expiresAt: '2027-03-01T12:00:00Z' }).html)).toContain('NFI+, 3 mois');
  });
});
