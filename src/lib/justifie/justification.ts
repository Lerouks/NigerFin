/**
 * Les coupures d'un paragraphe justifié, choisies d'un coup sur tout le
 * paragraphe à la manière de TeX (méthode de Knuth et Plass), césure comprise.
 * Sans navigateur : paragraphes.ts mesure les morceaux à l'écran, appelle
 * choisirCoupures, puis impose le résultat.
 *
 * Un mot que la césure peut couper arrive en plusieurs morceaux (« inves »,
 * « tisse », « ment ») ; une ligne finit après un mot suivi d'une espace
 * sécable, ou au milieu d'un mot, à un point de césure, avec un trait d'union.
 *
 * Coût d'une ligne : ses blancs, de plus en plus cher à mesure qu'ils
 * s'élargissent, puis très cher au-delà de 1,6 fois la taille du texte. Les
 * règles du propriétaire (mémoire « jamais de fin de ligne courte ») coûtent
 * plus que n'importe quel blanc : jamais une dernière ligne de un à trois
 * mots, jamais un début de phrase de un à quatre mots en bout de ligne,
 * jamais une ponctuation en tête de ligne. Une phrase finit donc souvent sa
 * ligne en avance : trop étirée, cette ligne garde ses espaces normales, comme
 * une fin de paragraphe (`laisser`, téléphone). La césure se paie, jamais deux
 * lignes de suite, rarement sur l'avant-dernière ligne. Le mot-outil en bout de
 * ligne (« de », « les », « pour »…) est permis sur téléphone, comme chez les
 * grands sites (12/12/2026), et évité sur tablette et ordinateur.
 */
import { estUnMot, FIN_INTERDITE, finitUnePhrase, ouvreUnePhrase } from './regles';

export interface Morceau {
  /** Largeur mesurée, en pixels. */
  largeur: number;
  /** Rang du mot auquel appartient le morceau. */
  mot: number;
  /** Dernier morceau de son mot. */
  finMot: boolean;
  /**
   * Comment la ligne peut finir après ce morceau, s'il n'est pas le dernier de
   * son mot : par une césure (par défaut, un trait d'union s'ajoute), ou après
   * le « @ » d'un courriel (« wbr » : rien ne s'ajoute, la ligne ne finit pas
   * par un tiret).
   */
  coupure?: 'wbr';
}

export interface Paragraphe {
  morceaux: readonly Morceau[];
  /** Texte de chaque mot, pour les règles. */
  mots: readonly string[];
  /** secable[k] : une espace sécable sépare le mot k du mot k + 1. */
  secable: readonly boolean[];
}

export interface Reglages {
  /** Largeur utile de la colonne, en pixels. */
  colonne: number;
  /** Largeurs plus courtes des premières lignes (à côté d'une lettrine). */
  premieres?: readonly number[];
  /** Largeur naturelle d'une espace. */
  espace: number;
  /** Largeur du trait d'union posé par la césure. */
  tiret: number;
  /** Taille du texte, en pixels. */
  corps: number;
  /** Mot-outil permis en bout de ligne (téléphone). */
  outilPermis: boolean;
  /** Une ligne trop étirée peut garder ses espaces normales (téléphone). */
  laisser?: boolean;
}

export interface Choix {
  /** Rang du dernier morceau de chaque ligne, sauf la dernière. */
  fins: number[];
  /** Coupures faites dans un mot. */
  cesures: number;
  /** Le plus grand blanc prévu entre deux mots, en pixels. */
  blancMax: number;
  /** Règles du propriétaire enfreintes (0 dans presque tous les paragraphes). */
  fautes: number;
  /** Rang du dernier morceau des lignes à ne pas étirer (parmi `fins`). */
  laissees: number[];
}

