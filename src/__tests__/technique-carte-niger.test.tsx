import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARTE_NIGER, POINTS_EN_TRAIT } from '@/components/coming-soon/carte-niger';
import { CarteNigerEntreprises } from '@/components/niger/CarteNigerEntreprises';
import { CarteSiege } from '@/components/niger/CarteSiege';

/**
 * La carte du Niger en points, allégée le 23/12/2026 : les 2 496 ronds, écrits
 * un par un dans le HTML puis une seconde fois dans les données de React,
 * pesaient environ 300 Ko sur la page Niger et sur chaque fiche entreprise.
 * Ils sont dessinés par un seul tracé en pointillé : un tiret de longueur
 * nulle tous les 13, à bouts ronds de 5,4, fait un rond de rayon 2,7.
 * Comparées capture contre capture (WebKit et Chromium, 343 à 1 000 px de
 * large, écrans x1 à x3), les cartes rendent comme avant : dans WebKit, au plus
 * 195 pixels changent sur 0,8 à 1,3 million ; dans Chromium, seul le lissage
 * du bord des ronds bouge, d'au plus 11 niveaux sur 255, invisible à l'œil.
 */

const { pas, lignes } = CARTE_NIGER;

/** Les points du pays, décodés de CARTE_NIGER comme le faisaient les cartes. */
function pointsDeLaGrille(): string[] {
  const points: string[] = [];
  lignes.forEach((plages, rang) => {
    for (let i = 0; i < plages.length; i += 2) {
      for (let colonne = plages[i]!; colonne <= plages[i + 1]!; colonne += 1) {
        points.push(`${pas / 2 + colonne * pas},${pas / 2 + rang * pas}`);
      }
    }
  });
  return points;
}

/** Les traits du tracé : « M x y H fin », un par plage de points. */
function traits(d: string): { x: number; y: number; fin: number }[] {
  const morceaux = Array.from(d.matchAll(/M([\d.]+) ([\d.]+)H([\d.]+)/g));
  expect(morceaux.map((m) => m[0]).join('')).toBe(d);
  return morceaux.map((m) => ({ x: Number(m[1]), y: Number(m[2]), fin: Number(m[3]) }));
}

/**
 * Où le navigateur pose les ronds : le pointillé repart au début de chaque
 * trait, et un tiret de longueur nulle tombe tous les « pas », tant qu'il
 * reste DANS le trait (un tiret posé au bout exact n'est pas dessiné).
 */
function rondsDessines(d: string, periode: number): string[] {
  const ronds: string[] = [];
  for (const { x, y, fin } of traits(d)) {
    for (let distance = 0; distance < fin - x; distance += periode) ronds.push(`${x + distance},${y}`);
  }
  return ronds;
}

describe('carte du Niger : les points en un seul tracé', () => {
  it('dessine exactement les 2 496 points de la grille, ni plus ni moins', () => {
    const grille = pointsDeLaGrille();
    expect(grille).toHaveLength(2496);
    const [tiret, ecart] = POINTS_EN_TRAIT.strokeDasharray.split(' ').map(Number);
    expect(tiret).toBe(0);
    const ronds = rondsDessines(POINTS_EN_TRAIT.d, tiret! + ecart!);
    expect(ronds).toEqual(grille);
  });

  it('chaque rond garde le rayon de 2,7 des anciens ronds, à bouts ronds', () => {
    expect(POINTS_EN_TRAIT.strokeWidth / 2).toBe(2.7);
    expect(POINTS_EN_TRAIT.strokeLinecap).toBe('round');
    expect(POINTS_EN_TRAIT.strokeDasharray).toBe(`0 ${pas}`);
  });

  it('chaque trait finit un demi-pas après son dernier point : le dernier tiret est dessiné, aucun de plus', () => {
    for (const { x, fin } of traits(POINTS_EN_TRAIT.d)) {
      const longueur = fin - x;
      expect(longueur % pas).toBe(pas / 2);
    }
  });
});

describe('cartes de la page Niger et des fiches entreprises', () => {
  const ENTREPRISES = [
    { nom: 'Entreprise A', slug: 'a', secteur: 'Banque', ville: 'Niamey' },
    { nom: 'Entreprise B', slug: 'b', secteur: 'Énergie', ville: 'Niamey' },
    { nom: 'Entreprise D', slug: 'd', secteur: 'Mines', ville: 'Arlit' },
  ];
  const cas = [
    ['page Niger', renderToStaticMarkup(<CarteNigerEntreprises entreprises={ENTREPRISES} />)],
    ['fiche entreprise', renderToStaticMarkup(<CarteSiege ville="Arlit" entreprise="Entreprise D" />)],
  ] as const;

  it.each(cas)('%s : un seul tracé pour les points, même couleur et même opacité', (_nom, html) => {
    const traces = html.match(/<path [^>]*>/g) ?? [];
    expect(traces).toHaveLength(1);
    const trace = traces[0]!;
    expect(trace).toContain('stroke-width="5.4"');
    expect(trace).toContain('stroke-linecap="round"');
    expect(trace).toContain('stroke-dasharray="0 13"');
    expect(trace).toContain('fill="none"');
    expect(trace).toContain('stroke="#8a8e95"');
    expect(trace).toContain('opacity="0.5"');
  });

  it.each(cas)('%s : plus aucun rond par point, la carte pèse quelques Ko au lieu d’environ 120', (_nom, html) => {
    // Restent les ronds des villes et du siège, jamais ceux du pays.
    expect((html.match(/<circle/g) ?? []).length).toBeLessThanOrEqual(10);
    expect(html.length).toBeLessThan(8000);
  });
});
