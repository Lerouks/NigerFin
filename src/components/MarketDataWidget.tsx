import Link from 'next/link';
import { VariationDuJour } from '@/components/data/VariationDuJour';
import { MentionCours } from '@/components/finance/MentionCours';
import type { Cours } from '@/lib/cours-du-jour';
import { premierDuMois } from '@/lib/typographie-fr';

/** Ce que l'encadré affiche d'un cours : les chiffres de la page Finance, sans la courbe. */
export type CoursDeLEncadre = Pick<Cours, 'cle' | 'libelle' | 'valeur' | 'unite' | 'decimales' | 'date' | 'variation' | 'mention'>;

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

const dateLongue = (iso: string) =>
  premierDuMois(new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }));

const dateCourte = (iso: string) =>
  premierDuMois(new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }));

const CADRE = '@container overflow-hidden rounded-xl border border-black/6 bg-white';

function Entete({ date }: { date?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-black/5 px-5 py-4">
      <h3 className="text-[15px] font-semibold">Les cours du jour</h3>
      {date ? <p className="text-[12px] text-gray-500">{dateLongue(date)}</p> : null}
    </div>
  );
}

/** Ce qu'on voit pendant que le serveur lit les cours : le cadre et des barres fixes. */
export function MarketDataWidgetAttente() {
  return (
    <div className={CADRE} aria-hidden="true">
      <Entete />
      <div className="space-y-3 p-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center justify-between py-1.5">
            <div className="h-3 w-24 rounded-sm bg-gray-100" />
            <div className="h-3 w-16 rounded-sm bg-gray-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Encadré des cours de l'accueil et des articles.
 *
 * Il reçoit les cours lus par le serveur avec getCoursDuJour, la fonction de la
 * carte de la page Finance (02/12/2026). Il passait avant par /api/cours-du-jour,
 * dont la réponse avait ses propres délais de cache : le même jour, l'accueil
 * montrait l'or à 70 202 FCFA quand Finance disait 70 417. Désormais un seul
 * circuit, donc les mêmes chiffres au même moment, avec le même affichage des
 * hausses et des baisses (VariationDuJour) et la même date sous un cours plus
 * ancien que les autres.
 *
 * Sa largeur décide de sa forme : une colonne dans la marge d'un article, deux
 * puis quatre sur la pleine largeur de l'accueil. Quatre colonnes seulement à
 * partir de 1 024 px de cadre : en dessous, « BRVM Composite » passait sur deux
 * lignes à côté de « au 1er décembre ».
 */
export function MarketDataWidget({ cours }: { cours: CoursDeLEncadre[] }) {
  // Comme sur la page Finance : rien plutôt qu'un cadre vide ou l'euro seul.
  if (cours.length < 2) return null;

  const plusRecente = cours
    .map((c) => c.date)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1);

  return (
    <div className={CADRE}>
      <Entete date={plusRecente} />

      <ul className="grid grid-cols-1 gap-x-8 px-5 pb-1 pt-1 @xl:grid-cols-2 @5xl:grid-cols-4">
        {cours.map((c) => (
          <li key={c.cle} className="flex items-center justify-between gap-3 border-b border-black/6 py-2.5">
            <span className="min-w-0 text-[13px] font-medium">{c.libelle}</span>
            <span className="shrink-0 text-right">
              <span className="block whitespace-nowrap text-[13px] font-medium tabular-nums">
                {nombre(c.valeur, c.decimales)}
                <span className="ml-1 text-[12px] font-normal text-gray-500">{c.unite}</span>
              </span>
              <VariationDuJour variation={c.variation} mention={c.mention} className="block text-[12px]" />
              {c.date && plusRecente && c.date < plusRecente ? (
                <span className="block text-[12px] text-gray-400">au {dateCourte(c.date)}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>

      <div className="border-t border-black/5 bg-background px-5 py-3.5 text-[12px] leading-snug text-gray-500">
        <p>
          <MentionCours />
        </p>
        <p className="mt-2">
          <Link href="/bourse#cours-du-jour" className="-my-[5px] inline-block py-[5px] font-semibold text-[#111] underline-offset-4 hover:underline">
            Tous les cours et leurs sources
          </Link>
        </p>
      </div>
    </div>
  );
}
