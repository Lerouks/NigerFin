/**
 * Les fins de ligne d'un texte justifié, réglées sur le rendu réel (pages
 * légales), et celles des intertitres, qui ne sont pas justifiés.
 *
 * Le navigateur justifie et coupe les mots (césure) ; on ne fait que souder,
 * ligne par ligne et de haut en bas, les mots qu'une fin de ligne fautive
 * sépare :
 * - jamais un mot-outil en bout de ligne (« de », « les », « pour »…) ;
 * - jamais un début de phrase de un à trois mots en bout de ligne ;
 * - jamais une ponctuation en tête de ligne ;
 * - jamais une dernière ligne de paragraphe de un à trois mots, ni à moitié
 *   vide quand un autre paragraphe suit, ni réduite à la fin d'un mot coupé
 *   par la césure (« ser- ⏎ vice. »).
 * Chaque soudure se mesure aussitôt : celle qui creuse la ligne au-delà du
 * seuil (des blancs entre les mots) est défaite et le défaut reste. Sur une
 * colonne de téléphone, certaines fins de ligne ne se règlent qu'au prix de
 * grands blancs : on garde alors la fin de ligne.
 *
 * Une soudure est un span nowrap qui contient le mot et l'espace qui le suit :
 * une espace seule soudée derrière un mot isolé dans son propre élément ne
 * tient pas dans Chrome, qui coupe à la frontière des deux éléments (vu le
 * 05/12/2026). Toutes les soudures se défont, dans l'ordre inverse, en
 * rendant à chaque nœud de texte son contenu d'origine.
 */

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
 * deux mots d'une ligne qu'on soude, en em (1,6 em, soit 24 px en corps 15).
 */
