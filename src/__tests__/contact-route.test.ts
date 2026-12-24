import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Le formulaire de contact écrit à l'adresse tapée, que rien ne vérifie.
// Depuis le 11/12/2026, l'accusé de réception ne reprend rien de ce que la
// personne a écrit, et une même adresse n'en reçoit qu'un par jour.

const envois: { to: string; subject?: string; html: string; emailType: string }[] = [];
const compteurs = new Map<string, number>();
let resendRepond = true;

vi.mock('@/lib/supabase', () => ({ createServiceClient: vi.fn(() => null) }));
vi.mock('@/lib/turnstile', () => ({ jetonTurnstileValable: vi.fn(async () => true), MESSAGE_TURNSTILE: 'captcha' }));
vi.mock('@/lib/emails/overrides', () => ({ applyOverridesTo: vi.fn(async (_cle: string, mail: unknown) => mail) }));
vi.mock('@/lib/email', () => ({
  sendTransactionalEmail: vi.fn(async (mail: { to: string; html: string; emailType: string }) => {
    if (!resendRepond) return null;
    envois.push(mail);
    return { success: true };
  }),
}));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async (cle: string, limite: number) => {
    const n = compteurs.get(cle) ?? 0;
    if (n >= limite) return { limited: true, remaining: 0, resetAt: new Date() };
    compteurs.set(cle, n + 1);
    return { limited: false, remaining: limite - n - 1, resetAt: new Date() };
  }),
  getClientIP: () => '203.0.113.7',
  RATE_LIMITS: { contact: { limit: 10, windowMs: 3600000 } },
}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));

const ecrire = (corps: Record<string, string>) =>
  new NextRequest(new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subject: 'Une question', message: 'Bonjour, une question sur un article.', captchaToken: 'x', ...corps }),
  }));

beforeEach(() => {
  envois.length = 0;
  compteurs.clear();
  resendRepond = true;
});

describe('POST /api/contact', () => {
  it('l’accusé de réception ne reprend pas le nom tapé', async () => {
    const { POST } = await import('@/app/api/contact/route');
    const res = await POST(ecrire({ name: 'Gagnant du tirage au sort', email: 'personne@exemple.test' }));
    expect(res.status).toBe(200);
    const accuse = envois.find((m) => m.emailType === 'contact_confirmation');
    expect(accuse?.to).toBe('personne@exemple.test');
    expect(accuse?.html).toContain('Bonjour,');
    expect(accuse?.html).not.toContain('Gagnant');
    // La rédaction, elle, reçoit le message complet.
    expect(envois.find((m) => m.emailType === 'contact_notification')?.html).toContain('Gagnant du tirage au sort');
  });

  it('une même adresse ne reçoit qu’un accusé de réception par jour', async () => {
    const { POST } = await import('@/app/api/contact/route');
    for (let i = 0; i < 3; i++) {
      expect((await POST(ecrire({ name: 'Aïcha', email: 'Personne@Exemple.test' }))).status).toBe(200);
    }
    expect(envois.filter((m) => m.emailType === 'contact_confirmation')).toHaveLength(1);
    expect(envois.filter((m) => m.emailType === 'contact_notification')).toHaveLength(3);
  });

  it('le texte du visiteur n’est échappé qu’une fois dans la notification', async () => {
    const { POST } = await import('@/app/api/contact/route');
    await POST(ecrire({ name: 'Jean "JJ" Dupont', email: 'jean@exemple.test', subject: 'general', message: 'Tarifs & factures\nDeuxième ligne du message.' }));
    const notif = envois.find((m) => m.emailType === 'contact_notification');
    expect(notif?.html).toContain('Jean &quot;JJ&quot; Dupont');
    expect(notif?.html).not.toContain('&amp;quot;');
    expect(notif?.html).not.toContain('&amp;amp;');
    expect(notif?.html).not.toContain('&lt;br');
    // Le libellé du sujet, jamais son code.
    expect(notif?.subject).toBe('Nouveau message de Jean "JJ" Dupont : Question générale');
  });

  it('chaque sujet du formulaire donne son libellé à l’objet du mail, le même que la liste', async () => {
    const { SUJETS_DU_CONTACT } = await import('@/app/contact/sujets');
    const { POST } = await import('@/app/api/contact/route');
    for (const { code, libelle } of SUJETS_DU_CONTACT) {
      envois.length = 0;
      compteurs.clear();
      await POST(ecrire({ name: 'Aïcha', email: 'aicha@exemple.test', subject: code }));
      expect(envois.find((m) => m.emailType === 'contact_notification')?.subject).toBe(`Nouveau message de Aïcha : ${libelle}`);
    }
    expect(SUJETS_DU_CONTACT.find((s) => s.code === 'partenariat')?.libelle).toBe('Partenariat ou publicité');
  });

  it('dit quel champ corriger au lieu de « Paramètres invalides »', async () => {
    const { POST } = await import('@/app/api/contact/route');
    const res = await POST(ecrire({ name: 'Aïcha', email: 'aicha@exemple.test', message: 'Bonjour' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Votre message doit compter au moins 10 caractères.');
  });

  it('ne dit pas « envoyé » quand le message n’a été ni enregistré ni transmis', async () => {
    resendRepond = false;
    const { POST } = await import('@/app/api/contact/route');
    const res = await POST(ecrire({ name: 'Aïcha', email: 'aicha@exemple.test' }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('n’a pas pu être transmis');
  });
});
