/**
 * Les points de césure des mots, demandés au navigateur : Safari, Chrome et
 * Firefox ont la césure française. Chaque mot est posé, invisible, dans une
 * colonne d'un pixel avec la césure automatique : le navigateur le coupe à
 * chacun de ses points, que l'on relit lettre par lettre. Sans dictionnaire
 * (simulateur d'iPhone, Chrome avant d'avoir chargé le sien), aucun point :
 * le texte reste justifié, sans césure.
 *
 * Trois lettres au moins de chaque côté, jamais contre une apostrophe ni un
 * trait d'union, et seulement là où la règle française le permet
 * (pointFrancais). Les mots déjà lus sont gardés pour toute la visite.
 */
const lus = new Map<string, number[]>();

const COLONNE =
  'display:block;width:1px;white-space:normal;word-break:normal;overflow-wrap:normal;' +
  '-webkit-hyphens:auto;hyphens:auto;-webkit-hyphenate-limit-before:3;-webkit-hyphenate-limit-after:3;hyphenate-limit-chars:6 3 3;';

const BORD = /[’'\-‑]/;

const VOYELLES = 'aeiouyàâäéèêëîïôöùûüÿœæ';
/** Groupes de deux consonnes que la césure française ne sépare jamais. */
const INSEPARABLES = new Set(['bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr', 'ch', 'ph', 'th', 'gn']);

/**
 * Un point conforme à la règle française : la coupure tombe devant une
 * consonne, après une voyelle (« afri-cains ») ou entre deux consonnes
 * séparables (« in-ter », « news-let-ter »), jamais au milieu de « ch », « gn »,
 * « tr »… ni devant une voyelle (« afric-ains » : coupure à l'anglaise, vue le
 * 27/12/2026 dans un Chromium sans dictionnaire français). Filet de sécurité :
 * Safari coupe déjà ainsi ; un point écarté retire seulement une possibilité.
 */
export function pointFrancais(mot: string, i: number): boolean {
  const a = mot[i - 1]?.toLowerCase() ?? '';
  const b = mot[i]?.toLowerCase() ?? '';
  if (!b || VOYELLES.includes(b)) return false;
  if (VOYELLES.includes(a)) return true;
  return /\p{L}/u.test(a) && !INSEPARABLES.has(a + b);
}

/** Les points de césure de chaque mot : rang de la lettre qui ouvre chaque morceau après le premier. */
export function pointsDeCesure(mots: readonly string[], police: string): Map<string, number[]> {
  const nouveaux = [...new Set(mots)].filter((m) => !lus.has(m));
  if (nouveaux.length > 0 && typeof document !== 'undefined' && document.body) {
    // Un cadre isolé du reste de la page (contain: strict) : le mesurer ne relance pas la mise en page de tout le document.
    const cadre = document.createElement('div');
    cadre.lang = 'fr';
    cadre.setAttribute('aria-hidden', 'true');
    cadre.style.cssText = 'position:absolute;left:-9999px;top:0;width:40px;height:40px;overflow:hidden;contain:strict;visibility:hidden;pointer-events:none;';
    for (const mot of nouveaux) {
      const d = document.createElement('div');
      d.style.cssText = COLONNE + (police ? `font:${police};` : '');
      d.textContent = mot;
      cadre.appendChild(d);
    }
    document.body.appendChild(cadre);
    const plage = document.createRange();
    nouveaux.forEach((mot, k) => {
      const texte = cadre.children[k]!.firstChild;
      const points: number[] = [];
      if (texte instanceof Text) {
        let haut: number | null = null;
        for (let i = 0; i < mot.length; i += 1) {
          plage.setStart(texte, i);
          plage.setEnd(texte, i + 1);
          const r = plage.getBoundingClientRect();
          if (haut !== null && r.top - haut > 2) points.push(i);
          haut = r.top;
        }
      }
      lus.set(
        mot,
        points.filter((i) => i >= 3 && mot.length - i >= 3 && !BORD.test(mot[i - 1]!) && !BORD.test(mot[i]!) && pointFrancais(mot, i)),
      );
    });
    cadre.remove();
  }
  const sortie = new Map<string, number[]>();
  for (const m of mots) sortie.set(m, lus.get(m) ?? []);
  return sortie;
}
