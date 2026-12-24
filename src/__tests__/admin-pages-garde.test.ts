import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Next.js calcule une page en même temps que son layout : la redirection du
// layout de /admin n'empêche pas une page serveur d'envoyer ses données dans la
// réponse. Toute page serveur du Cockpit qui attend quelque chose (la base, un
// fichier) appelle donc exigerAdminPage() elle-même (constat du 23/12/2026).

const RACINE = join(process.cwd(), 'src/app/admin');

function pages(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return pages(chemin);
    return nom === 'page.tsx' ? [chemin] : [];
  });
}

describe('pages serveur du Cockpit', () => {
  it('le layout garde le Cockpit avec exigerAdminPage', () => {
    const layout = readFileSync(join(RACINE, 'layout.tsx'), 'utf8');
    expect(layout).toContain('await exigerAdminPage()');
  });

  it('chaque page serveur qui lit des données appelle exigerAdminPage avant', () => {
    const fautives = pages(RACINE).filter((chemin) => {
      const code = readFileSync(chemin, 'utf8');
      if (code.includes("'use client'")) return false;
      // Le seul await toléré sans garde : la lecture des paramètres d'adresse.
      const attentes = code.match(/await (?!params\b)/g) ?? [];
      if (attentes.length === 0) return false;
      const garde = code.indexOf('await exigerAdminPage()');
      const premiereLecture = code.search(/await (?!params\b|exigerAdminPage\(\))/);
      return garde === -1 || (premiereLecture !== -1 && premiereLecture < garde);
    });
    expect(fautives.map((c) => relative(process.cwd(), c))).toEqual([]);
  });
});
