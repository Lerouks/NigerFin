import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ToolSeoContent, soudures, texteDuSimulateur } from '@/app/simulateurs/[slug]/ToolSeoContent';
import { souderPronomsEtAdverbes } from '@/lib/typographie-fr';

/**
 * Textes du bas des six simulateurs, validés par le propriétaire le 01/12/2026. Ces tests
 * gardent les règles d'écriture de NFI REPORT et les faits corrigés ce jour-là.
 */
const SIMULATEURS = ['emprunt', 'interets-simples', 'interets-composes', 'salaire', 'indices-economiques', 'budget-familial'];

function tout(slug: string): string {
  const t = texteDuSimulateur(slug)!;
  const blocs = t.sections.flatMap((s) => [
    s.titre,
    ...s.blocs.map((b) =>
      'paragraphe' in b ? b.paragraphe : 'puces' in b ? b.puces.join(' ') : b.tableau.lignes.flat().join(' '),
    ),
  ]);
  return [t.ouverture, ...blocs, t.mention ?? ''].join(' ');
}

describe('textes du bas des simulateurs', () => {
  it.each(SIMULATEURS)('%s a un texte', (slug) => {
    expect(texteDuSimulateur(slug)?.sections.length).toBeGreaterThan(0);
  });

  it.each(SIMULATEURS)('%s respecte les règles d’écriture', (slug) => {
    const texte = tout(slug);
    expect(texte).not.toMatch(/\bselon\b|d’après|d'après/i);
    expect(texte).not.toMatch(/%/);
    expect(texte).not.toMatch(/[—–]/);
    expect(texte).not.toMatch(/\b(tu|toi|ton|ta|tes)\b/i);
    expect(texte).not.toMatch(/'/);
  });

  it('ne garde aucune des erreurs corrigées le 01/12/2026', () => {
    const textes = SIMULATEURS.map(tout).join(' ');
    for (const erreur of ['Einstein', 'TAEG', 'COMINAK', 'Sénégal', '50/30/20', 'prélèvements sociaux', '19 pour cent']) {
      expect(textes).not.toContain(erreur);
    }
  });

  it('cite le taux de l’usure en vigueur et le barème de l’ITS en neuf tranches', () => {
    expect(tout('emprunt')).toContain('14 pour cent par an pour un prêt bancaire, 24 pour cent');
    const salaire = texteDuSimulateur('salaire')!;
    const tableau = salaire.sections.flatMap((s) => s.blocs).find((b) => 'tableau' in b);
    expect(tableau && 'tableau' in tableau ? tableau.tableau.lignes.length : 0).toBe(9);
  });

  it('soude les nombres à « pour cent », les dates et les articles', () => {
    expect(soudures('à 8 pour cent')).toBe('à 8\u00a0pour\u00a0cent');
    expect(soudures('le 1er juin 2026')).toBe('le 1er\u00a0juin 2026');
    expect(soudures('l’article 143 du Code')).toBe('l’article\u00a0143 du Code');
  });

  it('affiche le tableau du barème et la mention en petit', () => {
    // Les soudures typographiques remplacent des espaces par des insécables.
    const html = renderToStaticMarkup(<ToolSeoContent slug="salaire" />).replace(/[\u00a0\u202f]/g, ' ');
    expect(html.match(/<tr/g)?.length).toBe(9);
    expect(html).toContain('Ce contenu ne constitue pas un conseil fiscal personnalisé.');
  });

  it('ne sépare jamais un nombre de son unité, même là où le régleur coupe', () => {
    // Sur téléphone, le régleur des lignes coupe à n'importe quelle espace
    // ordinaire : les soudures dures doivent rester des insécables (01/12/2026,
    // « 150 000 » en fin de ligne et « FCFA » au début de la suivante).
    const html = renderToStaticMarkup(<ToolSeoContent slug="salaire" />);
    expect(html).toContain('150\u202f000\u00a0FCFA');
    expect(html).toContain('7\u00a0pour\u00a0cent');
    expect(html).toContain('article\u00a0143');
    expect(html).not.toContain('\ue000');
  });

  it('soude les pronoms et adverbes au mot suivant (« et avec elle le prix »)', () => {
    expect(souderPronomsEtAdverbes('et avec elle le prix')).toBe('et avec elle\u00a0le prix');
    expect(souderPronomsEtAdverbes('au moins 10 pour cent')).toBe('au moins\u00a010 pour cent');
    expect(souderPronomsEtAdverbes('Elles peuvent')).toBe('Elles\u00a0peuvent');
    expect(souderPronomsEtAdverbes('ellesmêmes')).toBe('ellesmêmes');
  });

  it('ne rend rien pour un simulateur inconnu', () => {
    expect(renderToStaticMarkup(<ToolSeoContent slug="inconnu" />)).toBe('');
  });
});
