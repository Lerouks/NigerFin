import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sessionDeRecuperation } from '@/lib/auth/session-de-recuperation';

// Page « nouveau mot de passe » (23/12/2026) : le lien du mail passe par
// /auth/confirm (verifyOtp avec token_hash), et Supabase marque la session
// « otp » (POST /verify), pas « recovery » (vérifié dans son code source).
// Avant cette correction, la page renvoyait tout le monde vers « Mon compte ».

const MAINTENANT = Date.UTC(2026, 11, 23, 12, 0, 0);
const client = (methodes: unknown[]) =>
  ({ auth: { mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentAuthenticationMethods: methodes }, error: null }) } } }) as unknown as SupabaseClient;
const il_y_a = (secondes: number) => MAINTENANT / 1000 - secondes;

describe('sessionDeRecuperation', () => {
  it('ouvre le formulaire pour une session ouverte par le lien du mail il y a quelques minutes (« otp »)', async () => {
    expect(await sessionDeRecuperation(client([{ method: 'otp', timestamp: il_y_a(120) }]), MAINTENANT)).toBe(true);
  });

  it('accepte aussi l’ancien marquage « recovery »', async () => {
    expect(await sessionDeRecuperation(client([{ method: 'recovery', timestamp: il_y_a(60) }]), MAINTENANT)).toBe(true);
  });

  it('refuse une session ouverte par mot de passe, même récente', async () => {
    expect(await sessionDeRecuperation(client([{ method: 'password', timestamp: il_y_a(30) }]), MAINTENANT)).toBe(false);
  });

  it('refuse un lien utilisé il y a plus d’une heure', async () => {
    expect(await sessionDeRecuperation(client([{ method: 'otp', timestamp: il_y_a(3700) }]), MAINTENANT)).toBe(false);
  });
});
