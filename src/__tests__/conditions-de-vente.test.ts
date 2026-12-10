import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CGV_INTRO, CGV_SECTIONS } from '@/app/cgv/textes';

const sql = readFileSync(path.resolve(__dirname, '../../supabase/migrations/00039_conditions_de_vente.sql'), 'utf8');
const enSql = (s: string) => `'${s.replace(/'/g, "''")}'`;
const tout = [...CGV_INTRO, ...CGV_SECTIONS.flatMap((s) => [s.heading, s.text])];

describe('conditions générales de vente', () => {
  it('la migration porte exactement les sections de la page, dans le même ordre', () => {
    CGV_SECTIONS.forEach((s, i) => {
      expect(sql).toContain(`(${enSql(s.heading)}, ${enSql(s.text)}, ${i + 1})`);
    });
    expect(sql.match(/^ {2}\('/gm)).toHaveLength(CGV_SECTIONS.length);
  });

  it('ne parle ni de TVA ni de Premium, sans « selon » ni tiret cadratin', () => {
    for (const texte of tout) {
      expect(texte).not.toMatch(/\b(TVA|TTC|HT)\b|premium|selon|—/i);
    }
  });

  it('dit la même chose que la case à cocher du paiement', () => {
    // Ni les espaces insécables ni la casse (mise en page) ne comptent : seul le sens est comparé.
    const annulation = CGV_SECTIONS.find((s) => s.heading.startsWith('Annulation'))!.text.replace(/\u00a0/g, ' ');
    expect(annulation).toContain('vous demandez l’ouverture immédiate de votre accès NFI+');
    expect(annulation.toLowerCase()).toContain('une fois ouvert, il ne peut plus être annulé');
  });
});
