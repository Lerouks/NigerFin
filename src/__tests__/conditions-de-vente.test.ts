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
// Puis 00049, qui n'y change que la casse de la marque (décision du 23/11/2026).
const sql00049 = lire('00049_contenus_textes_et_faits.sql');
const avant00049 = (texte: string) => texte.split('NFI REPORT').join('NFI Report');
// Puis 00050 (23/12/2026), qui en reprend les fins de ligne : chaque section réécrite
// passe d'un texte exact à un autre, ciblée par son id et par ce texte d'avant.
const REECRITURE =
  /-- (\S+), « ([^»]+) » : [^\n]*\nupdate public\.legal_sections\n {3}set text = \$t\$((?:(?!\$t\$)[\s\S])*)\$t\$,\n {7}updated_at = now\(\)\n where id = '[0-9a-f-]{36}'\n {3}and text = \$t\$((?:(?!\$t\$)[\s\S])*)\$t\$;/g;
const lireReecritures = (texteSql: string) =>
  [...texteSql.matchAll(REECRITURE)].map(([, page = '', heading = '', nouveau = '', ancien = '']) => ({ page, heading, nouveau, ancien }));
const sql00050 = lire('00050_textes_legaux_coupures.sql');
const reecritures00050 = lireReecritures(sql00050);
const avant00050 = (texte: string) => reecritures00050.find((r) => r.nouveau === texte)?.ancien ?? texte;
// Puis 00056 (28/12/2026), sur deux décisions du propriétaire : le PDF des résultats,
// réservé à NFI+ jusque dans les simulateurs gratuits, et le remboursement par le
// moyen de paiement utilisé ou par Mobile Money. Même forme que 00050.
const sql00056 = lire('00056_cgv_pdf_et_remboursement.sql');
const reecritures00056 = lireReecritures(sql00056);
const avant00056 = (texte: string) => reecritures00056.find((r) => r.nouveau === texte)?.ancien ?? texte;
const retour00056 = lireReecritures(
  readFileSync(path.resolve(__dirname, '../../supabase/retours/00056_retour.sql'), 'utf8'),
);

describe('conditions générales de vente', () => {
  it('la base, après 00039, 00042, 00049, 00050 puis 00056, porte exactement les sections de la page, dans le même ordre', () => {
    CGV_SECTIONS.forEach((s, i) => {
      expect(sql).toContain(`(${enSql(s.heading)}, ${enSql(avant00042(avant00049(avant00050(avant00056(s.text)))))}, ${i + 1})`);
    });
    // Chaque section qui nomme la marque la reçoit en capitales de 00049, mot pour mot.
    const avecLaMarque = CGV_SECTIONS.filter((s) => s.text.includes('NFI REPORT'));
    expect(avecLaMarque).toHaveLength(4);
    for (const s of avecLaMarque) {
      expect(sql00049).toContain(`set text = $t$${avant00050(avant00056(s.text))}$t$`);
      expect(s.text).not.toContain('NFI Report');
    }
    expect(sql.match(/^ {2}\('/gm)).toHaveLength(CGV_SECTIONS.length);
    expect(remplacements).toHaveLength(3);
    for (const [, nouveau] of remplacements) {
      expect(CGV_SECTIONS.filter((s) => avant00050(avant00056(s.text)).includes(nouveau))).toHaveLength(1);
    }
  });

  it('reprend mot pour mot chaque texte que 00050 pose dans les CGV', () => {
    // Toutes les mises à jour de 00050 sont lues : aucune n'échappe au motif.
    expect(reecritures00050).toHaveLength((sql00050.match(/^update public\.legal_sections$/gm) ?? []).length);
    const cgv = reecritures00050.filter((r) => r.page === 'cgv');
    expect(cgv).toHaveLength(7);
    for (const r of cgv) {
      const section = CGV_SECTIONS.find((s) => s.heading === r.heading);
      expect(section, r.heading).toBeDefined();
      expect(avant00056(section!.text)).toBe(r.nouveau);
      expect(r.ancien).not.toBe(r.nouveau);
    }
  });

  it('reprend mot pour mot les deux textes que 00056 pose dans les CGV, et son retour les remet', () => {
    expect(reecritures00056).toHaveLength((sql00056.match(/^update public\.legal_sections$/gm) ?? []).length);
    expect(reecritures00056.map((r) => [r.page, r.heading])).toEqual([
      ['cgv', 'L’accès NFI+'],
      ['cgv', 'Annulation et remboursements'],
    ]);
    for (const r of reecritures00056) {
      expect(CGV_SECTIONS.find((s) => s.heading === r.heading)!.text).toBe(r.nouveau);
      expect(r.ancien).not.toBe(r.nouveau);
      // Le retour arrière vise le texte de 00056 et remet exactement celui d'avant.
      expect(retour00056.find((x) => x.heading === r.heading)).toMatchObject({ ancien: r.nouveau, nouveau: r.ancien });
    }
    const [acces, annulation] = reecritures00056;
    expect(acces!.nouveau).toContain('le PDF des résultats, y\u00a0compris dans les simulateurs gratuits');
    expect(annulation!.nouveau).toContain('par le moyen de paiement utilisé ou par Mobile\u00a0Money sous 7\u00a0jours');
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
