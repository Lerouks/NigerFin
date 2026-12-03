import { describe, expect, it } from 'vitest';
import { formatDeLaCase, largeurDuConteneur } from '@/components/securite/Turnstile';

// La case de Cloudflare au format « flexible » fait au moins 300 px : sous
// cette largeur, elle faisait déborder la page sur les petits téléphones.
describe('formatDeLaCase', () => {
  it('prend le format compact quand la place fait moins de 300 px', () => {
    expect(formatDeLaCase(110)).toBe('compact');
    expect(formatDeLaCase(264)).toBe('compact');
    expect(formatDeLaCase(299.5)).toBe('compact');
  });

  it('garde le format flexible à partir de 300 px', () => {
    expect(formatDeLaCase(300)).toBe('flexible');
    expect(formatDeLaCase(520)).toBe('flexible');
  });

  it('garde le format flexible quand la largeur est inconnue (bloc masqué)', () => {
    expect(formatDeLaCase(0)).toBe('flexible');
    expect(formatDeLaCase(Number.NaN)).toBe('flexible');
  });
});

describe('largeurDuConteneur', () => {
  /** Un conteneur factice : il note son affichage au moment de la mesure. */
  function conteneur(largeur: number, display: string) {
    const vu: string[] = [];
    const element = {
      style: { display },
      getBoundingClientRect: () => {
        vu.push(element.style.display);
        return { width: largeur };
      },
    };
    return { element: element as unknown as HTMLElement, vu };
  }

  it('mesure le conteneur affiché, puis lui rend son affichage', () => {
    const { element, vu } = conteneur(264, '');
    expect(largeurDuConteneur(element)).toBe(264);
    expect(vu).toEqual(['block']);
    expect(element.style.display).toBe('');
  });

  it('rend aussi un affichage déjà fixé à la main', () => {
    const { element } = conteneur(320, 'none');
    expect(largeurDuConteneur(element)).toBe(320);
    expect(element.style.display).toBe('none');
  });
});
