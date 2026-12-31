/**
 * Les fins de ligne du texte des pages légales, réglées sur le rendu réel, et
 * celles de leurs intertitres.
 *
 * Le texte est aligné à gauche sur téléphone et justifié à partir de 640 px,
 * sans césure (TexteJustifie.module.css, décision du propriétaire du 08/12/2026). Une
 * bonne fin de ligne, c'est :
 * - en justifié (tablette et ordinateur), jamais un mot-outil en bout de ligne
 *   (« de », « les », « pour »…) ; sur téléphone, il est permis, comme chez
 *   les grands sites, pour que les lignes restent pleines (12/12/2026) ;
 * - jamais un début de phrase de un à quatre mots en bout de ligne (trois
 *   dans un intertitre) ;
 * - en justifié, des blancs aussi égaux que possible : au-delà de 1,1 fois la
 *   taille du texte, une ligne étirée se voit et le paragraphe est recoupé
 *   si une coupe moins étirée respecte les autres règles (23/12/2026) ;
 * - jamais une ponctuation en tête de ligne ;
 * - jamais une dernière ligne de paragraphe de un à trois mots, ni à moitié
 *   vide quand un autre paragraphe suit ;
 * - jamais un numéro ni une adresse coupés.
 *
 * Texte courant : chaque paragraphe qui a une fin de ligne fautive est recoupé
 * d'un coup (coupure.ts), à la manière de TeX : toutes ses coupures possibles
 * sont comparées, et la meilleure laisse le moins de défauts, puis le drapeau
 * le plus régulier (téléphone) ou les blancs les plus égaux (justifié).
 *
 * Intertitres (centrés, jamais justifiés) : on soude, ligne par ligne et de
 * haut en bas, les mots qu'une fin de ligne fautive sépare. Une soudure est un
 * span nowrap qui contient le mot et l'espace qui le suit : une espace seule
 * soudée derrière un mot isolé dans son propre élément ne tient pas dans
 * Chrome, qui coupe à la frontière des deux éléments (vu le 05/12/2026).
 *
 * Retours à la ligne imposés et soudures se défont, dans l'ordre inverse, en
 * rendant à chaque nœud de texte son contenu d'origine.
 */

import { couper, defautsDe, plusLegere, type Coupe, type Unite } from './coupure';
import { defautsDeLigne, estUnMot, finitUnePhrase, NUMERO, ouvreUnePhrase, type Defaut } from './regles';

interface Mot {
  texte: string;
  noeud: Text;
  debut: number;
  fin: number;
  /** Le mot finit son paragraphe : un saut de ligne le suit (texte en pre-line). */
  finDeParagraphe: boolean;
  rects: DOMRect[];
  haut: number;
}

interface Ligne {
  haut: number;
  mots: number[];
}

export interface Bilan {
  soudures: number;
  essais: number;
  /** Fins de ligne laissées telles quelles faute de soudure sans grand blanc. */
  restants: string[];
}

const annulations = new WeakMap<Element, (() => void)[]>();

/** Rend au bloc son texte d'origine, sans aucune soudure. */
export function defaire(bloc: Element) {
  const pile = annulations.get(bloc);
  while (pile && pile.length) pile.pop()!();
}

const STYLE_SOUDURE = 'white-space:nowrap';
/**
 * Règle les fins de ligne du bloc. `seuil` : le plus grand blanc toléré entre
 * deux mots d'une ligne justifiée, en em (1,6 em, soit 24 px en corps 15).
 * `souple` : le blanc, en em, à partir duquel une ligne justifiée se voit
 * étirée (1,1 em, soit 16,5 px en corps 15, pour une espace normale de 4 px) :
 * le régleur cherche alors une coupe moins étirée, sans enfreindre les autres
 * règles (des blancs de 20 à 24 px restaient tolérés, relevé du 23/12/2026).
 */
