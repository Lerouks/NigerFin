/**
 * PDF des simulateurs, peaufinage du 05/12/2026 (choix du propriétaire « Peaufiner La
 * lettre ») : un même chiffre porte le même nom et la même valeur en page 1 et
 * en page 2 du PDF, et le contenu du PDF n'est calculé qu'au clic (la molette
 * ne recalcule pas l'échéancier à chaque mouvement). Chaque simulateur est
 * rendu avec ses valeurs d'exemple ; le bouton PDF est remplacé par un témoin
 * qui garde ce que le simulateur lui donne. Les deux libellés de la page
 * alignés sur le PDF (accord du propriétaire du 05/12/2026, « ok avec libellé ») sont
 * vérifiés sur la page elle-même.
 */
import { describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PdfExportOptions } from '@/hooks/usePdfExport';

type Options = PdfExportOptions | (() => PdfExportOptions);
const recu: Options[] = [];

vi.mock('@/components/PdfDownloadButton', () => ({
  PdfDownloadButton: ({ options }: { options: Options }) => {
    recu.push(options);
    return null;
  },
}));

const { SimulateurEmprunt } = await import('@/components/tools/SimulateurEmprunt');
const { InteretSimple } = await import('@/components/tools/InteretSimple');
const { InteretCompose } = await import('@/components/tools/InteretCompose');
const { SimulateurSalaire } = await import('@/components/tools/SimulateurSalaire');
const { BudgetFamilial } = await import('@/components/tools/BudgetFamilial');

const texte = (s: string) => s.replace(/[  ]/g, ' ');

let page = '';

function pdfDe(simulateur: ReactElement): PdfExportOptions {
  recu.length = 0;
  page = renderToStaticMarkup(simulateur);
  const options = recu[recu.length - 1];
  // Une fonction : rien n'est calculé pour le PDF tant que l'abonné ne clique pas.
  expect(typeof options).toBe('function');
  return (options as () => PdfExportOptions)();
}

/** Chaque chiffre de la page 1 se retrouve en page 2, sous le même nom et avec la même valeur. */
function memesNoms(o: PdfExportOptions) {
  const lettre = o.lettre!;
  for (const chiffre of lettre.chiffres) {
    const ligne = o.results.find((r) => r.label === chiffre.label);
    expect(ligne, `« ${chiffre.label} » absent de la page 2`).toBeDefined();
    expect(texte(ligne!.value)).toBe(texte(chiffre.value));
  }
}

describe('PDF des simulateurs : mêmes noms en page 1 et en page 2', () => {
  it('emprunt : l’échéancier complet part en annexe, pas au serveur', () => {
    const o = pdfDe(<SimulateurEmprunt />);
    memesNoms(o);
    expect(o.table).toBeUndefined();
    expect(o.lettre!.annexe!.body).toHaveLength(24);
    expect(o.lettre!.grilles).toHaveLength(2);
  });

  it('intérêts simples', () => {
    const o = pdfDe(<InteretSimple />);
    memesNoms(o);
    expect(o.table!.head).toEqual(['Durée', 'Intérêts gagnés', 'Intérêts cumulés', 'Montant total']);
  });

  it('intérêts composés', () => {
    const o = pdfDe(<InteretCompose />);
    memesNoms(o);
    expect(o.results.map((r) => r.label)).toContain('Intérêts simples, pour comparer');
    // La page dit comme le PDF : « Gain sur les intérêts simples », plus « Bonus vs intérêt simple ».
    expect(page).toContain('Gain sur les intérêts simples');
    expect(page).not.toContain('Bonus vs');
  });

  it('salaire', () => {
    const o = pdfDe(<SimulateurSalaire />);
    memesNoms(o);
    expect(o.lettre!.grilles![0]!.entetes[0]).toBe('Charges de famille');
    // La page dit comme le PDF : « Salaire net perçu », plus « Salaire NET perçu ».
    expect(page).toContain('Salaire net perçu');
    expect(page).not.toContain('Salaire NET');
  });

  it('budget familial', () => {
    const o = pdfDe(<BudgetFamilial />);
    memesNoms(o);
    expect(o.table!.head).toEqual(['Poste', 'Montant', 'Part du revenu', 'Fourchette de repère']);
  });
});

// Sur téléphone, « : » passait seul au début de la ligne suivante (31/12/2026).
describe('conseils du budget à l’écran', () => {
  it('le deux-points ne se détache jamais du mot qui le précède', () => {
    pdfDe(<BudgetFamilial />);
    const conseils = [...page.matchAll(/leading-relaxed">([^<]+)<\/p>/g)].map((m) => m[1] ?? '').filter((t) => t.includes(':'));
    expect(conseils.length).toBeGreaterThan(1);
    for (const conseil of conseils) expect(conseil).not.toMatch(/ :/);
  });
});
