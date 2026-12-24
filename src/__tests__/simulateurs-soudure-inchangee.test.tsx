import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ToolSeoContent } from '@/app/simulateurs/[slug]/ToolSeoContent';
import {
  MOTS_OUTILS,
  MOTS_OUTILS_DES_PAGES,
  MOTS_OUTILS_ETENDUS,
  souderMotsOutils,
  typographieDesPages,
  typographieFr,
} from '@/lib/typographie-fr';
import { regle } from '@/components/page/texte-regle';

/**
 * La soudure générale du site (typographieFr, souderMotsOutils et le régleur
 * des lignes, qui lit MOTS_OUTILS) sert aussi aux simulateurs, auxquels on ne
 * touche pas sans l'accord du propriétaire. Le 23/12/2026, 26 mots ajoutés à
 * MOTS_OUTILS changeaient leurs coupures, à l'écran et dans le PDF (relecture
 * du 24/12/2026). La liste reste celle de la production ; les mots de plus ne
 * servent qu'aux textes des pages.
 */
const LISTE_DE_PRODUCTION = [
  'à', 'a', 'au', 'aux', 'avec', 'ce', 'ces', 'cet', 'cette', 'chez', 'dans', 'de', 'des', 'du',
  'en', 'et', 'la', 'le', 'les', 'leur', 'leurs', 'mais', 'ne', 'ni', 'non', 'nos', 'ou', 'par', 'pour',
  'puis', 'que', 'qui', 'sa', 'sans', 'se', 'ses', 'si', 'son', 'sous', 'sur', 'un', 'une',
  'vers', 'vos', 'y',
];

describe('la soudure des simulateurs ne change pas', () => {
  it('MOTS_OUTILS est la liste de la production, mot pour mot', () => {
    expect(MOTS_OUTILS).toEqual(LISTE_DE_PRODUCTION);
  });

  it('les mots de plus des pages sont à part, sans doublon', () => {
    expect(MOTS_OUTILS_DES_PAGES.filter((mot) => MOTS_OUTILS.includes(mot))).toEqual([]);
    expect(MOTS_OUTILS_ETENDUS).toEqual([...MOTS_OUTILS, ...MOTS_OUTILS_DES_PAGES]);
  });

  it('typographieFr et souderMotsOutils laissent une espace ordinaire après ces mots', () => {
    for (const mot of MOTS_OUTILS_DES_PAGES) {
      expect(souderMotsOutils(`Elle part ${mot} midi`)).toBe(`Elle part ${mot} midi`);
      expect(typographieFr(`Elle part ${mot} midi`)).not.toContain(`${mot}\u00a0midi`);
    }
  });

  it('le texte du simulateur d’intérêts simples garde les coupures de la production', () => {
    // Rendu comparé octet pour octet à celui de main le 24/12/2026, pour les six
    // simulateurs : identique. Ces trois passages en sont les témoins.
    const html = renderToStaticMarkup(<ToolSeoContent slug="interets-simples" />);
    expect(html).toContain('placés <span class="whitespace-nowrap">à 5\u00a0pour\u00a0cent</span> pendant trois ans rapportent');
    expect(html).toContain('<span class="whitespace-nowrap">Une durée de quelques</span> mois');
    expect(html).toContain('<span class="whitespace-nowrap">à chaque</span> échéance.');
  });
});

describe('les textes des pages soudent les mots de plus', () => {
  it('typographieDesPages soude chacun au mot suivant', () => {
    for (const mot of MOTS_OUTILS_DES_PAGES) {
      expect(typographieDesPages(`Elle part ${mot} midi`)).toContain(`${mot}\u00a0midi`);
    }
  });

  it('le régleur des pages garde « depuis » avec le mot suivant (fiche de la NIGELEC)', () => {
    expect(regle('La NIGELEC importe une partie de son électricité depuis le Nigeria.').__html)
      .toContain('depuis\u00a0le');
  });
});
