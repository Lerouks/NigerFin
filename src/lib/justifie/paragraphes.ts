/**
 * Texte justifié, réglé sur le rendu réel : pages légales sur téléphone,
 * texte des articles et des fiches d'entreprise sur tous les écrans.
 *
 * Chaque paragraphe (le texte entre deux retours à la ligne) est mesuré mot à
 * mot, coupé d'un coup par choisirCoupures (justification.ts), césure
 * comprise sur téléphone, puis imposé sans rien changer d'autre que le texte :
 * l'espace qui finit une ligne reste, les autres deviennent insécables (le
 * navigateur les étire comme les autres en justifiant), un trait d'union
 * conditionnel marque chaque césure retenue, un retour à la ligne ferme la ligne
 * qu'on n'étire pas (téléphone), et le trait d'union d'un mot
 * composé devient insécable (un mot composé ne se coupe jamais, comme le veut
 * typographieFr). Un courriel peut passer à la ligne après « @ » (le <wbr>
 * posé par TexteJustifie), si le calcul le choisit ; sinon ce <wbr> est
 * retiré. Liens, gras, adresses et lettrine restent tels quels. Le résultat est vérifié sur le rendu (autant de lignes que prévu,
 * rien qui déborde) ; sinon le bloc reprend son texte et le navigateur
 * justifie seul. Tout se défait au réglage suivant (largeur changée, polices
 * chargées), chaque nœud de texte reprenant son contenu d'origine.
 */
import { pointsDeCesure } from './cesure';
import { choisirCoupures, type Morceau } from './justification';
import { FIN_INTERDITE } from './regles';

export interface BilanJustification {
  lignes: number;
  cesures: number;
  /** Le plus grand blanc prévu entre deux mots, en pixels. */
  blancMax: number;
  /** Pourquoi le bloc a gardé son texte d'origine ; null s'il est réglé. */
  repli: string | null;
}

export interface OptionsJustification {
  /** Césure permise (téléphone). */
  cesure: boolean;
  /** Mot-outil permis en bout de ligne (téléphone). */
  outilPermis: boolean;
  /** Une ligne trop étirée peut garder ses espaces normales (téléphone). */
  laisser?: boolean;
}

interface Position {
  noeud: Text;
  i: number;
}

interface Tiret extends Position {
  /** Rang du trait d'union dans le mot. */
  rang: number;
}

/** Un morceau de mot : du texte d'un nœud, ou une boîte en ligne d'un seul tenant ; rang : où il commence dans le mot. */
type Partie = { noeud: Text; debut: number; fin: number; rang: number } | { boite: Element; rang: number; longueur: number };

/** Où un mot peut passer à la ligne : césure (trait d'union ajouté) ou <wbr> d'un courriel. */
interface Coupure {
  rang: number;
  genre: 'cesure' | 'wbr';
  wbr?: Element;
}

interface MotLu {
  texte: string;
  parties: Partie[];
  /** Mot d'un seul nœud de texte, sans rien d'insécable ni d'interdit de césure autour. */
  coupable: boolean;
  /** Traits d'union d'un mot composé, à rendre insécables. */
  tirets: Tiret[];
  /** <wbr> d'un courriel, après « @ ». */
  wbr: { element: Element; rang: number }[];
}

interface Glu {
  cars: Position[];
  secable: boolean;
}

interface Segment {
  mots: MotLu[];
  glues: Glu[];
}

interface Contexte {
  insecable: boolean;
  sansCesure: boolean;
  /** Les retours à la ligne du texte comptent (white-space: pre-line). */
  retours: boolean;
}

/** Ce qu'il faut défaire pour rendre au bloc son texte d'origine. */
const annulations = new WeakMap<Element, (() => void)[]>();

/** Rend au bloc son texte d'origine. */
export function rendre(bloc: Element) {
  const pile = annulations.get(bloc);
  while (pile && pile.length) pile.pop()!();
  annulations.delete(bloc);
}

