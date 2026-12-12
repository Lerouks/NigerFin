import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Les textes de secours des pages légales s'écrivent avec des guillemets
 * français. Le 12/12/2026, « Choix des cookies » était entre guillemets
 * anglais sur la page Cookies (texte de secours et base). Les textes en base
 * se corrigent par migration (00045) ; cet essai garde le code propre.
 */
const PAGES = ['cgu', 'cgv', 'confidentialite', 'cookies', 'mentions-legales'];

describe('pages légales : guillemets français', () => {
  it.each(PAGES)('/%s n’a aucun guillemet anglais', (page) => {
    const source = readFileSync(new URL(`../app/${page}/page.tsx`, import.meta.url), 'utf8');
    expect(source).not.toMatch(/[“”]/);
  });
});
