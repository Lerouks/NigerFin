import { getCoursDuJour, SOURCES, type PointDeCours } from '@/lib/cours-du-jour';
import { lireBoursesMonde } from '@/lib/bourses-monde';
import { jourEnLettres, veilleDeBourse } from '@/emails/brief/jour';
import { briefVide, type BriefTuile } from '@/emails/brief/types';

/**
 * Les cases « Les marchés » du Relevé NFI, remplies par le bouton de l'éditeur avec les
 * cours que le site relève déjà (aucun chiffre tapé à la main) : la clôture de la veille du
 * départ et sa variation sur une semaine. Le lundi, vendredi contre vendredi ; un jeudi, mercredi
 * contre mercredi (jusqu'au 01/01/2027, un numéro du jeudi reprenait des cours vieux de six jours).
 * Un cours qu'on ne trouve pas laisse sa case vide, et le rendu ne l'affiche pas : source fiable ou rien.
 *
 * Six cases depuis le choix du propriétaire du 19/12/2026 : la BRVM, BOA Niger, le S&P 500 et le
 * dollar, puis l'or (en FCFA le gramme) et le pétrole (le baril de Brent, en dollars), les
 * mêmes cours que la page Bourse du site.
 */

const JOUR_MS = 86_400_000;
/**
 * Un jour sans séance (Noël et le 1er janvier 2027 tombent un vendredi) : on prend la
 * dernière séance des trois jours d'avant, jamais celle de la semaine précédente.
 */
const TOLERANCE_JOURS = 3;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const decaler = (date: string, jours: number) => iso(new Date(Date.parse(date) + jours * JOUR_MS));

/**
 * Le jour des clôtures d'un numéro : la veille de Bourse de son départ, ou d'aujourd'hui s'il n'est pas choisi.
 * Jamais le jour même, les clôtures n'y sont pas encore : un numéro préparé trop tôt prend les dernières
 * connues, et `attendue` dit le jour qui manque encore.
 */
export function jourDesClotures(aujourdhui: Date, depart?: string | null): { date: string; attendue: string | null } {
  const connue = veilleDeBourse(iso(aujourdhui));
  const voulue = depart ? veilleDeBourse(depart) : connue;
  return voulue > connue ? { date: connue, attendue: voulue } : { date: voulue, attendue: null };
}

/** La clôture d'un jour donné, ou la dernière des trois jours d'avant ; rien sinon. */
export function clotureAu(serie: readonly PointDeCours[], date: string): PointDeCours | null {
  const plancher = decaler(date, -TOLERANCE_JOURS);
  let trouve: PointDeCours | null = null;
  for (const p of serie) {
    if (p.date >= plancher && p.date <= date && Number.isFinite(p.valeur) && p.valeur > 0) trouve = p;
  }
  return trouve;
}

