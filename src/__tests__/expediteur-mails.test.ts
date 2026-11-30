import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Tous les mails partent de « NFI REPORT <contact@nfireport.com> », une vraie
 * boîte (30/11/2026) : plus aucune adresse noreply@ dans le code du site.
 */

const envoyer = vi.fn(async (_m: Record<string, unknown>) => ({ data: { id: 'm1' }, error: null }));
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: envoyer };
  },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

import { sendTransactionalEmail } from '@/lib/email';
import { EXPEDITEUR } from '@/lib/emails/expediteur';

beforeEach(() => {
  envoyer.mockClear();
  process.env.RESEND_API_KEY = 're_test';
});

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
}

describe('l’expéditeur des mails', () => {
  it('est NFI REPORT, depuis contact@nfireport.com', () => {
    expect(EXPEDITEUR).toBe('NFI REPORT <contact@nfireport.com>');
  });

  it('signe chaque mail du site, et les réponses vont à contact@', async () => {
    await sendTransactionalEmail({ to: 'lecteur@exemple.test', subject: 'Bienvenue', html: '<p>Bonjour</p>' });
    expect(envoyer.mock.calls[0]![0]).toMatchObject({ from: 'NFI REPORT <contact@nfireport.com>', replyTo: 'contact@nfireport.com' });
  });

  it('plus aucune adresse noreply@ dans le code du site', () => {
    const coupables = fichiers(join(process.cwd(), 'src'))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('expediteur-mails.test.ts'))
      .filter((f) => readFileSync(f, 'utf8').includes('noreply@nfireport.com'));
    expect(coupables).toEqual([]);
  });
});