/** Lu pour la césure : un mot en minuscules, apostrophe permise, ponctuation finale à part. */
const MOT_COUPABLE = /^([a-zà-öø-ÿœæ’']+)([,.;:!?…»)]*)$/;
/** Plus court, un mot ne se coupe pas (« ser- ⏎ vir »). */
const LETTRES_MIN = 6;
/** Mots que la césure coupe mal : « coo- ⏎ kies » vu sur iPhone (décembre 2026). */
const JAMAIS_COUPES = new Set(['cookie', 'cookies']);
/** Marge gardée à droite de chaque ligne : Safari arrondit les largeurs au demi-pixel près. */
const MARGE = 3;
const BLANCS_COLLES = ' \t\n\r';

/**
 * Le séparateur des milliers devient une espace fine insécable (« 650 000 »),
 * comme le veut typographieFr : une espace ordinaire ou insécable s'étirerait
 * au milieu du nombre dans un texte justifié (vu le 27/12/2026 dans un
 * article), ou le couperait en bout de ligne. Une année n'est jamais prise
 * pour un groupe (« en 2025 300 entreprises » reste tel quel).
 */
const MILLIERS = /(^|[^\p{L}\p{N}])(\d{1,3})[ \u00a0](?=\d{3}(?!\d))/gu;

export function fineMilliers(texte: string): string {
  let avant: string;
  let apres = texte;
  // Un groupe peut en suivre un autre (« 1 000 000 ») : on recommence jusqu'au dernier.
  do {
    avant = apres;
    apres = avant.replace(MILLIERS, '$1$2\u202f');
  } while (apres !== avant);
  return apres;
}

/** Pose les espaces fines des milliers dans le bloc, avant toute mesure ; annulable comme le reste. */
function souderMilliers(bloc: HTMLElement, pile: (() => void)[]) {
  const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    const t = n as Text;
    const avant = t.data;
    const apres = fineMilliers(avant);
    if (apres === avant) continue;
    t.data = apres;
    pile.push(() => {
      if (t.data === apres) t.data = avant;
    });
  }
}

function contexteDe(noeud: Text, bloc: Element, cache: Map<Element, Contexte>): Contexte {
  const parent = noeud.parentElement ?? bloc;
  const connu = cache.get(parent);
  if (connu) return connu;
  const style = getComputedStyle(parent);
  const coupure = style.hyphens || style.getPropertyValue('-webkit-hyphens');
  const contexte: Contexte = {
    insecable: /^(nowrap|pre)$/.test(style.whiteSpace) || parent.closest('a[href^="tel:"]') !== null,
    sansCesure: coupure === 'none',
    retours: /^(pre|pre-line|pre-wrap|break-spaces)$/.test(style.whiteSpace),
  };
  cache.set(parent, contexte);
  return contexte;
}

/** Les paragraphes du bloc : mots et blancs, coupés aux <br> et, en pre-line, aux retours à la ligne. */
function lireSegments(bloc: HTMLElement): Segment[] {
  const segments: Segment[] = [];
  let segment: Segment = { mots: [], glues: [] };
  let mot: MotLu | null = null;
  let glu: Glu | null = null;
  const contextes = new Map<Element, Contexte>();
  const finirMot = () => {
    if (mot) segment.mots.push(mot);
    mot = null;
  };
  const finirSegment = () => {
    finirMot();
    glu = null;
    if (segment.mots.length) segments.push(segment);
    segment = { mots: [], glues: [] };
  };
  const ouvrirMot = (): MotLu => {
    if (glu && segment.mots.length) segment.glues.push(glu);
    glu = null;
    mot ??= { texte: '', parties: [], coupable: true, tirets: [], wbr: [] };
    return mot;
  };
  const motOuvert = (): MotLu | null => mot;
  const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (n instanceof Element && n !== bloc && /^inline-(block|flex|grid)$/.test(getComputedStyle(n).display)) {
        // Une boîte en ligne (« Libellé : valeur ») compte pour un mot entier : son contenu n'est pas parcouru.
        const m = ouvrirMot();
        m.parties.push({ boite: n, rang: m.texte.length, longueur: (n.textContent ?? '').length });
        m.texte += n.textContent ?? '';
        m.coupable = false;
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    if (n instanceof Element) {
      if (n.tagName === 'BR') finirSegment();
      else if (n.tagName === 'WBR') motOuvert()?.wbr.push({ element: n, rang: motOuvert()!.texte.length });
      continue;
    }
    const texte = n as Text;
    const contexte = contexteDe(texte, bloc, contextes);
    for (let i = 0; i < texte.data.length; i += 1) {
      const c = texte.data[i]!;
      if (c === '\n' && contexte.retours) {
        finirSegment();
        continue;
      }
      if (BLANCS_COLLES.includes(c) || c === '\u00a0') {
        finirMot();
        if (!segment.mots.length) continue;
        glu ??= { cars: [], secable: true };
        glu.cars.push({ noeud: texte, i });
        if (c === '\u00a0' || contexte.insecable) glu.secable = false;
        continue;
      }
      const m = ouvrirMot();
      const derniere = m.parties[m.parties.length - 1];
      if (derniere && 'noeud' in derniere && derniere.noeud === texte && derniere.fin === i) derniere.fin = i + 1;
      else m.parties.push({ noeud: texte, debut: i, fin: i + 1, rang: m.texte.length });
      if (c === '-' && !contexte.insecable) m.tirets.push({ noeud: texte, i, rang: m.texte.length });
      m.texte += c;
      if (contexte.insecable || contexte.sansCesure) m.coupable = false;
    }
  }
  finirSegment();
  for (const s of segments) {
    for (const m of s.mots) {
      // Le trait d'union d'une adresse reste tel quel : elle doit se copier telle qu'elle s'écrit.
      // Seul celui qui lie deux mots (« ouest-africain ») devient insécable, jamais un tiret seul.
      const lie = (t: Tiret) => /[\p{L}\p{N}]/u.test(m.texte[t.rang - 1] ?? '') && /[\p{L}\p{N}]/u.test(m.texte[t.rang + 1] ?? '');
      m.tirets = /[/@]|\.(com|ne|org|net|fr)\b/.test(m.texte) ? [] : m.tirets.filter(lie);
      m.wbr = m.wbr.filter((w) => w.rang > 0 && w.rang < m.texte.length);
      if (m.parties.length !== 1) m.coupable = false;
    }
  }
  return segments;
}

/** Marque, dans le texte en préparation, le retour à la ligne à poser : ce signe n'existe dans aucun texte du site. */
const RETOUR = '\u2028';

/** Les modifications d'un nœud de texte, appliquées de la fin vers le début. */
type Operation = { i: number; genre: 'remplacer'; par: string } | { i: number; genre: 'supprimer' } | { i: number; genre: 'inserer'; par: string };

function appliquer(operations: Map<Text, Operation[]>, pile: (() => void)[]) {
  for (const [noeud, liste] of operations) {
    const avant = noeud.data;
    let data = avant;
    // De la fin vers le début ; à rang égal, l'insertion (devant le caractère) passe après le reste.
    liste.sort((a, b) => b.i - a.i || (a.genre === 'inserer' ? 1 : 0) - (b.genre === 'inserer' ? 1 : 0));
    for (const op of liste) {
      if (op.genre === 'inserer') data = data.slice(0, op.i) + op.par + data.slice(op.i);
      else if (op.genre === 'supprimer') data = data.slice(0, op.i) + data.slice(op.i + 1);
      else data = data.slice(0, op.i) + op.par + data.slice(op.i + 1);
    }
    if (data === avant) continue;
    // Chaque retour coupe le nœud : le premier bout reste en place, un <br> et un nœud neuf suivent.
    const [premier, ...suite] = data.split(RETOUR) as [string, ...string[]];
    noeud.data = premier;
    const ajouts: ChildNode[] = [];
    for (const bout of suite) {
      const br = document.createElement('br');
      br.setAttribute('data-ligne', '');
      ajouts.push(br, document.createTextNode(bout));
    }
    if (ajouts.length) noeud.after(...ajouts);
    pile.push(() => {
      if (noeud.data !== premier) return;
      for (const n of ajouts) n.remove();
      noeud.data = avant;
    });
  }
}

/**
 * Justifie le bloc sur le rendu réel. Le bloc doit être justifié par sa
 * feuille de style (text-align: justify) ; il est mesuré aligné à gauche,
 * le temps de lire la largeur naturelle des mots.
 */
export function justifier(bloc: HTMLElement, options: OptionsJustification): BilanJustification {
  rendre(bloc);
  const bilan: BilanJustification = { lignes: 0, cesures: 0, blancMax: 0, repli: null };
  const style = getComputedStyle(bloc);
  if (style.display === 'none' || bloc.clientWidth === 0) return { ...bilan, repli: 'invisible' };
  const pile: (() => void)[] = [];
  annulations.set(bloc, pile);

  const alignement = bloc.style.getPropertyValue('text-align');
  const priorite = bloc.style.getPropertyPriority('text-align');
  bloc.style.setProperty('text-align', 'left', 'important');
  let attendues = 0;
  /** Les <wbr> où le calcul fait passer un courriel à la ligne ; les autres sont retirés. */
  const wbrGardes = new Set<Element>();
  const operations = new Map<Text, Operation[]>();
  const operer = (noeud: Text, op: Operation) => {
    const liste = operations.get(noeud);
    if (liste) liste.push(op);
    else operations.set(noeud, [op]);
  };
  try {
    const corps = parseFloat(style.fontSize) || 16;
    const colonne = bloc.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - MARGE;
    const interligne = parseFloat(style.lineHeight) || corps * 1.5;
    souderMilliers(bloc, pile);
    const segments = lireSegments(bloc);
    if (!segments.length) return { ...bilan, repli: 'vide' };
    const plage = document.createRange();
    const largeurEntre = (noeud: Text, a: number, b: number) => {
      plage.setStart(noeud, a);
      plage.setEnd(noeud, b);
      let x = 0;
      for (const r of plage.getClientRects()) x += r.width;
      return x;
    };
    /** Largeur des lettres a à b (exclu) d'un mot, d'un nœud de texte à l'autre ; une boîte compte entière là où elle commence. */
    const largeurSous = (m: MotLu, a: number, b: number) => {
      let x = 0;
      for (const p of m.parties) {
        if ('boite' in p) {
          if (p.rang >= a && (p.rang < b || p.rang === m.texte.length)) {
            const s = getComputedStyle(p.boite);
            x += p.boite.getBoundingClientRect().width + (parseFloat(s.marginLeft) || 0) + (parseFloat(s.marginRight) || 0);
          }
          continue;
        }
        const x0 = Math.max(a, p.rang);
        const x1 = Math.min(b, p.rang + p.fin - p.debut);
        if (x1 > x0) x += largeurEntre(p.noeud, p.debut + x0 - p.rang, p.debut + x1 - p.rang);
      }
      return x;
    };

    // Lettrine : la grande lettre flotte à gauche des premières lignes, plus courtes d'autant.
    let premieres: number[] | undefined;
    let sauter = 0;
    const lettre = getComputedStyle(bloc, '::first-letter');
    const premierMot = segments[0]!.mots[0]!;
    const premierePartie = premierMot.parties[0]!;
    if (lettre.float === 'left' && 'noeud' in premierePartie) {
      sauter = 1;
      plage.setStart(premierePartie.noeud, premierePartie.debut);
      plage.setEnd(premierePartie.noeud, premierePartie.debut + 1);
      const r = plage.getBoundingClientRect();
      const haut = bloc.getBoundingClientRect().top + bloc.clientTop + parseFloat(style.paddingTop);
      const largeur = r.width + (parseFloat(lettre.marginRight) || 0) + (parseFloat(lettre.paddingRight) || 0);
      const nombre = Math.max(1, Math.ceil((r.bottom + (parseFloat(lettre.marginBottom) || 0) - haut) / interligne - 0.05));
      premieres = Array.from({ length: nombre }, () => colonne - largeur);
      premierMot.coupable = false;
    }

    // L'espace naturelle : la médiane des blancs entre deux mots d'une même ligne.
    const blancs: number[] = [];
    for (const s of segments) {
      s.glues.forEach((g, k) => {
        if (blancs.length > 60) return;
        const a = s.mots[k]!.parties[s.mots[k]!.parties.length - 1]!;
        const b = s.mots[k + 1]!.parties[0]!;
        if (!('noeud' in a) || !('noeud' in b)) return;
        plage.setStart(a.noeud, a.fin - 1);
        plage.setEnd(a.noeud, a.fin);
        const ra = plage.getBoundingClientRect();
        plage.setStart(b.noeud, b.debut);
        plage.setEnd(b.noeud, b.debut + 1);
        const rb = plage.getBoundingClientRect();
        if (Math.abs(ra.top - rb.top) < 2 && rb.left > ra.right) blancs.push(rb.left - ra.right);
      });
    }
    blancs.sort((x, y) => x - y);
    const espace = blancs.length ? blancs[Math.floor(blancs.length / 2)]! : corps * 0.27;

    // Le trait d'union de la césure, mesuré dans la police du bloc.
    let tiret = corps * 0.33;
    if (options.cesure) {
      const essai = document.createElement('span');
      essai.textContent = '-';
      bloc.appendChild(essai);
      tiret = Math.max(tiret * 0.5, essai.getBoundingClientRect().width);
      essai.remove();
    }

    // Les points de césure des mots qui peuvent se couper, demandés au navigateur en une fois.
    const coupables = new Map<MotLu, { nu: string }>();
    if (options.cesure) {
      for (const s of segments) {
        for (const m of s.mots) {
          if (!m.coupable) continue;
          const lu = MOT_COUPABLE.exec(m.texte);
          if (!lu) continue;
          const nu = lu[1]!;
          const lettres = nu.replace(/[’']/g, '').length;
          if (lettres < LETTRES_MIN || FIN_INTERDITE.has(nu.toLowerCase()) || JAMAIS_COUPES.has(nu.replace(/^[a-z]’/, ''))) continue;
          coupables.set(m, { nu });
        }
      }
    }
    const points = pointsDeCesure([...coupables.values()].map((c) => c.nu), style.font || `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`);

    segments.forEach((s, rangSegment) => {
      const morceaux: (Morceau & { point?: Coupure })[] = [];
      /** Rang du dernier morceau de chaque mot. */
      const finDeMot: number[] = [];
      s.mots.forEach((m, k) => {
        const lettrine = rangSegment === 0 && k === 0 && sauter > 0;
        const coupures = new Map<number, Coupure>();
        if (!lettrine) {
          const coupable = coupables.get(m);
          for (const r of coupable ? (points.get(coupable.nu) ?? []) : []) coupures.set(r, { rang: r, genre: 'cesure' });
          for (const w of m.wbr) coupures.set(w.rang, { rang: w.rang, genre: 'wbr', wbr: w.element });
        }
        const bornes = [lettrine ? sauter : 0, ...[...coupures.keys()].sort((x, y) => x - y), m.texte.length];
        for (let x = 0; x < bornes.length - 1; x += 1) {
          const point = x < bornes.length - 2 ? coupures.get(bornes[x + 1]!) : undefined;
          morceaux.push({
            largeur: largeurSous(m, bornes[x]!, bornes[x + 1]!),
            mot: k,
            finMot: x === bornes.length - 2,
            ...(point ? { point, ...(point.genre === 'wbr' ? { coupure: 'wbr' as const } : {}) } : {}),
          });
        }
        finDeMot[k] = morceaux.length - 1;
      });
      const choix = choisirCoupures(
        { morceaux, mots: s.mots.map((m) => m.texte), secable: s.glues.map((g) => g.secable) },
        { colonne, premieres: rangSegment === 0 ? premieres : undefined, espace, tiret, corps, outilPermis: options.outilPermis, laisser: options.laisser },
      );
      attendues += choix.fins.length + 1;
      bilan.cesures += choix.cesures;
      bilan.blancMax = Math.max(bilan.blancMax, choix.blancMax);
      const fins = new Set(choix.fins);
      const laissees = new Set(choix.laissees);
      s.glues.forEach((g, k) => {
        if (!g.secable) return;
        const garde = fins.has(finDeMot[k]!);
        operer(g.cars[0]!.noeud, { i: g.cars[0]!.i, genre: 'remplacer', par: laissees.has(finDeMot[k]!) ? RETOUR : garde ? ' ' : '\u00a0' });
        for (const c of g.cars.slice(1)) operer(c.noeud, { i: c.i, genre: 'supprimer' });
      });
      for (const f of fins) {
        const coupure = morceaux[f]!.point;
        if (!coupure) continue;
        if (coupure.genre === 'wbr') wbrGardes.add(coupure.wbr!);
        else {
          const partie = s.mots[morceaux[f]!.mot]!.parties.find((p) => 'noeud' in p && coupure.rang > p.rang && coupure.rang <= p.rang + p.fin - p.debut);
          if (partie && 'noeud' in partie) operer(partie.noeud, { i: partie.debut + coupure.rang - partie.rang, genre: 'inserer', par: '\u00ad' });
        }
      }
      for (const m of s.mots) for (const t of m.tirets) operer(t.noeud, { i: t.i, genre: 'remplacer', par: '\u2011' });
    });
    // Un <wbr> que le calcul n'a pas retenu offrirait au navigateur une coupure imprévue : il est retiré le temps du réglage.
    for (const w of [...bloc.querySelectorAll('wbr')]) {
      if (wbrGardes.has(w)) continue;
      const parent = w.parentNode!;
      const suivant = w.nextSibling;
      w.remove();
      pile.push(() => {
        if (suivant && suivant.parentNode !== parent) parent.appendChild(w);
        else parent.insertBefore(w, suivant);
      });
    }
    appliquer(operations, pile);
  } finally {
    if (alignement) bloc.style.setProperty('text-align', alignement, priorite);
    else bloc.style.removeProperty('text-align');
  }

  // Contrôle sur le rendu justifié : autant de lignes que prévu, rien qui dépasse à droite.
  const plage = document.createRange();
  plage.selectNodeContents(bloc);
  if (getComputedStyle(bloc, '::first-letter').float === 'left') {
    const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      const t = n as Text;
      const k = t.data.search(/\S/);
      if (k >= 0) {
        plage.setStart(t, k + 1);
        break;
      }
    }
  }
  const boite = bloc.getBoundingClientRect();
  const droite = boite.left + bloc.clientLeft + bloc.clientWidth - parseFloat(style.paddingRight);
  const hauts: number[] = [];
  let deborde = false;
  const demi = (parseFloat(style.lineHeight) || 20) / 2;
  for (const r of plage.getClientRects()) {
    if (r.width <= 0) continue;
    if (r.right > droite + 1.5) deborde = true;
    if (!hauts.some((h) => Math.abs(h - r.top) < demi)) hauts.push(r.top);
  }
  if (deborde || hauts.length !== attendues || bloc.scrollWidth > bloc.clientWidth + 1) {
    rendre(bloc);
    return { ...bilan, repli: deborde ? 'débordement' : `${hauts.length} lignes au lieu de ${attendues}` };
  }
  bilan.lignes = attendues;
  return bilan;
}
