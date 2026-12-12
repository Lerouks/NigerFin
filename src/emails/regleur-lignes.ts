import { NB, typo } from '@/lib/emails/edition';
import { fontSizes } from './components/tokens';

/**
 * Fins de ligne de la newsletter des membres, réglées sur le HTML rendu (12/12/2026).
 *
 * Les textes de la newsletter viennent de trois sources : le numéro saisi dans
 * l'admin, les blocs eux-mêmes (titres par défaut, pied) et du HTML enrichi
 * (note du rédacteur, analyses). Plutôt que de régler chaque champ, on règle le
 * rendu final : chaque paragraphe, titre et élément de liste passe ici.
 *
 * Un mail ne peut pas mesurer ses lignes : la messagerie choisit la police
 * (celle de l'iPhone, Roboto sur Android) et la largeur. On soude donc des
 * groupes de mots, qui descendent ensemble quand ils ne tiennent pas au bout
 * de la ligne :
 * - la typographie des autres mails (`typo`) : mots courts soudés au mot qui
 *   suit, nombre et unité ensemble, insécable avant « : ; ? ! % » ;
 * - les derniers mots d'un bloc, pour que la dernière ligne ne porte jamais
 *   un, deux ou trois mots seuls ;
 * - les premiers mots d'une phrase, pour qu'une phrase ne commence jamais en
 *   bout de ligne.
 *
 * Un groupe qui descend creuse la ligne qu'il quitte : sa largeur est donc
 * bornée par une part de la colonne. Comme la colonne s'élargit avec l'écran,
 * un groupe trop large pour un téléphone de 320 px n'est soudé qu'à partir de
 * l'écran où il tient : il porte alors une classe `nfi-sNNN`, que la feuille de
 * style du mail rend insécable à partir de NNN px de large. Sans feuille de
 * style (messagerie qui la retire), il reste simplement sécable.
 *
 * Mesuré avec les polices des téléphones sur six largeurs (320, 360, 375, 390,
 * 412 et 430 px) : 704 fins de ligne fautives avant ce réglage, 173 après. Le
 * reste ne se règle qu'en reformulant le texte du numéro.
 *
 * Les balises en ligne (gras, italique, liens) sont mises de côté le temps du
 * réglage : ni elles ni leurs attributs ne sont jamais touchés. Un bloc posé à
 * côté d'autre chose (chiffre romain d'une rubrique, pastille d'une liste)
 * déclare sa colonne avec `data-colonne`, retiré du mail envoyé. Un libellé de
 * tableau (nom d'un marché, chiffre) porte `data-regleur="non"` : ce n'est pas de
 * la prose, et sa cellule est bien plus étroite que la colonne. Soudé, « BRVM
 * Composite » ne passait plus à la ligne et élargissait le mail (12/12/2026).
 */

/**
 * Colonne pleine largeur, à 320 px d'écran (mesurée le 12/12/2026). Le corps d'une analyse,
 * décalé par son filet, déclare la sienne (235 px).
 */
const COLONNE_PX = 255;
/** Écrans à partir desquels un groupe trop large pour 320 px peut être soudé. */
const PALIERS = [360, 375, 390, 412, 430, 480] as const;
/**
 * Part de la colonne que peut prendre la fin soudée d'un bloc, puis le début soudé d'une phrase.
 * Réglées le 12/12/2026 sur six largeurs : plus forts, ils laissaient davantage de lignes
 * creusées (63 au lieu de 23, certaines à 20 %) pour quelques dernières lignes de trois mots en moins.
 */
const PART_FIN = 0.7;
const PART_DEBUT = 0.6;
/** Au-delà de cette part, un groupe soudé déborderait de la colonne. */
const PART_MAX = 0.92;

