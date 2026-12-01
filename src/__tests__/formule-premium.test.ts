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

  it('la bienvenue Premium d’un abonné d’un an dit « 1 an »', () => {
    expect(lisible(paymentConfirmationEmail('Raouf', 'premium', 'yearly', '2027-12-01T12:00:00Z').html)).toContain('Premium, 1 an');
    expect(lisible(paymentConfirmationEmail('Raouf', 'premium', 'quarterly', '2027-03-01T12:00:00Z').html)).toContain('Premium, 3 mois');
  });
});
