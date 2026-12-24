import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INSTITUTIONS_FINANCE } from '@/data/institutions-finance';

/**
 * « QUI FAIT QUOI DANS LA FINANCE » (carte de la page Finance, choix du
 * propriétaire du 26/11/2026, et non une page à part ; carte blanche depuis le 02/12)
 *
 * Ce qui doit tenir : le logo de chaque institution réellement présent,
 * aux dimensions déclarées ; aucun texte qui cite une année antérieure à 2025 ;
 * la carte dans la page Apprendre, et l'ancienne adresse qui y renvoie. Depuis
 * le 03/12/2026, les trois partenaires internationaux (FMI, Banque mondiale,
 * BAD) ferment la liste, en groupe à part, chacun avec la source de ses chiffres.
 */

function dimensionsPng(chemin: string): { largeur: number; hauteur: number } {
  const octets = readFileSync(chemin);
  expect(octets.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) };
}

const ids = INSTITUTIONS_FINANCE.map((i) => i.id);

describe('Qui fait quoi dans la finance', () => {
  it('neuf institutions de l’Union puis trois partenaires, chacun avec un identifiant unique', () => {
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(12);
    expect(INSTITUTIONS_FINANCE.filter((i) => i.groupe === 'partenaires').map((i) => i.id)).toEqual(['fmi', 'banque-mondiale', 'bad']);
    // Le groupe à part vient après les neuf, jamais au milieu.
    expect(INSTITUTIONS_FINANCE.slice(9).every((i) => i.groupe === 'partenaires')).toBe(true);
  });

  it('aucune fiche ne porte d’info datée qu’il faudrait tenir à jour (règle du propriétaire, 04/12/2026)', () => {
    const date = /\b(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(19|20)\d{2}\b/i;
    for (const i of INSTITUTIONS_FINANCE) {
      const texte = [i.nomComplet, i.role, ...i.presentation, ...i.pourVous].join(' ');
      expect(texte, i.id).not.toMatch(date);
    }
    const affichees = readFileSync(join(process.cwd(), 'src', 'lib', 'institutions-affichees.ts'), 'utf8');
    expect(affichees).not.toMatch(/à jour en/);
  });

  it('chaque rôle tient sur une ligne de la grille (pas plus long que « La banque centrale des huit pays »)', () => {
    const plusLong = 'La banque centrale des huit pays'.length;
    for (const i of INSTITUTIONS_FINANCE) expect(i.role.length, i.id).toBeLessThanOrEqual(plusLong);
  });

  it.each(INSTITUTIONS_FINANCE.map((i) => [i.id, i] as const))('%s : logo présent, aux bonnes dimensions', (id, institution) => {
    const chemin = join(process.cwd(), 'public', 'logos', 'institutions', `${id}.png`);
    expect(existsSync(chemin), chemin).toBe(true);
    expect(dimensionsPng(chemin)).toEqual(institution.logo);
  });

  it('aucun texte ne cite une année antérieure à 2025 (règle du propriétaire, 26/11/2026)', () => {
    for (const i of INSTITUTIONS_FINANCE) {
      const texte = [i.nomComplet, i.role, ...i.presentation, ...i.pourVous].join(' ');
      for (const annee of texte.match(/\b(19|20)\d{2}\b/g) ?? []) {
        expect(Number(annee), `${i.id} : ${annee}`).toBeGreaterThanOrEqual(2025);
      }
    }
  });

  it('les sites officiels sont des adresses https', () => {
    for (const i of INSTITUTIONS_FINANCE) {
      if (i.site) expect(i.site.url).toMatch(/^https:\/\//);
    }
  });

  it('vit dans Apprendre sous les cours depuis le 03/12/2026, plus dans Finance, et l’ancienne page y renvoie', () => {
    const racine = process.cwd();
    const apprendre = readFileSync(join(racine, 'src', 'app', 'apprendre', 'page.tsx'), 'utf8');
    const finance = readFileSync(join(racine, 'src', 'app', 'finance', 'page.tsx'), 'utf8');
    expect(apprendre).toContain('<QuiFaitQuoi institutions={institutions} {...TEXTES_QUI_FAIT_QUOI} />');
    expect(apprendre.indexOf('<DamierThemes')).toBeLessThan(apprendre.indexOf('<QuiFaitQuoi'));
    expect(finance).not.toContain('<QuiFaitQuoi');
    expect(existsSync(join(racine, 'src', 'app', 'finance', 'institutions', 'page.tsx'))).toBe(false);
    const config = readFileSync(join(racine, 'next.config.js'), 'utf8');
    expect(config).toMatch(/source:\s*'\/finance\/institutions',\s*destination:\s*'\/apprendre#institutions',\s*permanent:\s*true/);
    expect(readFileSync(join(racine, 'src', 'app', 'sitemap.ts'), 'utf8')).not.toContain('/finance/institutions');
  });
});