export function reglerBloc(bloc: HTMLElement, seuil = 1.6): Bilan {
  const bilan: Bilan = { soudures: 0, essais: 0, restants: [] };
  const pile = annulations.get(bloc) ?? [];
  annulations.set(bloc, pile);
  const style = getComputedStyle(bloc);
  if (style.display === 'none' || bloc.clientWidth === 0) return bilan;
  const corps = parseFloat(style.fontSize) || 15;
  // Un titre n'est pas justifié : un mot seul sur une ligne n'y fait pas de trou.
  const justifie = style.textAlign === 'justify';
  const blancMax = seuil * corps;
  const colonne = bloc.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const plage = document.createRange();
  let mots: Mot[] = [];

  const collecter = () => {
    mots = [];
    const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
    for (let n = marche.nextNode() as Text | null; n; n = marche.nextNode() as Text | null) {
      for (const m of n.data.matchAll(/\S+/g)) {
        const fin = m.index + m[0].length;
        mots.push({ texte: m[0], noeud: n, debut: m.index, fin, finDeParagraphe: /^[ \t]*\n/.test(n.data.slice(fin)), rects: [], haut: 0 });
      }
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
  /** Le plus grand blanc entre deux mots de la ligne, en pixels. */
  const blanc = (ligne: Ligne) => {
    const morceaux = ligne.mots.map((k) => mots[k]!.rects[0]!);
    const avant = mots[ligne.mots[0]! - 1];
    // Fin d'un mot coupé par la césure à la ligne d'avant.
    if (avant && mesurer(avant) && avant.rects.length > 1) morceaux.push(avant.rects[avant.rects.length - 1]!);
    morceaux.sort((a, b) => a.left - b.left);
    let plus = 0;
    for (let k = 1; k < morceaux.length; k += 1) plus = Math.max(plus, morceaux[k]!.left - morceaux[k - 1]!.right);
    return plus;
  };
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
    const part = (L: Ligne) => (Math.max(...L.mots.map((k) => mots[k]!.rects[0]!.right)) - Math.min(...L.mots.map((k) => mots[k]!.rects[0]!.left))) / colonne;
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
    if (a.noeud === b.noeud) return !dansUnNowrap(a.noeud) && envelopper(a.noeud, a.debut, b.fin);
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
    return true;
  };
  /** Le mot k d'un seul tenant (sans césure), sans le souder au suivant. */
  const entier = (k: number) => {
    const m = mots[k]!;
    if (dansUnNowrap(m.noeud)) return false;
    return envelopper(m.noeud, m.debut, m.fin);
  };

  const candidats = (defaut: Defaut, A: Ligne, B: Ligne | undefined): (() => boolean)[][] => {
    const sortie: (() => boolean)[][] = [];
    const souder = (indices: number[]) => indices.map((k) => () => lier(k));
    if (defaut.type === 'outil') {
      const p = defaut.position;
      // Le mot-outil descend, seul ou avec un à trois mots qui le précèdent…
      for (let n = 0; n <= 3 && p - n >= 1; n += 1) sortie.push(souder(A.mots.slice(p - n, p + 1)));
      // … ou avec toute sa phrase, si elle commence dans les derniers mots de la ligne.
      for (let s = Math.max(1, p - 5); s <= p - 4; s += 1) {
        if (finitUnePhrase(mots[A.mots[s - 1]!]!.texte) && ouvreUnePhrase(mots[A.mots[s]!]!.texte)) sortie.push(souder(A.mots.slice(s, p + 1)));
      }
    }
    if (defaut.type === 'ponct') sortie.push(souder([A.mots[A.mots.length - 1]!]));
    if (defaut.type === 'debut' && B) {
      const groupe = souder(A.mots.slice(defaut.position));
      const premierDeB = B.mots[0]!;
      sortie.push(groupe, [...groupe, () => entier(premierDeB)]);
      if (defaut.position > 0) sortie.push([...souder([A.mots[defaut.position - 1]!]), ...groupe, () => entier(premierDeB)]);
    }
    const garder = justifie ? 2 : 1;
    if (defaut.type === 'fin') {
      for (let n = 1; n <= 4 && A.mots.length - n >= garder; n += 1) sortie.push(souder(A.mots.slice(A.mots.length - n)));
    }
    if (defaut.type === 'coupe') {
      // Le mot coupé descend entier, avec jusqu'à trois mots qui le précèdent : quatre mots sur la dernière ligne d'abord.
      const k = A.mots[A.mots.length - 1]!;
      for (let n = 3; n >= 0; n -= 1) if (A.mots.length - 1 - n >= garder) sortie.push([() => bloquer(A.mots[A.mots.length - 1 - n]!, k)]);
    }
    return sortie;
  };

  const essayer = (operations: (() => boolean)[], depuis: number, juger: (l: ReturnType<typeof lignes>) => boolean) => {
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

  collecter();
  let depuis = 0;
  for (let garde = 0; depuis < mots.length && garde < 600; garde += 1) {
    let lu = lignes(depuis, 3);
    for (let tentative = 0; tentative < 6 && lu.lignes.length >= 1; tentative += 1) {
      const A = lu.lignes[0]!;
      const B = lu.lignes[1];
      const trouves = defauts(A, B, lu.lignes.length > 2 || lu.suite);
      if (trouves.length === 0) break;
      const blancAvant = blanc(A);
      let regle = false;
      for (const defaut of trouves) {
        for (const operations of candidats(defaut, A, B)) {
          regle = essayer(operations, depuis, ({ lignes: apres, suite }) => {
            if (bloc.scrollWidth > bloc.clientWidth + 1) return false;
            // Le paragraphe a perdu une ligne : plus de fin de ligne à juger ici.
            if (apres.length < 2) return true;
            const [A2, B2] = apres as [Ligne, Ligne];
            // Un seul mot sur une ligne justifiée (« nfireport.com. ») : un trou, jamais.
            if (justifie && A2.mots.filter((k) => estUnMot(mots[k]!.texte)).length < 2) return false;
            const encore = defauts(A2, B2, apres.length > 2 || suite);
            // Le défaut traité a disparu (un autre mot-outil en bout de ligne compte comme le même défaut)…
            if (encore.some((d) => d.type === defaut.type)) return false;
            // … sans nouveau défaut en bout de ligne ; une dernière ligne trop courte se règle au tour suivant.
            if (encore.some((d) => d.type !== 'fin' && !trouves.some((t) => t.type === d.type))) return false;
            // Même plafond pour un bout de mot seul (« vice. ») : vu le 05/12/2026, une ligne à 2 em de blanc
            // pour l'éviter est plus visible que le bout de mot lui-même.
            return blanc(A2) <= Math.max(blancMax, blancAvant + 0.5);
          });
          if (regle) break;
        }
        if (regle) break;
      }
      if (!regle) {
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
