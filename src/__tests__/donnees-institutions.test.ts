import { describe, it, expect, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));
vi.mock('@/lib/bceao', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/bceao')>()),
  encadreBceao: vi.fn(async () => ({
    taux: { principal: 3, pretMarginal: 5, depuis: '2026-03-16' },
    uemoa: { miseAJour: '2026-12-01', anneeEstimations: 2025, pibMilliards: null, croissance: 6.4, soldeBudgetaire: null, inflation: { valeur: 0.2, annee: 2025 } },
  })),
}));
vi.mock('@/lib/brvm-seances', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/brvm-seances')>()),
  lireSeancesBrvm: vi.fn(async () => [{ date: '2026-12-22', precedent: 476.5, cloture: 479.35, variation: 0.59 }]),
  lireSeanceComplete: vi.fn(async () => null),
}));

import { lireInstitutionsAffichees, titreDesChiffres } from '@/lib/institutions-affichees';

/**
 * Apprendre, fiche de l'UEMOA (23/12/2026) : « Ses chiffres du jour » coiffait
 * des estimations annuelles de la BCEAO et la dette du Niger, figée dans le code.
 */
describe('Le titre des chiffres d’une fiche dit leur rythme', () => {
  it('« du jour » seulement pour ce qui est relevé chaque jour', () => {
    expect(titreDesChiffres('bceao')).toBe('Ses chiffres du jour');
    expect(titreDesChiffres('brvm')).toBe('Ses chiffres du jour');
    expect(titreDesChiffres('uemoa')).toBe('Ses derniers chiffres');
    expect(titreDesChiffres('fmi')).toBe('Ses chiffres');
  });

  it('la fiche de l’UEMOA garde les estimations de la BCEAO, sans la dette du Niger', async () => {
    const institutions = await lireInstitutionsAffichees();
    const uemoa = institutions.find((i) => i.id === 'uemoa')!;
    // Le titre passe par la typographie française : ses espaces peuvent devenir insécables.
    const espaces = (texte: string) => texte.replace(/\s/g, ' ');
    expect(espaces(uemoa.titreChiffres)).toBe('Ses derniers chiffres');
    expect(uemoa.chiffres.map((c) => c.libelle).join(' ')).not.toMatch(/dette/i);
    expect(uemoa.chiffres).toHaveLength(2);
    expect(uemoa.sources.join(' ')).not.toMatch(/dette/i);
    expect(uemoa.sources.join(' ')).not.toMatch(/\bINS\b/);
    expect(espaces(institutions.find((i) => i.id === 'bceao')!.titreChiffres)).toBe('Ses chiffres du jour');
  });
});
