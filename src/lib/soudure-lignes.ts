/**
 * Le soudeur des fins de ligne du résumé des cartes d'article (05/12/2026).
 * Il écrit les règles du propriétaire directement dans le texte, avec des espaces
 * insécables, sans rien mesurer à l'écran : le rendu est le même au serveur
 * et dans le navigateur. Sa liste de mots est celle du contrôle verif-lignes,
 * plus complète que la soudure générale du site (qui sert aux simulateurs et
 * reste telle quelle).
 */
import { typographieFr } from '@/lib/typographie-fr';

const INS = '\u00a0';

/** Les mots que le contrôle refuse en fin de ligne : la liste de verif-lignes, telle quelle. */
const MOTS_OUTILS = new Set(
  'à a au aux avec ce ces cet cette chez dans de des du en et la le les leur leurs mais ne ni nos ou par pour puis que qui sa sans se ses si son sous sur un une vers vos y il ils elle elles on moins entre aussi donc bien doit peut je tu nous vous mon ma mes ton ta tes notre votre chaque plusieurs quelques aucun aucune certains certaines quel quelle quels quelles après avant contre depuis pendant parmi durant malgré sauf hormis dès envers hors via jusqu’à jusqu’au car comme dont où quand lorsque puisque plus très trop assez'.split(' '),
);

const visible = (m: string) => m.replace(/\{\{\w+\||\}\}|\*\*/g, '');
const morceaux = (m: string) => visible(m).split(/[\u00a0\u202f]/);
const nu = (m: string) => m.replace(/^[«(“"]+/, '').toLocaleLowerCase('fr');
const finit = (m: string) => /[.!?…][»”)]?$/.test(visible(m));
const vrais = (m: string) => morceaux(m).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;

/**
 * Fins de ligne à la française, écrites dans le texte avec des espaces insécables :
 * 1. un mot-outil reste collé au mot suivant, un nombre à son unité, « francs » à « CFA » ;
 * 2. chaque phrase finit sur au moins quatre mots soudés (deux dans un texte de moins de huit mots) ;
 * 3. chaque phrase commence par quatre mots soudés (texte de huit mots ou plus) ;
 * 4. un chiffre souligné court, {{clé|texte}}, reste d'un seul tenant.
 * Aucune soudure ne dépasse `max` signes : elle doit tenir sur la ligne d'un petit écran.
 */
export function souder(texte: string, max = 24): string {
  const mots = typographieFr(texte).split(' ').filter(Boolean);
  const n = mots.length;
  const colle: boolean[] = new Array(Math.max(0, n - 1)).fill(false);
  const debut = (i: number) => {
    let d = i;
    while (d > 0 && colle[d - 1]) d--;
    return d;
  };
  const fin = (i: number) => {
    let f = i;
    while (f < n - 1 && colle[f]) f++;
    return f;
  };
  const longueur = (a: number, z: number) => mots.slice(a, z + 1).reduce((s, m) => s + visible(m).length, 0) + (z - a);
  const compte = (a: number, z: number) => mots.slice(a, z + 1).reduce((s, m) => s + vrais(m), 0);
  const souderSi = (b: number) => {
    if (colle[b]) return true;
    if (longueur(debut(b), fin(b + 1)) > max) return false;
    colle[b] = true;
    return true;
  };
  const total = compte(0, n - 1);

  for (let i = 0; i < n - 1; i++) {
    const avant = morceaux(mots[i]!).pop()!;
    const apres = morceaux(mots[i + 1]!)[0]!.replace(/^[«(“"]+/, '');
    if (MOTS_OUTILS.has(nu(avant))) souderSi(i);
    else if (/\d$/.test(avant) && /^\p{Ll}/u.test(apres) && !MOTS_OUTILS.has(nu(apres))) souderSi(i);
    else if (/^\p{Lu}{2,}\P{L}*$/u.test(apres) && !finit(mots[i]!)) souderSi(i);
  }

  const phrases: [number, number][] = [];
  for (let i = 0, a = 0; i < n; i++) {
    if (finit(mots[i]!) || i === n - 1) {
      phrases.push([a, i]);
      a = i + 1;
    }
  }
  const voulu = total >= 8 ? 4 : 2;
  for (const [a, z] of phrases) {
    for (;;) {
      const d = debut(z);
      if (compte(d, z) >= voulu || d <= a || !souderSi(d - 1)) break;
    }
  }
  if (total >= 8) {
    for (const [a, z] of phrases) {
      for (;;) {
        const f = fin(a);
        if (compte(a, f) >= 4 || f >= z || !souderSi(f)) break;
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (!mots[i]!.includes('{{')) continue;
    let j = i;
    while (j < n - 1 && !mots[j]!.includes('}}')) j++;
    if (longueur(i, j) <= 16) for (let b = i; b < j; b++) souderSi(b);
  }
  return mots.reduce((acc, m, i) => (i === 0 ? m : acc + (colle[i - 1] ? INS : ' ') + m), '');
}
