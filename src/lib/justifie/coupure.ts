/**
 * Les coupures d'un paragraphe, calculées d'un coup sur tout le paragraphe, à
 * la manière de TeX, à partir des largeurs mesurées des mots. Sans
 * navigateur : le régleur (regleur.ts) mesure, appelle, puis impose le
 * résultat (retours à la ligne sur téléphone, soudures en justifié).
 *
 * Chaque fin de ligne fautive coûte un poids. Les règles du propriétaire (mémoire
 * « jamais de fin de ligne courte ») pèsent 3 : dernière ligne de trois mots
 * ou moins (3,5 pour deux, 4 pour un seul), début de phrase de un à quatre
 * mots abandonné en bout de ligne (quatre depuis le 23/12/2026, comme l'outil
 * de contrôle des documents : « À défaut d’accord amiable » restait en bout de
 * ligne), ponctuation en tête de ligne, et en justifié un mot-outil en bout
 * de ligne et un blanc trop grand entre deux mots (davantage à mesure qu'il
 * grandit). En justifié, une ligne déjà visiblement étirée sous ce plafond
 * (`blancSouple`) compte à part, dans `souple` : à poids égal, la coupe la
 * moins étirée l'emporte, sans jamais lui sacrifier une règle du propriétaire
 * (des blancs de 20 à 24 px restaient tolérés, relevé du 23/12/2026). Sur
 * téléphone (drapeau), le mot-outil en bout de ligne est permis
 * depuis le 12/12/2026, comme chez les grands sites : l'éviter coupait les
 * lignes trop tôt (79 % de remplissage moyen et une ligne sur cinq sous 70 %
 * à 390 px, contre 90 % et aucune après). Toujours sur téléphone, une
 * ligne vide aux deux tiers pèse 2,5 et une ligne creuse (sous la moitié de
 * la colonne) pèse 1 : elle se voit moins qu'un mot abandonné, et une
 * première ligne courte est permise. À poids égal, le drapeau le plus régulier
 * (lignes au-dessus de 70 % de la colonne) ou les blancs les plus égaux
 * (justifié) l'emportent.
 */
import { estUnMot, FIN_INTERDITE, finitUnePhrase, NUMERO, ouvreUnePhrase } from './regles';

export interface Unite {
  /** Largeur mesurée, en pixels. */
  largeur: number;
  /** Les mots de l'unité, dans l'ordre : plusieurs quand une espace insécable ou une adresse les lie. */
  mots: string[];
}

export interface Mise {
  /** Largeur utile de la colonne, en pixels. */
  colonne: number;
  /** Un autre paragraphe suit dans le même bloc. */
  suite: boolean;
  /** Justifié : le plus grand blanc permis entre deux mots, en pixels. Absent sur téléphone (drapeau). */
  blancMax?: number;
  /**
   * Justifié : au-delà de ce blanc (en pixels, sous `blancMax`), la ligne se
   * voit déjà étirée. Elle compte dans `souple`, jamais dans `poids`.
   */
  blancSouple?: number;
  /**
   * Justifié : de combien un groupe soudé peut déborder de la colonne sans
   * être renvoyé à la ligne. Safari ne compte pas l'espace qui le précède
   * (3,4 puis 4,2 px de débord tolérés, mesurés le 08/12/2026 en Inter
   * 15 px), Chrome ne tolère rien.
   */
  debord?: number;
}

export interface Bilan {
  /** Fins de ligne fautives. */
  defauts: number;
  /** Leur poids total. */
  poids: number;
  /**
   * Justifié : lignes étirées sous le plafond, de 1 (blanc à `blancSouple`) à
   * 2 (blanc à `blancMax`) chacune. Départage deux coupes de même poids.
   */
  souple: number;
}

/** La coupe `a` pèse moins que `b`, ou autant avec des lignes moins étirées. */
export function plusLegere(a: Bilan, b: Bilan): boolean {
  if (a.poids < b.poids - 1e-9) return true;
  return Math.abs(a.poids - b.poids) <= 1e-9 && a.souple < b.souple - 1e-9;
}

export interface Coupe extends Bilan {
  /** Rang de la première unité de chaque ligne ; la première ligne commence à 0. */
  debuts: number[];
}

/** Sous 35 % de la colonne, une ligne fait un trou ; sous 50 %, elle est creuse ; sous 70 %, le drapeau se voit. */
const TROU = 0.35;
const CREUSE = 0.5;
const REGULIER = 0.7;
const GRAVE = 3;
/** Une ligne vide aux deux tiers se voit, mais moins qu'un début de phrase abandonné : la phrase qui suit part en tête de ligne. */
const TROUEE = 2.5;
const LEGER = 1;
const DEFAUT = 1e6;
/** Une ligne étirée pèse plus que tout écart de blancs, et cent fois moins qu'une règle du propriétaire. */
const ETIRE = 1e4;
/** Un début de phrase de un à quatre mots en bout de ligne est abandonné (règle de la maison). */
const DEBUT_MAX = 4;
const PONCTUATION_EN_TETE = /^[:;!?»,.)]/;

