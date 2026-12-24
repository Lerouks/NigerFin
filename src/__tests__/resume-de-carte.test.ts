import { describe, it, expect } from 'vitest';
import { resumeDeCarte } from '@/components/article/resume-de-carte';

/**
 * Le résumé des cartes d'articles (23/12/2026) : la première phrase, entière,
 * au lieu d'une coupe du navigateur à deux ou trois lignes qui finissait par
 * « BRVM.… », « Ormuz,… » ou au milieu d'un mot.
 */
describe('resumeDeCarte', () => {
  it('garde la première phrase entière, sans points de suspension', () => {
    expect(
      resumeDeCarte(
        'La raffinerie Dangote pourrait être introduite en bourse à la BRVM. Une opération historique qui renforcerait les marchés africains.',
      ),
    ).toBe('La raffinerie Dangote pourrait être introduite en bourse à la BRVM.');
  });

  it('rend un résumé d’une seule phrase tel quel, retour à la ligne final compris', () => {
    const phrase =
      'Chaque attaque dans le bassin du lac Tchad, chaque route coupée à Tillabéri, chaque marché fermé dans Tahoua a un coût économique que personne ne comptabilise officiellement.';
    expect(resumeDeCarte(`${phrase}\n`)).toBe(phrase);
  });

  it('ne coupe pas après « M. » ni sur les deux-points', () => {
    expect(resumeDeCarte('Routes, pétrole, mines : M. Dupont fait le point. La suite demain.')).toBe(
      'Routes, pétrole, mines : M. Dupont fait le point.',
    );
  });

  it('garde les espaces insécables du texte', () => {
    expect(resumeDeCarte('Un investissement de 100\u00a0milliards. Autre phrase.')).toBe('Un investissement de 100\u00a0milliards.');
  });

  it('coupe une première phrase trop longue sur une fin de mot, sans ponctuation ni petit mot avant « … »', () => {
    const longue =
      'Entre exposition souveraine croissante, raréfaction des ressources extérieures et tensions sur les dépôts, le secteur bancaire traverse une période inédite.';
    const resume = resumeDeCarte(longue, 104);
    expect(resume).toBe('Entre exposition souveraine croissante, raréfaction des ressources extérieures et tensions…');
    expect(resume.length).toBeLessThanOrEqual(105);
    // La virgule de « dépôts, » ne reste pas devant le « … ».
    expect(resumeDeCarte(longue, 107)).toBe(
      'Entre exposition souveraine croissante, raréfaction des ressources extérieures et tensions sur les dépôts…',
    );
    expect(resumeDeCarte(longue, 40)).toBe('Entre exposition souveraine croissante…');
  });

  it('ne finit jamais sur un groupe soudé qui se termine par un petit mot', () => {
    expect(resumeDeCarte('Les marchés basculent dans\u00a0le rouge vif après la séance.', 31)).toBe('Les marchés basculent…');
  });

  it('rend une chaîne vide sans résumé', () => {
    expect(resumeDeCarte(undefined)).toBe('');
    expect(resumeDeCarte('  \n ')).toBe('');
  });
});
