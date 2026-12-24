import { describe, expect, it } from 'vitest';
import { focusSuivant } from '@/hooks/useFenetreModale';

// Tab et Maj+Tab dans une fenêtre modale (newsletter, recherche, suppression du
// compte) : le focus fait le tour de la fenêtre sans jamais en sortir.
describe('focusSuivant', () => {
  const fenetre = 'fenetre';
  const elements = ['champ', 'bouton', 'fermer'];

  it('Tab sur le dernier élément revient au premier', () => {
    expect(focusSuivant(elements, 'fermer', false, fenetre, true)).toBe('champ');
  });

  it('Maj+Tab sur le premier élément, ou sur la fenêtre, va au dernier', () => {
    expect(focusSuivant(elements, 'champ', true, fenetre, true)).toBe('fermer');
    expect(focusSuivant(elements, fenetre, true, fenetre, true)).toBe('fermer');
  });

  it('au milieu, laisse le navigateur avancer', () => {
    expect(focusSuivant(elements, 'bouton', false, fenetre, true)).toBeNull();
    expect(focusSuivant(elements, 'bouton', true, fenetre, true)).toBeNull();
    expect(focusSuivant(elements, fenetre, false, fenetre, true)).toBeNull();
  });

  it('ramène dans la fenêtre un focus resté derrière le voile', () => {
    expect(focusSuivant(elements, 'lien-derriere', false, fenetre, false)).toBe('champ');
    expect(focusSuivant(elements, 'lien-derriere', true, fenetre, false)).toBe('fermer');
  });

  it('sans élément focalisable, garde le focus sur la fenêtre', () => {
    expect(focusSuivant([], null, false, fenetre, false)).toBe(fenetre);
  });
});