/**
 * Les règles d'un paragraphe : `espaces[i]` est la largeur naturelle de
 * l'espace entre les unités i et i + 1.
 */
function regles(unites: readonly Unite[], espaces: readonly number[], mise: Mise) {
  const { colonne, suite, blancMax, blancSouple } = mise;
  const n = unites.length;
  const largeurs = [0];
  for (const u of unites) largeurs.push(largeurs[largeurs.length - 1]! + u.largeur);
  const blancs = [0];
  for (let i = 0; i < n - 1; i += 1) blancs.push(blancs[blancs.length - 1]! + (espaces[i] ?? 0));
  const vrais = [0];
  for (const u of unites) vrais.push(vrais[vrais.length - 1]! + u.mots.filter(estUnMot).length);
  const triees = [...espaces].sort((x, y) => x - y);
  const espace = triees[Math.floor(triees.length / 2)] ?? 4;
  const premier = (u: Unite) => u.mots[0] ?? '';
  const dernier = (u: Unite) => u.mots[u.mots.length - 1] ?? '';
  // Une phrase s'ouvre à l'unité x quand la précédente en finit une (un numéro en tête, « 4. », n'en finit pas).
  const ouvre = unites.map(
    (u, x) => x > 0 && !(x === 1 && NUMERO.test(dernier(unites[0]!))) && finitUnePhrase(dernier(unites[x - 1]!)) && ouvreUnePhrase(premier(u)),
  );
  /** Largeur naturelle de la ligne des unités a à b comprises. */
  const largeur = (a: number, b: number) => largeurs[b + 1]! - largeurs[a]! + blancs[b]! - blancs[a]!;
  /** Justifié : ce que chaque espace de la ligne gagne pour l'étirer jusqu'à la colonne. */
  const ajout = (a: number, b: number) => (colonne - largeur(a, b)) / Math.max(1, b - a);
  const compter = (bilan: Bilan, poids: number) => {
    bilan.defauts += 1;
    bilan.poids += poids;
  };
  return {
    n,
    largeur,
    /** Défauts d'une ligne qui n'est pas la dernière (unités a à b ; la suivante commence en b + 1). */
    ligne(a: number, b: number): Bilan {
      const bilan = { defauts: 0, poids: 0, souple: 0 };
      // Mot-outil en bout de ligne : interdit en justifié (tablette, ordinateur). Sur téléphone,
      // permis, comme chez les grands sites (Stripe, New York Times) : l'éviter obligeait à
      // couper les lignes trop tôt, d'où de grands blancs à droite (le propriétaire, 12/12/2026).
      if (blancMax !== undefined && FIN_INTERDITE.has(dernier(unites[b]!).toLowerCase())) compter(bilan, GRAVE);
      for (let x = b; x > a; x -= 1) {
        if (!ouvre[x]) continue;
        const mots = vrais[b + 1]! - vrais[x]!;
        if (mots >= 1 && mots <= DEBUT_MAX) compter(bilan, GRAVE);
        break;
      }
      if (b + 1 < n && PONCTUATION_EN_TETE.test(premier(unites[b + 1]!))) compter(bilan, GRAVE);
      const part = largeur(a, b) / colonne;
      if (blancMax !== undefined) {
        // Un mot seul ne s'étire pas : la ligne reste à gauche, avec un trou à droite.
        if (a === b) {
          if (part < 0.9) compter(bilan, GRAVE * 2);
        } else {
          // Un blanc à peine trop grand pèse comme un mot-outil abandonné ; un blanc d'une fois et demie le plafond, deux fois plus.
          const blanc = espace + ajout(a, b);
          if (blanc > blancMax) compter(bilan, GRAVE * (1 + (blanc - blancMax) / (blancMax / 2)));
          // Sous le plafond, un blanc déjà visible compte à part : il départage, il ne l'emporte jamais sur une règle.
          else if (blancSouple !== undefined && blanc > blancSouple && blancSouple < blancMax) {
            bilan.souple += 1 + (blanc - blancSouple) / (blancMax - blancSouple);
          }
        }
      } else if (part < TROU) compter(bilan, TROUEE);
      else if (part < CREUSE) compter(bilan, LEGER);
      return bilan;
    },
    /** Défauts de la dernière ligne (unités a à n - 1). */
    fin(a: number): Bilan {
      const bilan = { defauts: 0, poids: 0, souple: 0 };
      const mots = vrais[n]! - vrais[a]!;
      // Un mot seul dessous se voit plus que deux, deux plus que trois.
      if (vrais[n]! >= 8) {
        if (mots <= 3) compter(bilan, GRAVE + (3 - Math.max(mots, 1)) / 2);
        else if (suite && largeur(a, n - 1) / colonne < CREUSE) compter(bilan, LEGER);
      } else if (a > 0 && mots <= 1) compter(bilan, GRAVE + 1);
      return bilan;
    },
    /** À poids égal : le drapeau le plus régulier, ou les blancs les plus égaux. */
    ecart(a: number, b: number) {
      if (blancMax !== undefined) return (ajout(a, b) / espace) ** 2 * 100;
      const part = largeur(a, b) / colonne;
      return (part < REGULIER ? 1e3 : 0) + (1 - part) ** 2 * 100;
    },
  };
}

