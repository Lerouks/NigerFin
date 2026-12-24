import { describe, it, expect } from 'vitest';
import {
  checkArticleAccess,
  roleEffectif,
  niveauDuJeton,
  roleDuContenu,
  getContentTypeFromArticle,
  canAccessTool,
} from '@/lib/access-control';

describe('checkArticleAccess', () => {
  // ── Visitor (no user role) ──────────────────────────────────────────────
  describe('visitor (not logged in)', () => {
    it('lets a visitor read every free article, with no monthly count', () => {
      expect(checkArticleAccess('free', null)).toEqual({ allowed: true });
    });

    it('blocks premium content with login_required', () => {
      const result = checkArticleAccess('premium', null);
      expect(result).toEqual({ allowed: false, reason: 'login_required' });
    });
  });

  // ── Admin ───────────────────────────────────────────────────────────────
  describe('admin', () => {
    it('allows free content', () => {
      expect(checkArticleAccess('free', 'admin')).toEqual({ allowed: true });
    });

    it('allows premium content regardless of count', () => {
      expect(checkArticleAccess('premium', 'admin')).toEqual({ allowed: true });
    });
  });

  // ── Premium user ────────────────────────────────────────────────────────
  describe('premium user', () => {
    it('allows free content', () => {
      expect(checkArticleAccess('free', 'premium')).toEqual({ allowed: true });
    });

    it('allows premium content', () => {
      expect(checkArticleAccess('premium', 'premium')).toEqual({ allowed: true });
    });
  });

  // ── Reader ──────────────────────────────────────────────────────────────
  describe('reader', () => {
    it('allows free content', () => {
      expect(checkArticleAccess('free', 'reader')).toEqual({ allowed: true });
    });

    it('bloque le Premium : un compte gratuit n’ouvre plus aucun article Premium (01/12/2026)', () => {
      expect(checkArticleAccess('premium', 'reader')).toEqual({ allowed: false, reason: 'paywall_reader' });
    });
  });
});

describe('getContentTypeFromArticle', () => {
  it('returns explicit contentType when set', () => {
    expect(getContentTypeFromArticle({ contentType: 'premium' })).toBe('premium');
    expect(getContentTypeFromArticle({ contentType: 'free' })).toBe('free');
  });

  it('falls back to isPremium flag', () => {
    expect(getContentTypeFromArticle({ isPremium: true })).toBe('premium');
    expect(getContentTypeFromArticle({ isPremium: false })).toBe('free');
  });

  it('defaults to free when no indicators', () => {
    expect(getContentTypeFromArticle({})).toBe('free');
  });
});

describe('canAccessTool', () => {
  it('allows free tools for everyone', () => {
    expect(canAccessTool(null, false)).toBe(true);
    expect(canAccessTool('reader', false)).toBe(true);
  });

  it('blocks premium tools for non-logged in users', () => {
    expect(canAccessTool(null, true)).toBe(false);
  });

  it('blocks premium tools for readers', () => {
    expect(canAccessTool('reader', true)).toBe(false);
  });

  it('allows premium tools for premium users', () => {
    expect(canAccessTool('premium', true)).toBe(true);
  });

  it('allows premium tools for admins', () => {
    expect(canAccessTool('admin', true)).toBe(true);
  });
});

describe('plus d’articles Premium offerts', () => {
  it('ni le code ni les textes du site ne promettent d’articles Premium gratuits', async () => {
    const { readFileSync, readdirSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const fichiers = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const c = join(d, n);
      return statSync(c).isDirectory() ? fichiers(c) : [c];
    });
    const coupables = fichiers(join(process.cwd(), 'src'))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('__tests__'))
      .filter((f) => /(trois|3)(\s|\\u00a0|&nbsp;|\{'\\u00a0'\})+articles(\s|\\u00a0)+Premium(\s|\\u00a0)+(par|offerts)|DEFAULT_READER_PREMIUM_LIMIT|premium-count|track-article/i.test(readFileSync(f, 'utf8')));
    expect(coupables).toEqual([]);
  });
});

