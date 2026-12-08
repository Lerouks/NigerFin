import type { Instrumentation } from 'next';

// Essai Cloudflare : Sentry chargé seulement quand il sert, jamais au démarrage.
// NFI_SANS_SENTRY=1 le coupe tout à fait (variante de l'essai).
export async function register() {
  if (process.env.NFI_SANS_SENTRY === '1') return;
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NFI_SANS_SENTRY === '1') return;
  const Sentry = await import('@sentry/nextjs');
  return Sentry.captureRequestError(...args);
};
