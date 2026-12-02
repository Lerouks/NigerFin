import { describe, it, expect } from 'vitest';
import { idDeLAncre } from '@/components/finance/OuvrirSurAncre';

// Les volets de Finance s'ouvrent depuis un lien (/finance#seance-brvm). Une
// ancre abîmée par une messagerie ne doit jamais faire planter la page (02/12/2026).
describe('ancre d’un volet de Finance', () => {
  it('lit l’identifiant visé', () => {
    expect(idDeLAncre('#seance-brvm')).toBe('seance-brvm');
    expect(idDeLAncre('#cours%2Ddu%2Djour')).toBe('cours-du-jour');
  });

  it('rend une chaîne vide sans ancre ou sur une ancre mal encodée, sans erreur', () => {
    expect(idDeLAncre('')).toBe('');
    expect(idDeLAncre('#')).toBe('');
    expect(() => idDeLAncre('#%E0%A4%A')).not.toThrow();
    expect(idDeLAncre('#%E0%A4%A')).toBe('');
  });
});
