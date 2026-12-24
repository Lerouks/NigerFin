import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANCIENS_COURS, adresseDuThemeRegroupe } from '@/lib/apprendre/anciens-cours';

// Constat L13 du 23/12/2026 : /education/<ancien thème> passait par
// /apprendre/<ancien thème> avant d'arriver au thème qui l'a repris, soit deux
// redirections de suite. next.config.js (CommonJS) ne peut pas lire la table
// ANCIENS_COURS : il la recopie, et cet essai vérifie que la copie suit.
const config = readFileSync(join(process.cwd(), 'next.config.js'), 'utf8');
const regleGenerique = config.indexOf("source: '/education/:cours'");

describe('les anciens thèmes d\'Apprendre arrivent en une seule redirection', () => {
  it('la règle générique /education/:cours existe toujours', () => {
    expect(regleGenerique).toBeGreaterThan(-1);
  });

  for (const ancien of Object.keys(ANCIENS_COURS)) {
    it(`/education/${ancien} mène directement à ${adresseDuThemeRegroupe(ancien)}`, () => {
      const motif = new RegExp(
        `source: '/education/${ancien}',\\s*destination: '([^']+)',\\s*permanent: true`,
      );
      const trouve = motif.exec(config);
      expect(trouve, `aucune redirection directe pour ${ancien}`).not.toBeNull();
      expect(trouve![1]).toBe(adresseDuThemeRegroupe(ancien));
      // Next applique la première règle qui correspond : la directe doit
      // précéder la générique, sinon elle ne sert jamais.
      expect(trouve!.index).toBeLessThan(regleGenerique);
    });
  }

  it('aucune redirection directe ne vise un thème qui n\'est pas dans la table', () => {
    const directes = [...config.matchAll(/source: '\/education\/([a-z-]+)'/g)].map((m) => m[1]);
    for (const slug of directes) {
      expect(Object.keys(ANCIENS_COURS), `/education/${slug}`).toContain(slug);
    }
  });
});
