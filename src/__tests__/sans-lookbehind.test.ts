import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Les Safari d'iPhone d'avant iOS 16.4, encore nombreux au Niger, refusent tout
// un script dès qu'il contient une expression régulière avec lookbehind
// (« (?<= » ou « (?<! ») : la page entière cesse de répondre, paiement compris.
const racine = path.resolve(__dirname, '..');
const fichiers = (dossier: string): string[] =>
  readdirSync(dossier).flatMap((nom) => {
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) return nom === '__tests__' ? [] : fichiers(chemin);
    return /\.(ts|tsx|js|mjs)$/.test(nom) ? [chemin] : [];
  });

describe('expressions régulières lisibles par les vieux Safari', () => {
  it('aucun lookbehind dans le code du site', () => {
    const fautifs = fichiers(racine).filter((f) => /\(\?<[=!]/.test(readFileSync(f, 'utf8')));
    expect(fautifs.map((f) => path.relative(racine, f))).toEqual([]);
  });
});