/** Une règle du propriétaire enfreinte : plus cher que n'importe quel blanc. */
export const FAUTE = 1e5;
/** Un mot seul sur une ligne qui n'est pas la dernière : il ne s'étire pas et laisse un trou. */
const MOT_SEUL = 5e4;
/** Une césure : payée, pour ne couper que là où les blancs y gagnent nettement. */
const CESURE = 110;
/**
 * Une césure sur l'avant-dernière ligne (la dernière commence par la fin d'un
 * mot coupé) : évitée, mais permise quand elle épargne des blancs de plus de
 * 2 em. En règle absolue, elle creusait les paragraphes courts (« Cette
 * potentielle cotation s'inscrit » étirée à 32 px, mesuré le 27/12/2026).
 */
const AVANT_DERNIERE = 1200;
/**
 * Le blanc se paie au cube de son étirement, compté en part de la taille du
 * texte : un blanc de 0,45 em de plus que l'espace normale coûte 100.
 */
const ETIREMENT = 0.45;
/** Au-delà de 1,6 em, un blanc fait un trou visible. */
const BLANC_TROU = 1.6;
/**
 * Une ligne laissée à ses espaces normales, au lieu d'être étirée jusqu'à la
 * marge (29/12/2026). Sur 40 signes par ligne, une phrase qui commence toujours
 * en début de ligne laissait la fin de la précédente s'étirer (« Tout n'est pas
 * sombre. » sur toute la largeur) : une ligne sur dix avait des blancs de plus
 * de 1,6 em sur iPhone. Permis au-delà de 0,9 em, avec quatre vrais mots au
 * moins (sinon la ligne se lirait comme une fin courte) ; bon marché après une
 * fin de phrase, rare au milieu, où trois mots suffisent en dernier recours
 * (« des communications, et » au lieu de « tructures » seul sur sa ligne).
 * Une ligne laissée se coupe sur le sens, jamais après un mot-outil si une
 * autre coupure existe : « un mouvement plus large / de transformation » et non
 * « mouvement plus large de / transformation ».
 */
const LAISSER_DES = 0.9;
const LAISSER_PHRASE = 500;
const LAISSER_AILLEURS = 6000;
const LAISSER_TROIS_MOTS = 9000;
const LAISSER_OUTIL = 9000;
const OUTIL_TELEPHONE = 20;
const OUTIL_ORDINATEUR = 2000;
/**
 * Un début de phrase de un à quatre mots en bout de ligne est abandonné : la règle
 * du régleur du site depuis le 23/12/2026 (coupure.ts), et celle des documents
 * (« Je me tiens à » relevé par le propriétaire, 03/09/2026).
 */
const DEBUT_MAX = 4;
/** Une dernière ligne de un à trois mots se voit, dans un paragraphe de huit mots ou plus. */
const FIN_MIN = 4;
/**
 * Quand aucune coupure ne donne quatre vrais mots à la dernière ligne (un mot
 * très long à la fin), la faute la moins visible : chaque mot manquant se paie.
 * Sans cela, « continent. » restait seul en dernière ligne sur iPhone SE
 * (27/12/2026), au lieu de « d’industrialisation du continent. ».
 */
const FIN_MANQUANT = 25000;
const PONCTUATION_EN_TETE = /^[:;!?»,.)\]]/;

interface Point {
  /** Rang du dernier morceau avant la coupure ; -1 pour le début du paragraphe. */
  f: number;
  type: 'debut' | 'espace' | 'cesure' | 'fin';
}

interface Etat {
  cout: number;
  precedent: number;
  lignes: number;
  fautes: number;
  blancMax: number;
  /** Largeur naturelle de la dernière ligne, sans le trait d'union d'une césure. */
  largeur: number;
  /** La dernière ligne finit au milieu d'un mot (césure ou « @ » d'un courriel). */
  dansMot: boolean;
  /** La dernière ligne garde ses espaces normales : un retour à la ligne la ferme. */
  laissee: boolean;
}

/**
 * Le navigateur remplit chaque ligne tant que la suite tient : une ligne qui
 * tiendrait tout entière au bout de la précédente y remonte (« brutes.
 * Aujourd’hui, », prévu sur deux lignes, vu le 27/12/2026), et le paragraphe
 * n'a plus les lignes choisies. Tolérance : la plus grande marge gardée à
 * droite (3 px, MARGES dans paragraphes.ts) et l'arrondi.
 */