/** « 483,06 », « 4 480 » : écrit à la française, espaces simples (le rendu les rend insécables). */
const nombre = (v: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
    .format(v)
    .replace(/[\u202f\u00a0]/g, ' ');

/** Les séries lues sur le site, une par case, dans l'ordre des cases. */
export interface SeriesDuBrief {
  brvm: PointDeCours[] | null;
  boan: PointDeCours[] | null;
  sp500: PointDeCours[] | null;
  dollar: PointDeCours[] | null;
  /** L'or en FCFA le gramme, converti avec le dollar du jour. */
  or: PointDeCours[] | null;
  /** Le baril de Brent, en dollars. */
  brent: PointDeCours[] | null;
  /** D'où vient le cours du dollar ce jour-là. */
  sourceDollar: 'BCEAO' | 'BCE' | null;
}

export interface MarchesDuBrief {
  /** AAAA-MM-JJ : le jour des clôtures. */
  date: string;
  /** Le même, en lettres : « vendredi 11 décembre ». */
  jour: string;
  /** Le jour attendu pour ce départ quand ses clôtures ne sont pas encore connues, en lettres. */
  attendue: string | null;
  tuiles: BriefTuile[];
  /** La ligne en petit sous les cases : date des clôtures et sources. */
  note: string;
  /** Les cases restées vides, faute de cours fiable. */
  manquants: string[];
  /** Les cases sans variation, faute de clôture une semaine plus tôt. */
  sansVariation: string[];
}

const CASES = [
  { cle: 'brvm', decimales: 2, dit: 'la BRVM', source: 'BRVM' },
  { cle: 'boan', decimales: 0, dit: 'BOA Niger', source: 'BRVM' },
  { cle: 'sp500', decimales: 2, dit: 'le S&P 500', source: 'S&P Dow Jones Indices' },
  { cle: 'dollar', decimales: 2, dit: 'le dollar', source: null },
  { cle: 'or', decimales: 0, dit: 'l’or', source: 'COMEX' },
  { cle: 'brent', decimales: 2, dit: 'le pétrole', source: 'NYMEX' },
] as const;

/** Le calcul seul, sans lecture des sources : testé avec des séries d'exemple. */
export function calculerMarches(series: SeriesDuBrief, aujourdhui: Date, depart?: string | null): MarchesDuBrief {
  const { date, attendue } = jourDesClotures(aujourdhui, depart);
  const semaineAvant = decaler(date, -7);
  const bases = briefVide().marches.tuiles;
  const manquants: string[] = [];
  const sansVariation: string[] = [];
  const dates: Array<{ date: string; dit: string }> = [];
  const sources: string[] = [];

  const tuiles = CASES.map((c, i): BriefTuile => {
    const base = bases[i]!;
    const serie = series[c.cle];
    const fin = serie ? clotureAu(serie, date) : null;
    if (!fin) {
      manquants.push(base.nom);
      return { ...base, valeur: '', variation: null };
    }
    const debut = serie ? clotureAu(serie, semaineAvant) : null;
    if (!debut) sansVariation.push(base.nom);
    dates.push({ date: fin.date, dit: c.dit });
    const source = c.source ?? series.sourceDollar;
    if (source && !sources.includes(source)) sources.push(source);
    return {
      ...base,
      valeur: nombre(fin.valeur, c.decimales),
      variation: debut ? Math.round(((fin.valeur - debut.valeur) / debut.valeur) * 10_000) / 100 : null,
    };
  });

  return { date, jour: jourEnLettres(date), attendue: attendue && jourEnLettres(attendue), tuiles, note: noteDesMarches(dates, sources), manquants, sansVariation };
}

/** « BRVM, BCE et COMEX » : une liste à la française. */
const listeFr = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} et ${x.at(-1)}`);

/**
 * « Clôtures du vendredi 11 décembre et variation sur une semaine. Sources : BRVM et BCE. »
 * Une case close un autre jour (séance manquée) le dit entre parenthèses.
 */
export function noteDesMarches(dates: Array<{ date: string; dit: string }>, sources: string[]): string {
  if (!dates.length) return '';
  const compte = new Map<string, number>();
  for (const d of dates) compte.set(d.date, (compte.get(d.date) ?? 0) + 1);
  const principale = [...compte.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]![0];
  const autres = dates.filter((d) => d.date !== principale).map((d) => `${jourEnLettres(d.date)} pour ${d.dit}`);
  return `Clôtures du ${jourEnLettres(principale)}${autres.length ? ` (${autres.join(', ')})` : ''} et variation sur une semaine. Sources : ${listeFr(sources)}.`;
}

/** Lit les cours du site et calcule les cases ; une source en panne laisse sa case vide. */
export async function marchesDuBrief(depart: string | null = null, aujourdhui = new Date()): Promise<MarchesDuBrief> {
  const [cours, bourses] = await Promise.all([
    getCoursDuJour(aujourdhui).catch((e: unknown) => {
      console.error('[marches-brief] cours du jour', e instanceof Error ? e.message : e);
      return [];
    }),
    lireBoursesMonde(aujourdhui).catch((e: unknown) => {
      console.error('[marches-brief] Bourses du monde', e instanceof Error ? e.message : e);
      return [];
    }),
  ]);
  const serie = (cle: string) => cours.find((c) => c.cle === cle)?.serie ?? null;
  const dollar = cours.find((c) => c.cle === 'dollar');
  return calculerMarches(
    {
      brvm: serie('brvm'),
      boan: serie('boan'),
      sp500: bourses.find((b) => b.libelle === 'S&P 500')?.serie ?? null,
      dollar: dollar?.serie ?? null,
      or: serie('or'),
      brent: serie('brent'),
      sourceDollar: dollar ? (dollar.source === SOURCES.dollarBce ? 'BCE' : 'BCEAO') : null,
    },
    aujourdhui,
    depart,
  );
}
