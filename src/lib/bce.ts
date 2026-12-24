import { unstable_cache } from 'next/cache';
import type { CoursBceao } from '@/lib/bceao';

/**
 * Les cours de référence de la Banque centrale européenne, lus chez
 * Frankfurter (sans clé), qui les reprend chaque jour ouvré en fin
 * d'après-midi, heure de Francfort.
 *
 * Convertis en FCFA par la parité fixe, ce sont les chiffres de la BCEAO :
 * vérifié le 03/12/2026 sur le 1er décembre (dollar 601,41, yuan 90,24,
 * livre 785,17, 100 yens 376,19 des deux côtés). La BCEAO les publie environ
 * deux jours plus tard ; le site prend donc le plus récent des deux (décision
 * du propriétaire, 03/12/2026), et dit lequel il affiche.
 */

export const PARITE_EURO_FCFA = 655.957;
export const PAGE_COURS_BCE =
  'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.fr.html';

const DELAI_MS = 8000;
const JOUR_MS = 86_400_000;

/** Code de la devise à la BCE, et son nom tel que l'écrit la BCEAO : les deux sources se lisent alors de la même façon. */
const DEVISES_BCE: Record<string, string> = {
  USD: 'Dollar us',
  CNY: 'Yuan chinois',
  GBP: 'Livre sterling',
  JPY: 'Yen japonais',
};

/**
 * Taux de la BCE (unités de devise pour un euro), jour par jour, en FCFA pour
 * une unité de devise, du plus ancien au plus récent.
 */
export function coursBceEnFcfa(taux: Record<string, Record<string, number | undefined>>): CoursBceao[] {
  return Object.entries(taux)
    .map(([date, t]) => {
      const devises: Record<string, number> = {};
      for (const [code, nom] of Object.entries(DEVISES_BCE)) {
        const valeur = t[code];
        if (typeof valeur === 'number' && Number.isFinite(valeur) && valeur > 0) devises[nom] = PARITE_EURO_FCFA / valeur;
      }
      return { date, devises };
    })
    .filter((jour) => Object.keys(jour.devises).length > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Les cours de la BCE des 45 derniers jours ; une erreur n'est jamais mise en cache. */
export const coursBce = unstable_cache(
  async (): Promise<CoursBceao[]> => {
    const debut = new Date(Date.now() - 45 * JOUR_MS).toISOString().slice(0, 10);
    const reponse = await fetch(
      `https://api.frankfurter.dev/v1/${debut}..?base=EUR&symbols=${Object.keys(DEVISES_BCE).join(',')}`,
      { signal: AbortSignal.timeout(DELAI_MS), cache: 'no-store' },
    );
    if (!reponse.ok) throw new Error(`BCE : réponse ${reponse.status}`);
    const json = (await reponse.json()) as { rates?: Record<string, Record<string, number>> };
    const jours = coursBceEnFcfa(json.rates ?? {});
    if (jours.length < 2) throw new Error('BCE : série trop courte');
    return jours;
  },
  ['cours-bce-v1'],
  { revalidate: 3600, tags: ['cours-du-jour'] },
);

export type SourceDevises = 'bceao' | 'bce';

/**
 * Le plus récent des deux : la BCE quand elle a au moins un jour d'avance,
 * la BCEAO sinon (à date égale, c'est elle, la banque centrale du franc CFA).
 * Null quand aucune ne répond.
 */
export function coursLesPlusRecents(
  bceao: CoursBceao[],
  bce: CoursBceao[],
): { jours: CoursBceao[]; source: SourceDevises } | null {
  const dateBceao = bceao.at(-1)?.date;
  const dateBce = bce.at(-1)?.date;
  if (dateBce && (!dateBceao || dateBce > dateBceao)) return { jours: bce, source: 'bce' };
  if (dateBceao) return { jours: bceao, source: 'bceao' };
  return null;
}
