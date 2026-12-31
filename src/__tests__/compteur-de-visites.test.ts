import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const insert = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: () => ({ from: () => ({ insert }) }) }));
vi.mock('@/lib/rate-limit', () => ({
  RATE_LIMITS: { tracking: { limit: 60, windowMs: 60_000 } },
  getClientIP: () => '203.0.113.1',
  checkRateLimit: async () => ({ limited: false }),
}));

import { POST } from '@/app/api/track/route';

/** Les statistiques comptent les lecteurs du site, ni l'hébergeur ni les robots (31/12/2026). */

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const LECTEURS = [
  `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`,
  `${IPHONE} Mobile/15E148 Instagram 390.0.0.28.85 (iPhone15,3; iOS 18_5; fr_FR)`,
  `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/520.0.0.38.101;FBDV/iPhone15,3]`,
  `${IPHONE} GSA/370.0.7 Mobile/15E148 Safari/604.1`,
  `Mozilla/5.0 (Linux; Android 14; TECNO KJ5) ${ANDROID}`,
  `Mozilla/5.0 (Linux; Android 11; CUBOT NOTE 20) ${ANDROID}`,
  `Mozilla/5.0 (Linux; Android 13; SM-A145F; wv) ${ANDROID} musical_ly_2023 BytedanceWebview/d8a21c6`,
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
];
const ROBOTS = [
  `Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) ${ANDROID} (compatible; Googlebot/2.1; +http://www.google.com/bot.html)`,
  `Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) ${ANDROID} (compatible; Google-InspectionTool/1.0;)`,
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/140.0.0.0 Safari/537.36',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider)',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; YouBot/1.0; +https://about.you.com/youbot/) Chrome/140.0.0.0 Safari/537.36',
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
];

const vuesComptees = async (agent: string, hote = 'nfireport.com') => {
  insert.mockClear();
  const reponse = await POST(new NextRequest(`https://${hote}/api/track`, {
    method: 'POST',
    headers: { host: hote, 'user-agent': agent },
    body: JSON.stringify({ page_path: '/economie' }),
  }));
  expect(await reponse.json()).toEqual({ ok: true });
  return insert.mock.calls.length;
};

describe('compteur de visites', () => {
  beforeEach(() => vi.clearAllMocks());

  it('compte chaque lecteur, depuis un navigateur ou une application', async () => {
    for (const agent of LECTEURS) expect(await vuesComptees(agent), agent).toBe(1);
  });

  it('ne compte aucun robot', async () => {
    for (const agent of ROBOTS) expect(await vuesComptees(agent), agent).toBe(0);
  });

  it('ne compte rien aux adresses techniques de l’hébergeur', async () => {
    for (const hote of ['nfireport-69dnrtno5-nfi4.vercel.app', 'nfireport.vercel.app', 'localhost:3000']) {
      expect(await vuesComptees(LECTEURS[0]!, hote), hote).toBe(0);
    }
  });
});
