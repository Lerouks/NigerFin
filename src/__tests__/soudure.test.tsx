import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Soudure } from '@/components/Soudure';

const INS = ' ';
const rendu = (texte: string) => renderToStaticMarkup(<Soudure texte={texte} />);
const LIBRE = 'class="whitespace-nowrap max-[319px]:whitespace-normal"';

describe('Soudure : les soudures entre deux mots cèdent sous 320 px', () => {
  it('fait de chaque groupe soudé un morceau insécable par le style, avec des espaces ordinaires', () => {
    const html = rendu(`Le${INS}paiement${INS}passe${INS}par${INS}iPayMoney, sur${INS}sa${INS}page${INS}sécurisée.`);
    expect(html).toBe(`<span ${LIBRE}>Le paiement passe par iPayMoney,</span> <span ${LIBRE}>sur sa page sécurisée.</span>`);
  });

  it('garde les insécables de la typographie : avant « : », entre un nombre et son unité', () => {
    expect(rendu(`Votre argent${INS}: banques,${INS}crédit`)).toBe(`Votre argent${INS}: <span ${LIBRE}>banques, crédit</span>`);
    expect(rendu(`Dès 5 000${INS}FCFA`)).toBe(`Dès 5 000${INS}FCFA`);
    expect(rendu(`«${INS}Choix${INS}»`)).toBe(`«${INS}Choix${INS}»`);
  });

  it('laisse tel quel un texte sans soudure', () => {
    expect(rendu('Un texte sans soudure.')).toBe('Un texte sans soudure.');
  });
});