describe('roleEffectif', () => {
  const maintenant = new Date('2026-12-23T12:00:00Z');
  it('garde un membre NFI+ dont l’accès court encore', () => {
    expect(roleEffectif('premium', { subscription_status: 'active', subscription_end: '2026-12-30T00:00:00Z' }, maintenant)).toBe('premium');
  });
  it('rend lecteur un membre dont l’accès est échu, avant la tâche de nuit', () => {
    expect(roleEffectif('premium', { subscription_status: 'active', subscription_end: '2026-12-23T11:59:00Z' }, maintenant)).toBe('reader');
    expect(roleEffectif('premium', { subscription_status: 'expired', subscription_end: '2026-12-30T00:00:00Z' }, maintenant)).toBe('reader');
    expect(roleEffectif('premium', null, maintenant)).toBe('reader');
  });
  it('ne touche ni aux lecteurs, ni aux admins, ni aux visiteurs', () => {
    expect(roleEffectif('reader', null, maintenant)).toBe('reader');
    expect(roleEffectif('admin', null, maintenant)).toBe('admin');
    expect(roleEffectif(null, null, maintenant)).toBe(null);
  });
});

// Un jeton de session au format de Supabase : en-tête, charge et signature en
// base64url sans « = » final. La charge porte des lettres accentuées, comme les
// métadonnées d'un vrai compte.
const jeton = (charge: Record<string, unknown>) =>
  [{ alg: 'ES256', typ: 'JWT' }, charge].map((o) => Buffer.from(JSON.stringify(o)).toString('base64url')).join('.') + '.signature';

describe('niveauDuJeton', () => {
  it('lit « aal1 » ou « aal2 », quelle que soit la longueur de la charge', () => {
    for (const quartier of ['Plateau', 'Plateau, Niamey', 'Plateau, Niamey, Niger', 'Château d’eau']) {
      const metadonnees = { quartier, langue: 'français' };
      expect(niveauDuJeton(jeton({ aal: 'aal1', user_metadata: metadonnees }))).toBe('aal1');
      expect(niveauDuJeton(jeton({ aal: 'aal2', amr: [{ method: 'totp' }], user_metadata: metadonnees }))).toBe('aal2');
    }
  });
  it('rend null pour un jeton absent, abîmé ou sans niveau', () => {
    expect(niveauDuJeton(undefined)).toBe(null);
    expect(niveauDuJeton('')).toBe(null);
    expect(niveauDuJeton('pas-un-jeton')).toBe(null);
    expect(niveauDuJeton('a.%%%.b')).toBe(null);
    expect(niveauDuJeton(jeton({ role: 'authenticated' }))).toBe(null);
  });
});

describe('roleDuContenu', () => {
  const maintenant = new Date('2026-12-24T12:00:00Z');
  it('l’admin sans le code à six chiffres (aal1) n’ouvre pas le contenu réservé, comme sur le serveur', () => {
    expect(roleDuContenu('admin', null, jeton({ aal: 'aal1' }), maintenant)).toBe('reader');
  });
  it('l’admin vérifié (aal2), ou dont le jeton est illisible, garde son accès : le serveur tranche', () => {
    expect(roleDuContenu('admin', null, jeton({ aal: 'aal2' }), maintenant)).toBe('admin');
    expect(roleDuContenu('admin', null, 'illisible', maintenant)).toBe('admin');
    expect(roleDuContenu('admin', null, undefined, maintenant)).toBe('admin');
  });
  it('le membre NFI+ suit roleEffectif, sans regarder le niveau du jeton', () => {
    const court = { subscription_status: 'active', subscription_end: '2026-12-30T00:00:00Z' };
    const echu = { subscription_status: 'active', subscription_end: '2026-12-24T11:00:00Z' };
    expect(roleDuContenu('premium', court, jeton({ aal: 'aal1' }), maintenant)).toBe('premium');
    expect(roleDuContenu('premium', echu, jeton({ aal: 'aal1' }), maintenant)).toBe('reader');
    expect(roleDuContenu('reader', null, jeton({ aal: 'aal1' }), maintenant)).toBe('reader');
    expect(roleDuContenu(null, null, undefined, maintenant)).toBe(null);
  });
});
