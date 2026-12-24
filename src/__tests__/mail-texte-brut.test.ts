import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * La version texte des mails (lue par les messageries sans HTML et par
 * certains aperçus) : rien de collé, pas de « mailto: », pas de ligne vide
 * faite d'une espace (1er décembre 2026).
 */

const envoyer = vi.fn(async (_m: Record<string, unknown>) => ({ data: { id: 'm1' }, error: null }));
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: envoyer };
  },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

import { sendTransactionalEmail } from '@/lib/email';
import { paymentConfirmationEmail, waitlistConfirmationEmail } from '@/lib/email-templates';

beforeEach(() => {
  envoyer.mockClear();
  process.env.RESEND_API_KEY = 're_test';
});

async function texteDe(html: string): Promise<string> {
  await sendTransactionalEmail({ to: 'lecteur@exemple.test', subject: 'Essai', html });
  return String(envoyer.mock.calls[0]![0].text).replace(/ | /g, ' ');
}

describe('la version texte des mails', () => {
  it('écrit la fiche « libellé : valeur » et sépare le numéro du titre', async () => {
    const { html } = paymentConfirmationEmail({
      name: 'Lecteur',
      billingCycle: 'yearly',
      expiresAt: '2027-12-01T12:00:00Z',
      amount: 50000,
      reference: 'NFI-0000000000000001',
      paidAt: '2026-12-01T09:00:00Z',
    });
    const texte = await texteDe(html);
    expect(texte).toContain('Formule : NFI+, 1 an');
    expect(texte).toContain('Accès jusqu’au : 1er décembre 2027');
    expect(texte).toContain('Référence : NFI-0000000000000001');
    expect(texte).toContain('1 Les articles réservés');
    expect(texte).toContain('4 Les leçons réservées');
    expect(texte).toContain('Lire les articles : https://nfireport.com/articles');
  });

  it('donne l’adresse de contact sans « mailto: »', async () => {
    const texte = await texteDe('<p><a href="mailto:contact@nfireport.com">Contact</a></p>');
    expect(texte).toBe('Contact : contact@nfireport.com');
    envoyer.mockClear();
    const desabo = await texteDe('<p><a href="mailto:contact@nfireport.com?subject=Se%20d%C3%A9sabonner">Se désabonner</a></p>');
    expect(desabo).toBe('Se désabonner : contact@nfireport.com');
  });

  it('garde l’adresse complète d’un lien web, paramètres compris', async () => {
    const texte = await texteDe('<p><a href="https://wa.me/?text=NFI%20REPORT">Partager sur WhatsApp</a></p>');
    expect(texte).toBe('Partager sur WhatsApp : https://wa.me/?text=NFI%20REPORT');
  });

  it('aucune ligne ne commence ni ne finit par une espace', async () => {
    const { html } = paymentConfirmationEmail({
      name: 'Lecteur',
      billingCycle: 'monthly',
      expiresAt: '2027-02-01T12:00:00Z',
      amount: 5000,
      reference: 'NFI-0000000000000002',
      paidAt: '2027-01-01T12:00:00Z',
    });
    const texte = await texteDe(html);
    for (const ligne of texte.split('\n')) expect(ligne).toBe(ligne.trim());
    expect(texte).not.toMatch(/\n{3,}/);
  });

  it('garde les liens des réseaux, que le mail montre en logos', async () => {
    const texte = await texteDe(waitlistConfirmationEmail().html);
    expect(texte).toMatch(/Facebook : https:\/\/\S+/);
    expect(texte).toMatch(/Instagram : https:\/\/\S+/);
  });
});