export function reglerBloc(bloc: HTMLElement, seuil = 1.6, souple = 1.1): Bilan {
  const bilan: Bilan = { soudures: 0, essais: 0, restants: [] };
  const pile = annulations.get(bloc) ?? [];
  annulations.set(bloc, pile);
  const style = getComputedStyle(bloc);
  if (style.display === 'none' || bloc.clientWidth === 0) return bilan;
  const corps = parseFloat(style.fontSize) || 15;
  // Un titre n'est pas justifié : un mot seul sur une ligne n'y fait pas de trou.
  const justifie = style.textAlign === 'justify';
  // Texte courant aligné à gauche (téléphone), à distinguer d'un intertitre centré.
  const drapeau = !justifie && bloc.hasAttribute('data-justifie');
  const blancMax = seuil * corps;
  const blancSouple = souple * corps;
  const colonne = bloc.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const plage = document.createRange();
  let mots: Mot[] = [];

  const collecter = () => {
    mots = [];
    /** Un retour à la ligne du texte clôt le paragraphe du mot d'avant, même quand il est dans un autre nœud. */
    const clore = () => {
      const dernier = mots[mots.length - 1];
      if (dernier) dernier.finDeParagraphe = true;
    };
    const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      if (n instanceof Element) {
        // Les retours à la ligne que pose le régleur (data-soudure) ne closent rien.
        if (n.tagName === 'BR' && !n.hasAttribute('data-soudure')) clore();
        continue;
      }
      const texte = n as Text;
      let apres = 0;
      for (const m of texte.data.matchAll(/\S+/g)) {
        if (texte.data.slice(apres, m.index).includes('\n')) clore();
        apres = m.index + m[0].length;
        mots.push({ texte: m[0], noeud: texte, debut: m.index, fin: apres, finDeParagraphe: false, rects: [], haut: 0 });
      }
      if (texte.data.slice(apres).includes('\n')) clore();
    }
  };
  const mesurer = (m: Mot) => {
    plage.setStart(m.noeud, m.debut);
    plage.setEnd(m.noeud, m.fin);
    m.rects = [...plage.getClientRects()].filter((r) => r.width > 0);
    m.haut = m.rects.length ? Math.round(m.rects[0]!.top) : Number.NaN;
    return m.rects.length > 0;
  };
  /** Au plus `nombre` lignes complètes à partir du mot `depuis`, et s'il reste du texte après elles. */
  const lignes = (depuis: number, nombre: number) => {
    const sortie: Ligne[] = [];
    let k = depuis;
    for (; k < mots.length; k += 1) {
      const m = mots[k]!;
      if (!mesurer(m)) continue;
      const courante = sortie[sortie.length - 1];
      if (!courante || Math.abs(m.haut - courante.haut) > 4) {
        if (sortie.length === nombre) break;
        sortie.push({ haut: m.haut, mots: [k] });
      } else courante.mots.push(k);
    }
    return { lignes: sortie, suite: k < mots.length };
  };
  /** Largeur de la ligne rapportée à la colonne (0 à 1). */
  const part = (L: Ligne) =>
    (Math.max(...L.mots.map((k) => mots[k]!.rects[0]!.right)) - Math.min(...L.mots.map((k) => mots[k]!.rects[0]!.left))) / colonne;
  const motsDuParagraphe = (k: number) => {
    let a = k;
    while (a > 0 && !mots[a - 1]!.finDeParagraphe) a -= 1;
    let b = k;
    while (b < mots.length - 1 && !mots[b]!.finDeParagraphe) b += 1;
    let total = 0;
    for (let x = a; x <= b; x += 1) if (estUnMot(mots[x]!.texte)) total += 1;
    return total;
  };
  /** La dernière ligne du paragraphe n'est que la fin du mot coupé qui termine A (« ser- ⏎ vice. »). */
  const finCoupee = (A: Ligne) => {
    const k = A.mots[A.mots.length - 1]!;
    const m = mots[k]!;
    if (m.rects.length < 2 || !(m.finDeParagraphe || k === mots.length - 1)) return false;
    return Math.abs(m.rects[m.rects.length - 1]!.top - m.rects[0]!.top) > 4;
  };
  const defauts = (A: Ligne, B: Ligne | undefined, apresB: boolean): Defaut[] => {
    const coupe: Defaut[] = finCoupee(A) ? [{ type: 'coupe' }] : [];
    if (!B) return coupe;
    const finA = mots[A.mots[A.mots.length - 1]!]!;
    const finB = mots[B.mots[B.mots.length - 1]!]!;
    const trouves = defautsDeLigne(
      A.mots.map((k) => ({
        texte: mots[k]!.texte,
        coupe: mots[k]!.rects.length > 1,
        numero: (k === 0 || mots[k - 1]!.finDeParagraphe) && NUMERO.test(mots[k]!.texte),
      })),
      B.mots.map((k) => ({ texte: mots[k]!.texte })),
      {
        derniere: finB.finDeParagraphe || !apresB,
        aFinitParagraphe: finA.finDeParagraphe,
        motsDuParagraphe: motsDuParagraphe(B.mots[0]!),
        partA: part(A),
        partB: part(B),
        suite: apresB,
      },
    );
    return [...trouves, ...coupe];
  };

  const dansUnNowrap = (n: Node) => {
    for (let e = n.parentElement; e && e !== bloc; e = e.parentElement) if (getComputedStyle(e).whiteSpace === 'nowrap') return true;
    return false;
  };
  /**
   * Chrome coupe encore à un <wbr> placé dans un élément insécable (Safari
   * non) : un courriel soudé en tête de ligne y laissait « contact@ » au bout
   * de la ligne d'avant, la coupe n'était pas tenue et tout le paragraphe
   * restait tel quel (Politique de confidentialité à 1 280 px, 23/12/2026).
   * La soudure retire donc ses <wbr>, et les remet en se défaisant.
   */
  const sansCoupureInterne = (soudure: Element) => {
    for (const w of soudure.querySelectorAll('wbr')) {
      const parent = w.parentNode!;
      const suivant = w.nextSibling;
      w.remove();
      pile.push(() => {
        parent.insertBefore(w, suivant);
      });
    }
  };
  /** Enveloppe les caractères [debut, fin) du nœud dans un span nowrap, de façon réversible. */
  const envelopper = (n: Text, debut: number, fin: number) => {
    const apres = fin < n.data.length ? n.splitText(fin) : null;
    const cible = debut > 0 ? n.splitText(debut) : n;
    const span = document.createElement('span');
    span.setAttribute('data-soudure', '');
    span.style.cssText = STYLE_SOUDURE;
    cible.replaceWith(span);
    span.appendChild(cible);
    pile.push(() => {
      if (cible !== n) {
        n.data += cible.data + (apres ? apres.data : '');
        span.remove();
      } else {
        span.replaceWith(n);
        if (apres) n.data += apres.data;
      }
      apres?.remove();
    });
    return true;
  };
  /** Soude le mot k au mot qui le suit : le mot et l'espace qui le suit dans un même span nowrap. */
  const lier = (k: number) => {
    const m = mots[k]!;
    let n: Text | null = m.noeud;
    let position = m.fin;
    if (position >= n.data.length) {
      const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
      marche.currentNode = n;
      n = marche.nextNode() as Text | null;
      position = 0;
      if (!n) return false;
    }
    if (n.data[position] !== ' ' || dansUnNowrap(n)) return false;
    // Intertitre, jamais justifié : une espace insécable suffit. Avec un élément insécable, Safari ne
    // revenait pas couper plus tôt : le titre débordait, la soudure était refusée, et « personnelles »
    // restait seul sous « 9. Protection des données » sur iPhone 17 Pro Max (31/12/2026).
    if (!justifie && !drapeau) {
      const espace = n;
      const brut = espace.data;
      espace.data = `${brut.slice(0, position)}\u00a0${brut.slice(position + 1)}`;
      pile.push(() => {
        espace.data = brut;
      });
      return true;
    }
    if (n === m.noeud) return envelopper(n, m.debut, position + 1);
    // Le mot est dans un élément (adresse, lien, mot déjà soudé) ou au bout de son nœud de texte : il part avec l'espace qui le suit.
    let element: Node | null = m.noeud;
    while (element && element.parentNode !== n.parentNode) element = element.parentNode;
    if (!element || element === bloc) return false;
    // React sépare deux textes voisins par un commentaire vide (« licence{' '}<a> ») : il entre dans la soudure.
    // Sans cela, le lien « CC BY-SA 4.0. » restait seul sur la dernière ligne (vu le 06/12/2026).
    const entre: Node[] = [];
    let x = element.nextSibling;
    while (x && x !== n && x.nodeType === Node.COMMENT_NODE) {
      entre.push(x);
      x = x.nextSibling;
    }
    if (x !== n) return false;
    // Au bout d'un nœud de texte, seul le mot est soudé, jamais tout le texte qui le précède.
    const coupe = element === m.noeud && m.debut > 0 ? m.noeud.splitText(m.debut) : null;
    const lie = coupe ?? element;
    const espace = n;
    const reste = espace.data.length > 1 ? espace.splitText(1) : null;
    const span = document.createElement('span');
    span.setAttribute('data-soudure', '');
    span.style.cssText = STYLE_SOUDURE;
    lie.parentNode!.insertBefore(span, lie);
    span.append(lie, ...entre, espace);
    pile.push(() => {
      span.replaceWith(...span.childNodes);
      if (reste) {
        espace.data += reste.data;
        reste.remove();
      }
      if (coupe) {
        m.noeud.data += coupe.data;
        coupe.remove();
      }
    });
    sansCoupureInterne(span);
    return true;
  };
  /**
   * Les mots de debutK à finK d'un seul tenant : ni passage à la ligne entre
   * eux, ni césure. S'ils sont dans des nœuds différents (une soudure ou une
   * adresse entre eux), on enveloppe les frères qui les portent.
   */
  const bloquer = (debutK: number, finK: number) => {
    const a = mots[debutK]!;
    const b = mots[finK]!;
    // Des mots déjà dans un élément insécable (une adresse seule en tête de ligne) sont déjà d'un seul tenant.
    if (a.noeud === b.noeud) return dansUnNowrap(a.noeud) || envelopper(a.noeud, a.debut, b.fin);
    plage.setStart(a.noeud, a.debut);
    plage.setEnd(b.noeud, b.fin);
    const parent = plage.commonAncestorContainer;
    if (!(parent instanceof Element) || !bloc.contains(parent) || dansUnNowrap(parent.firstChild ?? parent)) return false;
    const frere = (n: Node) => {
      let x = n;
      while (x.parentNode && x.parentNode !== parent) x = x.parentNode;
      return x;
    };
    let premier = frere(a.noeud);
    const dernier = frere(b.noeud);
    // Seuls les nœuds de texte posés directement sous le parent sont découpés au bord des mots.
    const coupeA = premier === a.noeud && a.debut > 0 ? a.noeud.splitText(a.debut) : null;
    if (coupeA) premier = coupeA;
    const resteB = dernier === b.noeud && b.fin < b.noeud.data.length ? b.noeud.splitText(b.fin) : null;
    const span = document.createElement('span');
    span.setAttribute('data-soudure', '');
    span.style.cssText = STYLE_SOUDURE;
    parent.insertBefore(span, premier);
    for (let x: Node | null = premier; x; ) {
      const suivant: Node | null = x === dernier ? null : x.nextSibling;
      span.appendChild(x);
      x = suivant;
    }
    pile.push(() => {
      span.replaceWith(...span.childNodes);
      if (resteB) {
        b.noeud.data += resteB.data;
        resteB.remove();
      }
      if (coupeA) {
        a.noeud.data += coupeA.data;
        coupeA.remove();
      }
    });
    sansCoupureInterne(span);
    return true;
  };
  /** Le mot k d'un seul tenant (sans césure), sans le souder au suivant. */
  const entier = (k: number) => {
    const m = mots[k]!;
    if (dansUnNowrap(m.noeud)) return false;
    return envelopper(m.noeud, m.debut, m.fin);
  };

  /** Une façon de régler un défaut : des soudures, faites dans l'ordre. */
  type Candidat = (() => boolean)[];
  /** Les candidats pour un défaut de la ligne A, du plus petit déplacement au plus grand. */
  const candidats = (defaut: Defaut, A: Ligne, B: Ligne | undefined): Candidat[] => {
    const sortie: Candidat[] = [];
    /** Les mots de A, du rang `de` au rang `a`, soudés chacun au suivant : ils descendent ensemble. */
    const souder = (de: number, a = A.mots.length - 1): Candidat => A.mots.slice(de, a + 1).map((k) => () => lier(k));
    if (defaut.type === 'outil') {
      const p = defaut.position;
      // Le mot-outil descend, seul ou avec un à trois mots qui le précèdent…
      for (let n = 0; n <= 3 && p - n >= 1; n += 1) sortie.push(souder(p - n, p));
      // … ou avec toute sa phrase, si elle commence dans les derniers mots de la ligne.
      for (let x = Math.max(1, p - 5); x <= p - 4; x += 1) {
        if (finitUnePhrase(mots[A.mots[x - 1]!]!.texte) && ouvreUnePhrase(mots[A.mots[x]!]!.texte)) sortie.push(souder(x, p));
      }
    }
    if (defaut.type === 'ponct') sortie.push(souder(A.mots.length - 1));
    if (defaut.type === 'debut' && B) {
      const groupe = souder(defaut.position);
      const premierDeB = B.mots[0]!;
      sortie.push(groupe, [...groupe, () => entier(premierDeB)]);
      if (defaut.position > 0) sortie.push([() => lier(A.mots[defaut.position - 1]!), ...groupe, () => entier(premierDeB)]);
    }
    if (defaut.type === 'fin') {
      for (let n = 1; n <= 4 && A.mots.length - n >= 1; n += 1) sortie.push(souder(A.mots.length - n));
    }
    if (defaut.type === 'coupe') {
      // Le mot coupé descend entier, avec jusqu'à trois mots qui le précèdent : quatre mots sur la dernière ligne d'abord.
      const k = A.mots[A.mots.length - 1]!;
      for (let n = 3; n >= 0; n -= 1) {
        const de = A.mots.length - 1 - n;
        if (de >= 1) sortie.push([() => bloquer(A.mots[de]!, k)]);
      }
    }
    return sortie;
  };

  const essayer = (operations: Candidat, depuis: number, juger: (l: ReturnType<typeof lignes>) => boolean) => {
    bilan.essais += 1;
    const hauteur = pile.length;
    let faites = 0;
    for (const operation of operations) {
      collecter();
      try {
        if (operation()) faites += 1;
      } catch {
        // Nœud inattendu : cette soudure est abandonnée, les autres comptent.
      }
    }
    collecter();
    if (faites > 0 && juger(lignes(depuis, 3))) {
      bilan.soudures += faites;
      return true;
    }
    while (pile.length > hauteur) pile.pop()!();
    collecter();
    return false;
  };

  /** Le nœud est dans un élément en bloc dans la ligne (une ligne « Libellé : valeur » de liste). */
  const dansUnBlocEnLigne = (n: Node) => {
    for (let e = n.parentElement; e && e !== bloc; e = e.parentElement) if (getComputedStyle(e).display === 'inline-block') return true;
    return false;
  };
  /** Une espace sécable (et pas une insécable, ni rien du tout) sépare les mots j et k. */
  const secable = (j: number, k: number) => {
    plage.setStart(mots[j]!.noeud, mots[j]!.fin);
    plage.setEnd(mots[k]!.noeud, mots[k]!.debut);
    return /[ \t\n]/.test(plage.toString());
  };
  /** Rien entre les mots j et k, pas même une espace insécable : deux morceaux d'un même mot. */
  const colles = (j: number, k: number) => {
    plage.setStart(mots[j]!.noeud, mots[j]!.fin);
    plage.setEnd(mots[k]!.noeud, mots[k]!.debut);
    return plage.toString() === '';
  };
  /**
   * Les mots d'une unité, tels que le lecteur les compte : les morceaux collés
   * n'en font qu'un. Un courriel est fait de deux nœuds de texte (« contact@ »,
   * <wbr>, « nfireport.com ») suivis du point : il comptait pour deux mots, et
   * « écrire à contact@nfireport.com. » passait pour une dernière ligne de
   * quatre mots (Mentions légales à 1 280 px, 23/12/2026).
   */
  const motsDe = (g: number[]) => {
    const sortie: string[] = [];
    g.forEach((k, i) => {
      if (i > 0 && colles(g[i - 1]!, k)) sortie[sortie.length - 1] += mots[k]!.texte;
      else sortie.push(mots[k]!.texte);
    });
    return sortie;
  };
  /** Un retour à la ligne imposé devant le mot k, défait au prochain réglage. */
  const couperAvant = (k: number) => {
    const m = mots[k]!;
    const suite = m.debut > 0 ? m.noeud.splitText(m.debut) : m.noeud;
    const retour = document.createElement('br');
    retour.setAttribute('data-soudure', '');
    suite.parentNode!.insertBefore(retour, suite);
    pile.push(() => {
      retour.remove();
      if (suite !== m.noeud) {
        m.noeud.data += suite.data;
        suite.remove();
      }
    });
  };

  /**
   * Texte courant (téléphone et justifié) : chaque paragraphe qui a une fin de
   * ligne fautive est recoupé d'un coup (coupure.ts), à partir des largeurs
   * naturelles de ses mots. Sans césure, la largeur d'une ligne est la somme
   * exacte de ses mots et de ses espaces : le calcul prévoit le rendu, que
   * l'on vérifie quand même. Sur téléphone, les coupures sont imposées par
   * des retours à la ligne ; en justifié, un retour à la ligne laisserait la
   * ligne d'avant au fer à gauche : le début de chaque ligne est soudé
   * jusqu'à ne plus tenir au bout de la précédente. Tout se défait au
   * prochain réglage.
   */
  const couperLesParagraphes = () => {
    collecter();
    for (const m of mots) mesurer(m);
    const paragraphes: number[][] = [[]];
    mots.forEach((m, k) => {
      paragraphes[paragraphes.length - 1]!.push(k);
      if (m.finDeParagraphe) paragraphes.push([]);
    });
    const pleins = paragraphes.filter((p) => p.length > 0);
    // Du dernier paragraphe au premier : une coupure ne déplace jamais les nœuds des mots d'avant.
    for (let ip = pleins.length - 1; ip >= 0; ip -= 1) {
      const p = pleins[ip]!;
      // Mesures fraîches : une coupure posée plus bas a relu les mots du bloc (celles d'au-dessus n'ont pas bougé).
      for (const k of p) mesurer(mots[k]!);
      if (p.some((k) => mots[k]!.rects.length === 0 || dansUnBlocEnLigne(mots[k]!.noeud))) continue;
      const groupes: number[][] = [];
      p.forEach((k, i) => {
        if (i > 0 && !secable(p[i - 1]!, k)) groupes[groupes.length - 1]!.push(k);
        else groupes.push([k]);
      });
      // Un mot que le navigateur coupe à son trait d'union (« NE-NIM- ⏎ 01‑2026 ») a un morceau par ligne.
      const tete = (k: number) => mots[k]!.rects[0]!;
      const queue = (k: number) => mots[k]!.rects[mots[k]!.rects.length - 1]!;
      const memeHaut = (a: DOMRect, b: DOMRect) => Math.abs(a.top - b.top) <= 4;
      /** Une unité tient sur une seule ligne. */
      const entiere = (g: number[]) => g.every((k) => mots[k]!.rects.length === 1) && memeHaut(tete(g[0]!), queue(g[g.length - 1]!));
      /** Largeur d'une unité : la somme de ses morceaux, ligne par ligne. */
      const largeurDe = (g: number[]) => {
        const morceaux = g.flatMap((k) => mots[k]!.rects);
        let x = 0;
        let debut = morceaux[0]!;
        morceaux.forEach((r, i) => {
          const suivant = morceaux[i + 1];
          if (suivant && memeHaut(r, suivant)) return;
          x += r.right - debut.left;
          if (suivant) debut = suivant;
        });
        return x;
      };
      /** Rangs des unités qui commencent une ligne. */
      const debutsDeLigne = () =>
        groupes.map((g, i) => i).filter((i) => i === 0 || !memeHaut(tete(groupes[i]![0]!), queue(groupes[i - 1]![groupes[i - 1]!.length - 1]!)));
      const coupees = groupes.filter((g) => !entiere(g)).length;
      const unites: Unite[] = groupes.map((g) => ({ largeur: largeurDe(g), mots: motsDe(g) }));
      const blancs = groupes.slice(0, -1).map((g, i) => {
        const a = queue(g[g.length - 1]!);
        const b = tete(groupes[i + 1]![0]!);
        return memeHaut(a, b) ? b.left - a.right : Number.NaN;
      });
      const mesures = blancs.filter((x) => !Number.isNaN(x)).sort((x, y) => x - y);
      const type = mesures.length ? mesures[Math.floor(mesures.length / 2)]! : corps * 0.26;
      const espaces = blancs.map((x) => (Number.isNaN(x) ? type : x));
      const naturels = debutsDeLigne();
      const suite = ip < pleins.length - 1;
      // Un mot coupé par le navigateur compte comme deux défauts graves : un numéro ou une adresse ne se
      // coupent pas, et le morceau renvoyé fait une ligne de plus que le calcul ne voit pas. Un seul ne
      // suffisait plus depuis que le courriel compte pour un mot : sur iPhone SE, « contact@ ⏎
      // nfireport.com. » pesait autant que « écrire à contact@nfireport.com. » en dernière ligne, et
      // restait coupé (23/12/2026).
      const avant = defautsDe(unites, espaces, justifie ? { colonne, suite, blancMax, blancSouple } : { colonne, suite }, naturels);
      avant.defauts += coupees;
      avant.poids += 2 * 3 * coupees;
      // Rien à régler : aucune fin de ligne fautive, aucune ligne visiblement étirée.
      if (avant.poids === 0 && avant.souple === 0) continue;
      const texte = () => p.map((k) => mots[k]!.texte).join(' ');
      const nom = justifie ? 'justifié' : 'drapeau';
      const largeurDepuis = (a: number, b: number) => {
        let x = 0;
        for (let i = a; i <= b; i += 1) x += unites[i]!.largeur + (i < b ? espaces[i]! : 0);
        return x;
      };
      /**
       * Pose la découpe : retours à la ligne en drapeau ; en justifié, assez
       * d'unités soudées en tête de chaque ligne pour ne plus tenir au bout de
       * la précédente. Vérifiée sur le rendu, défaite si elle ne tient pas.
       */
      const poser = (coupe: Coupe, debord: number) => {
        let commun = 0;
        while (commun < coupe.debuts.length && commun < naturels.length && coupe.debuts[commun] === naturels[commun]) commun += 1;
        const hauteur = pile.length;
        let pose = true;
        // Les premières lignes identiques à celles du navigateur se passent de coupure imposée.
        for (let l = coupe.debuts.length - 1; l >= Math.max(1, commun) && pose; l -= 1) {
          const debut = coupe.debuts[l]!;
          if (!justifie) {
            couperAvant(groupes[debut]![0]!);
            continue;
          }
          const avantLigne = coupe.debuts[l - 1]!;
          const finLigne = (coupe.debuts[l + 1] ?? unites.length) - 1;
          let dernierSoude = debut;
          while (dernierSoude < finLigne && largeurDepuis(avantLigne, dernierSoude) <= colonne + debord) dernierSoude += 1;
          collecter();
          pose = bloquer(groupes[debut]![0]!, groupes[dernierSoude]![groupes[dernierSoude]!.length - 1]!);
        }
        collecter();
        for (const k of p) mesurer(mots[k]!);
        if (pose && groupes.every(entiere) && debutsDeLigne().join() === coupe.debuts.join()) return pile.length - hauteur;
        while (pile.length > hauteur) pile.pop()!();
        collecter();
        for (const m of mots) mesurer(m);
        return -1;
      };
      // En justifié, une seconde chance avec une marge double si Safari a gardé un groupe soudé au bout de la ligne.
      const marges = justifie ? [0.3 * corps + 1.5, 0.6 * corps + 1.5] : [0];
      let coupe: Coupe | null = null;
      let posees = -1;
      for (const debord of marges) {
        coupe = couper(unites, espaces, justifie ? { colonne, suite, blancMax, blancSouple, debord } : { colonne, suite });
        if (!coupe || !plusLegere(coupe, avant)) break;
        posees = poser(coupe, debord);
        if (posees >= 0) break;
      }
      if (!coupe || !plusLegere(coupe, avant)) {
        bilan.restants.push(`${nom} ${avant.defauts} | ${texte()}`);
        continue;
      }
      if (posees < 0) {
        bilan.restants.push(`${nom} non tenu | ${texte()}`);
        continue;
      }
      bilan.soudures += posees;
      if (coupe.defauts > 0) bilan.restants.push(`${nom} ${coupe.defauts} | ${texte()}`);
    }
  };
  if (drapeau || justifie) {
    // Les coupures ne dépendent pas de l'alignement, les blancs si : on mesure au fer à gauche.
    const alignement = bloc.style.textAlign;
    if (justifie) bloc.style.textAlign = 'left';
    try {
      couperLesParagraphes();
    } finally {
      if (justifie) bloc.style.textAlign = alignement;
    }
    return bilan;
  }

  // Intertitres : soudures ligne par ligne, de haut en bas.
  collecter();
  let depuis = 0;

  /** Règle les défauts de la fin de la ligne A par des soudures de A, le plus petit déplacement d'abord. */
  const regler = (trouves: Defaut[], A: Ligne, B: Ligne | undefined) => {
    for (const defaut of trouves) {
      for (const candidat of candidats(defaut, A, B)) {
        const garde = essayer(candidat, depuis, ({ lignes: apres, suite }) => {
          if (bloc.scrollWidth > bloc.clientWidth + 1) return false;
          // Le titre a perdu une ligne : plus de fin de ligne à juger ici.
          if (apres.length < 2) return true;
          const [A2, B2] = apres as [Ligne, Ligne];
          const encore = defauts(A2, B2, apres.length > 2 || suite);
          // Le défaut traité a disparu (un autre mot-outil en bout de ligne compte comme le même défaut)…
          if (encore.some((d) => d.type === defaut.type)) return false;
          // … sans nouveau défaut en bout de ligne ; une dernière ligne trop courte se règle au tour suivant.
          return !encore.some((d) => d.type !== 'fin' && !trouves.some((t) => t.type === d.type));
        });
        if (garde) return true;
      }
    }
    return false;
  };

  for (let tour = 0; depuis < mots.length && tour < 600; tour += 1) {
    let lu = lignes(depuis, 3);
    for (let tentative = 0; tentative < 6 && lu.lignes.length >= 1; tentative += 1) {
      const A = lu.lignes[0]!;
      const B = lu.lignes[1];
      const trouves = defauts(A, B, lu.lignes.length > 2 || lu.suite);
      if (trouves.length === 0) break;
      if (!regler(trouves, A, B)) {
        bilan.restants.push(`${trouves.map((d) => d.type).join(', ')} | ${A.mots.map((k) => mots[k]!.texte).join(' ')}`);
        break;
      }
      lu = lignes(depuis, 3);
    }
    if (lu.lignes.length < 2) break;
    depuis = lu.lignes[1]!.mots[0]!;
  }
  return bilan;
}
