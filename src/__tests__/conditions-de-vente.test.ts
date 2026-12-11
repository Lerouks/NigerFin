import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CGV_INTRO, CGV_SECTIONS } from '@/app/cgv/textes';

const lire = (fichier: string) => readFileSync(path.resolve(__dirname, '../../supabase/migrations', fichier), 'utf8');
const sql = lire('00039_conditions_de_vente.sql');
const enSql = (s: string) => `'${s.replace(/'/g, "''")}'`;
const tout = [...CGV_INTRO, ...CGV_SECTIONS.flatMap((s) => [s.heading, s.text])];

// Les CGV de la base : les sections de 00039, puis les phrases que 00042 y remplace.
const remplacements = [
  ...lire('00042_textes_legaux_fins_de_ligne.sql').matchAll(
    /replace\(text, \$t\$((?:(?!\$t\$)[\s\S])*)\$t\$, \$t\$((?:(?!\$t\$)[\s\S])*)\$t\$\), updated_at = now\(\)\n\s+where page_slug = 'cgv'/g,
  ),
].map(([, ancien = '', nouveau = '']) => [ancien, nouveau] as const);
const avant00042 = (texte: string) =>
  remplacements.reduceRight((t, [ancien, nouveau]) => t.split(nouveau).join(ancien), texte);

describe('conditions générales de vente', () => {
  it('la base, après 00039 puis 00042, porte exactement les sections de la page, dans le même ordre', () => {
    CGV_SECTIONS.forEach((s, i) => {
      expect(sql).toContain(`(${enSql(s.heading)}, ${enSql(avant00042(s.text))}, ${i + 1})`);
    });
    expect(sql.match(/^ {2}\('/gm)).toHaveLength(CGV_SECTIONS.length);
    expect(remplacements).toHaveLength(3);
    for (const [, nouveau] of remplacements) {
      expect(CGV_SECTIONS.filter((s) => s.text.includes(nouveau))).toHaveLength(1);
    }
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
