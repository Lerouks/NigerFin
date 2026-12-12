import { describe, expect, it } from 'vitest';
import { couper, defautsDe, type Mise, type Unite } from '@/lib/justifie/coupure';
import { FIN_INTERDITE } from '@/lib/justifie/regles';

// Des largeurs simples : 8 px par lettre, 4 px par espace.
const unites = (texte: string): Unite[] => texte.split(' ').map((mot) => ({ largeur: mot.length * 8, mots: [mot] }));
const espaces = (u: Unite[]) => u.slice(1).map(() => 4);
const largeur = (u: Unite[], a: number, b: number) => {
  let x = 0;
  for (let i = a; i <= b; i += 1) x += u[i]!.largeur + (i < b ? 4 : 0);
  return x;
};
/** Les coupures du navigateur : chaque ligne prend tout ce qui tient. */
const glouton = (u: Unite[], colonne: number) => {
  const debuts = [0];
  for (let i = 1; i < u.length; i += 1) if (largeur(u, debuts[debuts.length - 1]!, i) > colonne - 1) debuts.push(i);
  return debuts;
};
const lignes = (u: Unite[], debuts: number[]) => debuts.map((d, l) => u.slice(d, debuts[l + 1] ?? u.length).flatMap((x) => x.mots));

const PAIEMENTS = 'Les paiements sont traités par un prestataire de paiement spécialisé et les tarifs sont indiqués en francs CFA pour tous les lecteurs du site.';

describe('coupures d’un paragraphe calculées d’un coup', () => {
  it('sur téléphone, garde les lignes pleines et une dernière ligne d’au moins quatre mots', () => {
    const u = unites(PAIEMENTS);
    const mise: Mise = { colonne: 300, suite: false };
    const coupe = couper(u, espaces(u), mise)!;
    expect(coupe.defauts).toBe(0);
    const L = lignes(u, coupe.debuts);
    expect(L[L.length - 1]!.length).toBeGreaterThanOrEqual(4);
    coupe.debuts.forEach((d, l) => expect(largeur(u, d, (coupe.debuts[l + 1] ?? u.length) - 1)).toBeLessThanOrEqual(299));
    // Plus de grand blanc à droite : chaque ligne, sauf la dernière, remplit au moins 70 % de la colonne.
    coupe.debuts.slice(0, -1).forEach((d, l) => expect(largeur(u, d, coupe.debuts[l + 1]! - 1)).toBeGreaterThanOrEqual(210));
  });

  it('permet un mot-outil en bout de ligne sur téléphone, jamais en justifié', () => {
    const u = unites(PAIEMENTS);
    const naturel = glouton(u, 300);
    // Le navigateur laisse « un » et « et » en bout de ligne.
    const finsOutils = lignes(u, naturel).slice(0, -1).filter((l) => FIN_INTERDITE.has(l[l.length - 1]!.toLowerCase())).length;
    expect(finsOutils).toBeGreaterThan(0);
    const telephone = defautsDe(u, espaces(u), { colonne: 300, suite: false }, naturel);
    const justifie = defautsDe(u, espaces(u), { colonne: 300, suite: false, blancMax: 1e3 }, naturel);
    expect(justifie.defauts - telephone.defauts).toBe(finsOutils);
  });

  it('ne laisse pas une phrase commencer par un à trois mots en bout de ligne', () => {
    const u = unites('Le site mesure son audience sans publicité. Si vous l’acceptez, il garde aussi vos préférences de lecture.');
    const coupe = couper(u, espaces(u), { colonne: 330, suite: false })!;
    expect(coupe.defauts).toBe(0);
    for (const ligne of lignes(u, coupe.debuts).slice(0, -1)) {
      const fin = ligne.slice(-3);
      const ouverture = fin.findIndex((mot, i) => i > 0 && /[.!?]$/.test(fin[i - 1]!) && /^\p{Lu}/u.test(mot));
      expect(ouverture).toBe(-1);
    }
  });

  it('en justifié, garde des blancs sous le plafond et une ligne qui ne tient jamais au bout de la précédente', () => {
    const u = unites(PAIEMENTS);
    const mise: Mise = { colonne: 300, suite: false, blancMax: 24, debord: 6 };
    const coupe = couper(u, espaces(u), mise)!;
    expect(coupe).not.toBeNull();
    const bornes = coupe.debuts.map((d, l) => [d, (coupe.debuts[l + 1] ?? u.length) - 1] as const);
    bornes.slice(0, -1).forEach(([a, b]) => {
      // Chaque espace s'étire de ce qui manque à la ligne pour remplir la colonne.
      expect(4 + (300 - largeur(u, a, b)) / (b - a)).toBeLessThanOrEqual(24);
    });
    // Sinon, une soudure en tête de ligne n'empêcherait pas le navigateur de la remonter.
    for (let l = 1; l < bornes.length; l += 1) expect(largeur(u, bornes[l - 1]![0], bornes[l]![1])).toBeGreaterThan(306);
  });

  it('renonce quand un mot ne tient pas dans la colonne', () => {
    const u = unites('Un identifiant NE-NIM-01-2026-B12-00204-ANNEXE-TROP-LONG ici.');
    expect(couper(u, espaces(u), { colonne: 200, suite: false })).toBeNull();
  });

  it('compte un mot seul sur la dernière ligne plus lourd que deux', () => {
    const u = unites('Le Site est hébergé par des prestataires techniques spécialisés.');
    const mise: Mise = { colonne: 400, suite: false };
    const unSeul = defautsDe(u, espaces(u), mise, [0, 8]);
    const deux = defautsDe(u, espaces(u), mise, [0, 7]);
    expect(unSeul.defauts).toBe(1);
    expect(deux.defauts).toBe(1);
    expect(unSeul.poids).toBeGreaterThan(deux.poids);
  });
});