const FUSION = 3.5;

/**
 * La meilleure découpe du paragraphe. Toujours une réponse : un mot plus long
 * que la colonne fait une ligne à lui seul, et de même des mots soudés par des
 * espaces insécables (le contrôle sur le rendu rend alors la main au navigateur).
 */
export function choisirCoupures(p: Paragraphe, r: Reglages): Choix {
  const { morceaux, mots, secable } = p;
  const n = morceaux.length;
  if (n === 0) return { fins: [], cesures: 0, blancMax: 0, fautes: 0, laissees: [] };
  const vraisMots = mots.filter(estUnMot).length;
  const finDePhrase = mots.map((m) => finitUnePhrase(m));
  const debutDePhrase = mots.map((m, k) => k > 0 && finDePhrase[k - 1]! && ouvreUnePhrase(m));

  const points: Point[] = [{ f: -1, type: 'debut' }];
  morceaux.forEach((m, f) => {
    if (f === n - 1) return;
    if (!m.finMot) points.push({ f, type: 'cesure' });
    else if (secable[m.mot]) points.push({ f, type: 'espace' });
  });
  points.push({ f: n - 1, type: 'fin' });

  const largeurLigne = (rang: number) => r.premieres?.[rang] ?? r.colonne;
  const etats: (Etat | null)[] = [{ cout: 0, precedent: -1, lignes: 0, fautes: 0, blancMax: 0, largeur: Infinity, dansMot: false, laissee: false }];

  for (let j = 1; j < points.length; j += 1) {
    const fin = points[j]!;
    const derniere = fin.type === 'fin';
    let meilleur: Etat | null = null;
    let largeur = 0;
    let blancs = 0;
    for (let i = j - 1; i >= 0; i -= 1) {
      const depart = etats[i];
      const debut = points[i]!;
      // La ligne s'allonge vers la gauche : on ajoute les morceaux de debut.f + 1 jusqu'au point i + 1.
      const de = debut.f + 1;
      const jusqua = i === j - 1 ? fin.f : points[i + 1]!.f;
      for (let f = de; f <= jusqua; f += 1) {
        largeur += morceaux[f]!.largeur;
        if (f < fin.f && morceaux[f]!.finMot) blancs += 1;
      }
      if (!depart) continue;
      const colonne = largeurLigne(depart.lignes);
      const naturelle = largeur + blancs * r.espace + (fin.type === 'cesure' && !morceaux[fin.f]!.coupure ? r.tiret : 0);
      // Entre deux points voisins, rien ne se coupe : la ligne ne peut pas être plus courte.
      const seul = i === j - 1 || (blancs === 0 && morceaux[de]!.mot === morceaux[fin.f]!.mot);
      const depasse = naturelle > colonne;
      if (depasse && !seul) break;

      let cout = 0;
      let fautes = 0;
      let blanc = r.espace;
      let laissee = false;
      // Une ligne que le navigateur remonterait sur la précédente (jamais après un retour posé).
      if (!depart.laissee && depart.largeur + (depart.dansMot ? 0 : r.espace) + naturelle <= largeurLigne(depart.lignes - 1) + FUSION) fautes += 1;
      if (derniere) {
        // La fin d'un mot coupé (« nées, » de « don- ⏎ nées, ») n'est pas un vrai mot.
        const premier = morceaux[de]!.mot + (debut.type === 'cesure' ? 1 : 0);
        const reels = mots.slice(premier, morceaux[fin.f]!.mot + 1).filter(estUnMot).length;
        if (vraisMots >= 8 && reels < FIN_MIN && i > 0) {
          fautes += 1;
          cout += (FIN_MIN - reels) * FIN_MANQUANT;
        }
        // La dernière ligne commence rarement par la fin d'un mot coupé par la césure (« ser- ⏎ vice. »).
        if (debut.type === 'cesure' && !morceaux[debut.f]!.coupure) cout += AVANT_DERNIERE;
      } else if (blancs === 0 || depasse) {
        cout += MOT_SEUL;
        // La fin d'un mot coupé, seule sur sa ligne (« tructures »).
        if (debut.type === 'cesure') fautes += 1;
      } else {
        blanc = r.espace + (colonne - naturelle) / blancs;
        const etire = (blanc - r.espace) / (r.corps * ETIREMENT);
        let prix = 100 * etire ** 3 + 10;
        if (blanc > BLANC_TROU * r.corps) prix += 4000 * (blanc / r.corps - BLANC_TROU + 0.2);
        if (r.laisser && fin.type === 'espace' && blanc > LAISSER_DES * r.corps) {
          const dernier = morceaux[fin.f]!.mot;
          const reels = mots.slice(morceaux[de]!.mot + (debut.type === 'cesure' ? 1 : 0), dernier + 1).filter(estUnMot).length;
          const phrase = finDePhrase[dernier]!;
          const tarif = reels >= FIN_MIN ? (phrase ? LAISSER_PHRASE : LAISSER_AILLEURS) : reels === FIN_MIN - 1 && !phrase ? LAISSER_TROIS_MOTS : Infinity;
          const outil = FIN_INTERDITE.has(mots[dernier]!.toLowerCase()) ? LAISSER_OUTIL : 0;
          const prixLaissee = tarif * (1 + (colonne - naturelle) / colonne) + outil;
          if (prixLaissee < prix) {
            prix = prixLaissee;
            laissee = true;
            blanc = r.espace;
          }
        }
        cout += prix;
      }
      if (fin.type === 'cesure') {
        cout += CESURE;
        // Jamais deux lignes de suite qui finissent par un trait d'union.
        const tiretEnFin = morceaux[fin.f]!.coupure !== 'wbr';
        const tiretAvant = debut.type === 'cesure' && morceaux[debut.f]!.coupure !== 'wbr';
        if (tiretEnFin && tiretAvant) fautes += 1;
      }
      if (!derniere) {
        const dernier = morceaux[fin.f]!.mot;
        // Début de phrase abandonné en bout de ligne : de un à quatre mots après la dernière fin de phrase de la ligne.
        for (let k = dernier; k > morceaux[de]!.mot; k -= 1) {
          if (!debutDePhrase[k]) continue;
          const reste = mots.slice(k, dernier + 1).filter(estUnMot).length;
          if (reste >= 1 && reste <= DEBUT_MAX) fautes += 1;
          break;
        }
        if (fin.type === 'espace') {
          const suivant = mots[dernier + 1] ?? '';
          if (PONCTUATION_EN_TETE.test(suivant)) fautes += 1;
          if (FIN_INTERDITE.has(mots[dernier]!.toLowerCase())) cout += r.outilPermis ? OUTIL_TELEPHONE : OUTIL_ORDINATEUR;
        }
      }
      const total = depart.cout + cout + fautes * FAUTE;
      if (!meilleur || total < meilleur.cout) {
        meilleur = {
          cout: total,
          precedent: i,
          lignes: depart.lignes + 1,
          fautes: depart.fautes + fautes,
          blancMax: Math.max(depart.blancMax, derniere ? 0 : blanc),
          largeur: naturelle - (fin.type === 'cesure' && !morceaux[fin.f]!.coupure ? r.tiret : 0),
          dansMot: fin.type === 'cesure',
          laissee,
        };
      }
    }
    etats[j] = meilleur;
  }

  const fins: number[] = [];
  const laissees: number[] = [];
  let cesures = 0;
  const finale = etats[points.length - 1]!;
  for (let k = finale.precedent; k > 0; k = etats[k]!.precedent) {
    fins.unshift(points[k]!.f);
    if (etats[k]!.laissee) laissees.unshift(points[k]!.f);
    if (points[k]!.type === 'cesure') cesures += 1;
  }
  return { fins, cesures, blancMax: finale.blancMax, fautes: finale.fautes, laissees };
}