/**
 * La meilleure découpe du paragraphe ; null si une unité ne tient pas dans la
 * colonne. En justifié, la ligne suivante ne doit pas tenir tout entière au
 * bout de la précédente : une soudure n'empêcherait pas le navigateur de l'y
 * remonter.
 */
export function couper(unites: readonly Unite[], espaces: readonly number[], mise: Mise): Coupe | null {
  const r = regles(unites, espaces, mise);
  const n = r.n;
  if (n === 0) return { debuts: [], defauts: 0, poids: 0, souple: 0 };
  // Une marge d'un pixel : à la limite, Safari envoie le mot à la ligne suivante.
  const tient = (a: number, b: number) => r.largeur(a, b) <= mise.colonne - 1;
  if (unites.some((_, i) => !tient(i, i))) return null;
  const imposable = (a: number, c: number) => mise.blancMax === undefined || r.largeur(a, c) > mise.colonne + (mise.debord ?? 1);
  interface Etat extends Bilan {
    cout: number;
    /** Début de la ligne d'avant ; -1 pour la première ligne. */
    avant: number;
  }
  // L'état est la dernière ligne posée, [s, e[.
  const etats = new Map<number, Etat>();
  const cle = (s: number, e: number) => s * (n + 1) + e;
  for (let e = 1; e <= n; e += 1) {
    for (let s = e - 1; s >= 0 && tient(s, e - 1); s -= 1) {
      const derniere = e === n;
      const b = derniere ? r.fin(s) : r.ligne(s, e - 1);
      const c = b.poids * DEFAUT + b.souple * ETIRE + (derniere ? 0 : r.ecart(s, e - 1));
      if (s === 0) {
        etats.set(cle(0, e), { cout: c, avant: -1, defauts: b.defauts, poids: b.poids, souple: b.souple });
        continue;
      }
      let mieux: Etat | undefined;
      for (let p = s - 1; p >= 0 && tient(p, s - 1); p -= 1) {
        const precedent = etats.get(cle(p, s));
        if (!precedent || !imposable(p, e - 1)) continue;
        if (!mieux || precedent.cout + c < mieux.cout) {
          mieux = {
            cout: precedent.cout + c,
            avant: p,
            defauts: precedent.defauts + b.defauts,
            poids: precedent.poids + b.poids,
            souple: precedent.souple + b.souple,
          };
        }
      }
      if (mieux) etats.set(cle(s, e), mieux);
    }
  }
  let finale: { s: number; etat: Etat } | undefined;
  for (let s = n - 1; s >= 0 && tient(s, n - 1); s -= 1) {
    const etat = etats.get(cle(s, n));
    if (etat && (!finale || etat.cout < finale.etat.cout)) finale = { s, etat };
  }
  if (!finale) return null;
  const debuts: number[] = [];
  for (let s = finale.s, e = n; ; ) {
    debuts.unshift(s);
    const etat = etats.get(cle(s, e))!;
    if (etat.avant < 0) break;
    e = s;
    s = etat.avant;
  }
  return { debuts, defauts: finale.etat.defauts, poids: finale.etat.poids, souple: finale.etat.souple };
}

/** Les défauts d'une découpe donnée (celle du navigateur), avec les mêmes règles. */
export function defautsDe(unites: readonly Unite[], espaces: readonly number[], mise: Mise, debuts: readonly number[]): Bilan {
  const r = regles(unites, espaces, mise);
  const total = { defauts: 0, poids: 0, souple: 0 };
  debuts.forEach((a, l) => {
    const b = l === debuts.length - 1 ? r.fin(a) : r.ligne(a, debuts[l + 1]! - 1);
    total.defauts += b.defauts;
    total.poids += b.poids;
    total.souple += b.souple;
  });
  return total;
}