const BLOC = /<(p|h[1-6]|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
const BALISE = /<[^>]*>/g;
const SAUT = /(<br\s*\/?>)/i;
const PRIVE = 0xe000;
const EST_PRIVE = (c: string) => {
  const code = c.charCodeAt(0);
  return code >= PRIVE && code <= 0xf8ff;
};
const SEPARE = /[ \u00a0]/;
const VIDES = /^<(?:br|img|hr|wbr|input|meta|link|source)\b/i;

/** Largeur d'un caractère en em, par famille de lettres (polices sans empattement des téléphones). */
function em(c: string): number {
  if (EST_PRIVE(c)) return 0;
  if (/[\s\u00a0\u202f]/.test(c)) return 0.27;
  if (/[.,'’:;!|·()‑-]/.test(c)) return 0.3;
  if (/[iljtfrI]/.test(c)) return 0.3;
  if (/[mw]/.test(c)) return 0.84;
  if (/[MW]/.test(c)) return 0.92;
  if (/\p{Lu}/u.test(c)) return 0.68;
  if (/\p{N}/u.test(c)) return 0.58;
  if (/\p{Ll}/u.test(c)) return 0.53;
  return 0.75;
}

/** Largeur estimée, en pixels, d'un texte posé dans le style du bloc. */
function mesureDuBloc(style: string): (t: string) => number {
  // Sans taille propre, un paragraphe vient d'un texte enrichi (note du rédacteur, analyse) posé
  // dans un bloc à la taille du corps du mail.
  const taille = Number([...style.matchAll(/font-size:\s*([\d.]+)px/gi)].at(-1)?.[1] ?? parseFloat(fontSizes.body));
  const e = [...style.matchAll(/letter-spacing:\s*(-?[\d.]+)(px|em)/gi)].at(-1);
  const espace = e ? Number(e[1]) * (e[2] === 'em' ? taille : 1) : 0;
  const capitales = /text-transform:\s*uppercase/i.test(style);
  const graisse = Number([...style.matchAll(/font-weight:\s*(\d+)/gi)].at(-1)?.[1] ?? 400);
  const gras = graisse >= 600 ? 1.07 : 1;
  return (t: string) => {
    let px = 0;
    // Une entité (« &quot; », « &amp; ») s'affiche en un seul caractère.
    for (const c of t.replace(/&(?:[a-z]+|#\d+|#x[\da-f]+);/gi, 'x')) {
      const lettre = capitales ? c.toLocaleUpperCase('fr-FR').charAt(0) : c;
      const largeur = em(lettre);
      if (largeur > 0) px += largeur * taille * gras + espace;
    }
    return px;
  };
}

/**
 * Plus petit écran où un groupe de cette largeur peut être soudé : 320 s'il tient
 * partout, un palier s'il ne tient qu'à partir d'un écran plus large, rien sinon.
 * La colonne gagne autant de pixels que l'écran.
 */
function ecranMinimal(largeur: number, colonne: number, part: number): number | null {
  if (largeur <= part * colonne && largeur <= PART_MAX * colonne) return 320;
  for (const ecran of PALIERS) if (largeur <= part * (colonne + ecran - 320)) return ecran;
  return null;
}

/** Nombre de vrais mots (lettres ou chiffres) d'un morceau de texte. */
const nbMots = (t: string) => t.split(SEPARE).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;

/** Fin de phrase : point, point d'interrogation ou d'exclamation, suivi au plus d'un guillemet ou d'une balise. */
function finitUnePhrase(tok: string): boolean {
  let i = tok.length - 1;
  while (i >= 0 && (EST_PRIVE(tok.charAt(i)) || /[»”")\]]/.test(tok.charAt(i)))) i--;
  return i >= 0 && /[.!?…]/.test(tok.charAt(i)) && !/^(?:M\.|n°|art\.|p\.)$/i.test(tok);
}

/** Début de phrase : une majuscule, précédée au plus d'un guillemet ou d'une balise. */
function commenceUnePhrase(tok: string): boolean {
  let i = 0;
  while (i < tok.length && (EST_PRIVE(tok.charAt(i)) || /[«“"(]/.test(tok.charAt(i)))) i++;
  return i < tok.length && /\p{Lu}/u.test(tok.charAt(i));
}

/**
 * Rouvre un groupe soudé trop large pour la colonne : on garde soudée sa fin, celle
 * qui compte pour la dernière ligne. Seules les insécables posées entre deux mots se
 * rouvrent, jamais celle qui tient une ponctuation (« Niger : », « 4 632 »).
 */
function rouvrir(groupe: string, max: number, mesure: (t: string) => number): string {
  if (mesure(groupe) <= max) return groupe;
  const morceaux: string[] = [];
  let courant = '';
  for (let i = 0; i < groupe.length; i++) {
    const c = groupe.charAt(i);
    const entreDeuxMots =
      c === NB && /[\p{L}\p{N}’.,)%\ue000-\uf8ff]/u.test(groupe.charAt(i - 1)) && /[\p{L}\p{N}(\ue000-\uf8ff]/u.test(groupe.charAt(i + 1));
    if (entreDeuxMots) {
      morceaux.push(courant);
      courant = '';
    } else courant += c;
  }
  morceaux.push(courant);
  let debut = morceaux.length - 1;
  while (debut > 0 && mesure(morceaux.slice(debut - 1).join(NB)) <= max) debut--;
  return [...morceaux.slice(0, debut), morceaux.slice(debut).join(NB)].join(' ');
}

interface Outils {
  mesure: (t: string) => number;
  /** +1 pour une balise ouvrante, -1 pour une fermante, 0 sinon (caractère masqué). */
  sens: (c: string) => number;
  /** Masque une balise ajoutée par le réglage. */
  masquer: (balise: string) => string;
}

/** Pose les soudures d'un texte dont les balises sont masquées par des caractères privés. */
function souder(texte: string, colonne: number, o: Outils, ecrans: Set<number>): string {
  const toks = typo(texte)
    // Le point médian qui sépare deux mots (« Analyse · Industrie ») finit une ligne, il n'en commence jamais.
    .replace(/ ·(?= )/g, `${NB}·`)
    // Une flèche reste avec le mot qu'elle suit : « Lire l'analyse → ».
    .replace(/ (→|›)/g, `${NB}$1`)
    .split(' ');
  const n = toks.length;
  if (n < 2) return toks.join(' ');
  const largeur = (a: number, b: number) => o.mesure(toks.slice(a, b + 1).join(' '));
  const mots = (a: number, b: number) => nbMots(toks.slice(a, b + 1).join(' '));
  /**
   * Où entourer un groupe d'une balise : après les balises qui s'ouvrent à son début et avant
   * celles qui se ferment à sa fin (un lien ou un gras qui porte tout le bloc), pourvu que
   * les balises du dedans s'ouvrent et se ferment dedans. Rien si c'est impossible.
   */
  const entourer = (a: number, b: number): [number, number] | null => {
    const premier = toks[a] ?? '';
    const dernier = toks[b] ?? '';
    const juste = (debut: number, fin: number) => {
      let p = 0;
      for (const c of [premier.slice(debut), ...toks.slice(a + 1, b), dernier.slice(0, fin)].join(' ')) {
        p += o.sens(c);
        if (p < 0) return false;
      }
      return p === 0;
    };
    if (juste(0, dernier.length)) return [0, dernier.length];
    let debut = 0;
    while (debut < premier.length && o.sens(premier.charAt(debut)) === 1) debut++;
    let fin = dernier.length;
    while (fin > 0 && o.sens(dernier.charAt(fin - 1)) === -1) fin--;
    for (const [d, f] of [[debut, dernier.length], [0, fin], [debut, fin]] as const) if (juste(d, f)) return [d, f];
    return null;
  };
  // lie[i] : l'espace entre toks[i] et toks[i + 1] devient insécable.
  const lie = new Array<boolean>(n - 1).fill(false);
  // Groupes soudés à partir d'un écran : [premier mot, dernier mot, écran, place dans le premier, place dans le dernier].
  const paliers: Array<[number, number, number, number, number]> = [];

  /**
   * Étend un groupe à partir d'un bout (fin du bloc, ou début de phrase) jusqu'à
   * `cible` mots : la partie qui tient sur 320 px devient insécable, le reste du
   * groupe n'est soudé qu'à partir de l'écran où il tient.
   */
  const etendre = (fixe: number, sens: 1 | -1, limite: number, cible: number, part: number) => {
    let bout = fixe;
    let boutPartout = fixe;
    let ecran: number | null = 320;
    while (sens === 1 ? bout + 1 <= limite : bout - 1 >= limite) {
      const [a, b] = sens === 1 ? [fixe, bout] : [bout, fixe];
      if (mots(a, b) >= cible) break;
      const suivant = bout + sens;
      const [a2, b2] = sens === 1 ? [fixe, suivant] : [suivant, fixe];
      const e = ecranMinimal(largeur(a2, b2), colonne, part);
      if (e === null) break;
      bout = suivant;
      ecran = e;
      if (e === 320) boutPartout = suivant;
    }
    const [a, b] = sens === 1 ? [fixe, boutPartout] : [boutPartout, fixe];
    for (let i = a; i < b; i++) lie[i] = true;
    const [a3, b3] = sens === 1 ? [fixe, bout] : [bout, fixe];
    const place = bout !== boutPartout && ecran !== null && ecran > 320 ? entourer(a3, b3) : null;
    if (place && ecran) paliers.push([a3, b3, ecran, place[0], place[1]]);
    return bout;
  };

  // 1. La fin : au moins quatre mots ensemble (trois dans un bloc court, deux dans un tout petit).
  const total = mots(0, n - 1);
  let cible = total >= 8 ? 4 : total >= 5 ? 3 : 2;
  // Une dernière phrase de sept mots au plus descend en entier : son début ne reste pas en bout de
  // ligne, et la dernière ligne garde ses quatre mots.
  for (let i = n - 1; i > 0; i--) {
    if (!finitUnePhrase(toks[i - 1] ?? '') || !commenceUnePhrase(toks[i] ?? '')) continue;
    if (mots(i, n - 1) <= 7) cible = Math.max(cible, mots(i, n - 1));
    break;
  }
  const debutFin = etendre(n - 1, -1, 0, cible, PART_FIN);
  // Jamais un mot seul en dernière ligne. Quand aucune fin soudée ne tient à 320 px (titre en
  // grande taille dont le dernier mot suit un mot-outil déjà soudé, « au dernier point »), les deux
  // derniers morceaux restent ensemble partout où ils tiennent dans la colonne : « Marchés au
  // dernier ⏎ point » devient « Marchés ⏎ au dernier point » sur un iPhone de 320 px (12/12/2026).
  if (!lie[n - 2] && largeur(n - 2, n - 1) <= PART_MAX * colonne) {
    lie[n - 2] = true;
    // Un groupe soudé à partir d'un écran plus large, s'il ne couvrait que ces deux morceaux, n'a plus lieu d'être.
    for (let k = paliers.length - 1; k >= 0; k--) if ((paliers[k]?.[0] ?? -1) >= n - 2) paliers.splice(k, 1);
  }

  // 2. Les débuts de phrase : les quatre premiers mots descendent ensemble.
  for (let i = 1; i < debutFin; i++) {
    if (!finitUnePhrase(toks[i - 1] ?? '') || !commenceUnePhrase(toks[i] ?? '')) continue;
    i = etendre(i, 1, debutFin - 1, 4, PART_DEBUT);
  }

  // Assemblage : insécables, puis balises des groupes soudés à partir d'un écran.
  const poses = [...toks];
  for (const [a, b, ecran, debut, fin] of paliers) {
    ecrans.add(ecran);
    const dernier = poses[b] ?? '';
    poses[b] = dernier.slice(0, fin) + o.masquer('</span>') + dernier.slice(fin);
    const premier = poses[a] ?? '';
    poses[a] = premier.slice(0, debut) + o.masquer(`<span class="nfi-s${ecran}">`) + premier.slice(debut);
  }
  let sortie = '';
  for (let i = 0; i < n; i++) {
    if (i > 0) sortie += lie[i - 1] ? NB : ' ';
    sortie += poses[i] ?? '';
  }
  // Aucun groupe insécable ne doit déborder de la colonne d'un téléphone de 320 px.
  return sortie
    .split(' ')
    .map((g) => rouvrir(g, PART_MAX * colonne, o.mesure))
    .join(' ');
}

function reglerTexte(html: string, colonne: number, mesure: (t: string) => number, ecrans: Set<number>): string {
  if (!/\p{L}/u.test(html.replace(BALISE, ''))) return html;
  // Chaque balise, et chaque caractère privé déjà présent dans le texte (une puce collée depuis
  // Word, U+F0B7), prend la place d'un caractère privé : au-delà de 6 400, on ne règle rien.
  if ((html.match(/<[^>]*>|[\ue000-\uf8ff]/g)?.length ?? 0) > 0xf8ff - PRIVE) return html;
  const balises: string[] = [];
  const masquer = (b: string) => String.fromCharCode(PRIVE + balises.push(b) - 1);
  const sens = (c: string) => {
    if (!EST_PRIVE(c)) return 0;
    const b = balises[c.charCodeAt(0) - PRIVE] ?? '';
    if (!b.startsWith('<') || b.startsWith('<!') || b.endsWith('/>') || VIDES.test(b)) return 0;
    return b.startsWith('</') ? -1 : 1;
  };
  // Les balises (rangs impairs du découpage) sont masquées entières ; dans le texte, seuls les
  // caractères privés le sont, pour revenir tels quels.
  const masque = html
    .split(/(<[^>]*>)/)
    .map((morceau, i) => (i % 2 ? masquer(morceau) : morceau.replace(/[\ue000-\uf8ff]/g, masquer)))
    .join('')
    .replace(/&#x27;|&#39;/g, "'");
  const avant = /^[ \t\r\n]*/.exec(masque)?.[0] ?? '';
  const apres = /[ \t\r\n]*$/.exec(masque)?.[0] ?? '';
  const coeur = masque.slice(avant.length, masque.length - apres.length).replace(/[ \t\r\n]+/g, ' ');
  if (!coeur) return html;
  const regle = souder(coeur, colonne, { mesure, sens, masquer }, ecrans);
  const espace = (s: string) => (s ? ' ' : '');
  return (espace(avant) + regle + espace(apres)).replace(/[\ue000-\uf8ff]/g, (c) => balises[c.charCodeAt(0) - PRIVE] ?? '');
}

/** Feuille de style des groupes soudés à partir d'un écran donné. */
function styleDesPaliers(ecrans: Set<number>): string {
  return [...ecrans]
    .sort((a, b) => a - b)
    .map((e) => `@media only screen and (min-width:${e}px){.nfi-s${e}{white-space:nowrap!important}}`)
    .join('');
}

/**
 * Milliers séparés par une espace insécable ordinaire plutôt que par l'espace fine de
 * Intl (U+202F) : dans la police système de l'iPhone, en gras, l'espace fine ne fait que
 * 1,4 px et « 4 480 FCFA » se lisait « 4480 » (envoi d'essai du 12/12/2026) ; l'insécable
 * ordinaire en fait 3,5 (4,7 en Roboto sur Android). Les espaces fines de la ponctuation
 * (« Oui ! », guillemets) ne changent pas.
 */
export function espacerLesMilliers(html: string): string {
  return html.replace(/(\d)(?:\u202f|&#x202f;|&#8239;)(?=\d{3}(?!\d))/gi, '$1\u00a0');
}

/** Règle les fins de ligne de chaque paragraphe, titre et élément de liste du mail. */
export function reglerLignes(html: string): string {
  const ecrans = new Set<number>();
  const regle = html.replace(BLOC, (_tout, nom: string, attributs: string, contenu: string) => {
    if (/\sdata-regleur="non"/i.test(attributs)) return `<${nom}${attributs.replace(/\s*data-regleur="non"/i, '')}>${contenu}</${nom}>`;
    const style = /style="([^"]*)"/i.exec(attributs)?.[1] ?? '';
    const colonne = Number(/data-colonne="(\d+)"/i.exec(attributs)?.[1] ?? COLONNE_PX);
    const mesure = mesureDuBloc(style);
    const texte = contenu
      .split(SAUT)
      .map((morceau) => (SAUT.test(morceau) ? morceau : reglerTexte(morceau, colonne, mesure, ecrans)))
      .join('');
    return `<${nom}${attributs.replace(/\s*data-colonne="\d+"/i, '')}>${texte}</${nom}>`;
  });
  if (!ecrans.size) return regle;
  const css = styleDesPaliers(ecrans);
  // Dans la feuille de style de l'en-tête, que Gmail garde quand elle est seule et valide.
  const fin = regle.search(/<\/style>/i);
  const tete = regle.search(/<\/head>/i);
  if (fin >= 0 && (tete < 0 || fin < tete)) return regle.slice(0, fin) + css + regle.slice(fin);
  if (tete >= 0) return `${regle.slice(0, tete)}<style>${css}</style>${regle.slice(tete)}`;
  return regle;
}
