import { describe, it, expect, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: <T,>(f: T) => f }));
vi.mock('@/lib/supabase', () => ({ createServiceClient: () => null }));

import { lienDeLecon, type Cours } from '@/lib/apprendre/donnees';
import { EN_UN_AN } from '@/data/niger-chiffres';

/** Un cours ouvert réduit à ce que lit lienDeLecon : son adresse et celles de ses leçons publiées. */
const cours = (slug: string, lecons: string[]) =>
  ({ slug, lecons: lecons.map((l) => ({ slug: l })) }) as unknown as Pick<Cours, 'slug' | 'lecons'>;

describe('Le « i » des chiffres de la page Niger mène à Apprendre (04/12/2026)', () => {
  const ouverts = [cours('economie-monnaie', ['pib-croissance-et-recession', 'comprendre-les-taux-de-change'])];

  it('mène à la leçon publiée, ouverte dans la page de son cours', () => {
    expect(lienDeLecon(ouverts, 'economie-monnaie', 'pib-croissance-et-recession')).toBe(
      '/apprendre/economie-monnaie#pib-croissance-et-recession',
    );
  });

  it('ne mène à rien quand la leçon est cachée, ou son cours fermé, ou la base muette', () => {
    expect(lienDeLecon(ouverts, 'economie-monnaie', 'le-deficit-de-l-etat')).toBeNull();
    expect(lienDeLecon(ouverts, 'bases-finance', 'comprendre-l-inflation-et-ses-effets')).toBeNull();
    expect(lienDeLecon([], 'economie-monnaie', 'pib-croissance-et-recession')).toBeNull();
  });

  it('chaque évolution « En un an » nomme sa propre leçon', () => {
    for (const e of EN_UN_AN) {
      expect(e.lecon.cours).toMatch(/^[a-z-]+$/);
      expect(e.lecon.lecon).toMatch(/^[a-z0-9-]+$/);
      expect(e.lecon.sujet.trim()).not.toBe('');
    }
    expect(new Set(EN_UN_AN.map((e) => e.lecon.lecon)).size).toBe(EN_UN_AN.length);
  });
});
