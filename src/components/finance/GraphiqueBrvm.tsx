'use client';

import { useState } from 'react';
import { VariationDuJour } from '@/components/data/VariationDuJour';
import {
  COULEUR_BAISSE,
  COULEUR_HAUSSE,
  PERIODES,
  dateCourteFr,
  decimalesDesGraduations,
  ecrireNombre,
  graduations,
  jourMoisFr,
  morceauxSansTrou,
  periodeCouverte,
  pointsDeLaPeriode,
  variationSurLaPeriode,
  type ClePeriode,
} from '@/lib/bourse';
import type { PointDeCours } from '@/lib/cours-du-jour';

/**
 * La BRVM Composite en tête de la carte « La BRVM » de la page Bourse
 * (maquette « S1 · Tableau de bord », choisie par le propriétaire le 04/12/2026) : sa
 * valeur, sa variation sur la séance et sur la période choisie, et le grand
 * graphique. Le graphique se dessine avec les séances que le site relève chaque
 * soir depuis le 26 août 2026 (la BRVM ne publie pas d'historique) : un bouton
 * n'apparaît que lorsque l'historique couvre sa période (« 1 an » vers la fin
 * d'août 2027) ; grisé, il restait des mois sans réagir (audit du 04/12/2026).
 * Un relevé manquant de plus de cinq jours se dessine en pointillé, sans aplat :
 * le graphique ne prétend pas savoir ce qui s'est passé entre deux relevés.
 *
 * Version « C · en couleur », choisie par le propriétaire le 04/12/2026 : la courbe est
 * verte quand la période monte et rouge quand elle baisse, et la dernière
 * valeur se lit au bout de la courbe, sur l'axe, au lieu du grand chiffre qui
 * répétait la tuile du bandeau.
 *
 * Le tracé s'étire à la largeur de la carte, mais les textes (graduations,
 * dates) et le point final restent en HTML : ils gardent leur taille sur tous
 * les écrans, et le serveur dessine la même chose que le navigateur.
 */

/** Hauteur du graphique, dates comprises. */
const HAUTEUR = 260;

/** La place des graduations à droite : juste ce qu'il faut pour la plus longue, ou pour l'étiquette de la dernière valeur. */
const margeDroite = (etiquettes: string[], derniere: string) =>
  Math.max(Math.ceil(16 + 7.2 * Math.max(...etiquettes.map((e) => e.length))), Math.ceil(22 + 7.4 * derniere.length));

/** La hauteur du tracé en pixels (le graphique moins sa marge du haut et la ligne des dates). */
const HAUTEUR_TRACE = 226;

const X = (n: number) => (n * 10).toFixed(1);

function Graphique({ points, description, couleur }: { points: PointDeCours[]; description: string; couleur: string }) {
  if (points.length < 2) return null;
  const valeurs = points.map((p) => p.valeur);
  const echelle = graduations(Math.min(...valeurs), Math.max(...valeurs));
  const bas = echelle[0]!;
  const haut = echelle.at(-1)!;
  const etiquettes = echelle.map((v) => ecrireNombre(v, decimalesDesGraduations(echelle)));
  const derniere = ecrireNombre(points.at(-1)!.valeur, 2);
  const MARGE_DROITE = margeDroite(etiquettes, derniere);
  const t0 = Date.parse(points[0]!.date);
  const t1 = Date.parse(points.at(-1)!.date);
  // En pour cent de la zone du tracé.
  const x = (date: string) => ((Date.parse(date) - t0) / (t1 - t0 || 1)) * 100;
  const y = (v: number) => (haut === bas ? 50 : (1 - (v - bas) / (haut - bas)) * 100);
  // Chaque morceau sans trou a son trait, sans aplat (découpé par les trous, il
  // dessinait des colonnes grises) ; un point seul entre deux trous se marque
  // d'un trait minuscule, que l'extrémité ronde rend en point.
  const morceaux = morceauxSansTrou(points);
  const trace = morceaux
    .map((m) =>
      m.length === 1
        ? `M${X(x(m[0]!.date))} ${X(y(m[0]!.valeur))} l0.01 0`
        : m.map((p, i) => `${i ? 'L' : 'M'}${X(x(p.date))} ${X(y(p.valeur))}`).join(' '),
    )
    .join(' ');
  const trous = morceaux
    .slice(1)
    .map((m, i) => {
      const avant = morceaux[i]!.at(-1)!;
      return `M${X(x(avant.date))} ${X(y(avant.valeur))} L${X(x(m[0]!.date))} ${X(y(m[0]!.valeur))}`;
    })
    .join(' ');
  const dates = [0, 1, 2, 3, 4].map((i) => new Date(t0 + ((t1 - t0) * i) / 4).toISOString().slice(0, 10));
  const dernier = points.at(-1)!;

  return (
    <div className="@container mt-3.5" role="img" aria-label={description}>
      <div className="relative" style={{ height: HAUTEUR }}>
        <div className="absolute left-0 top-2 bottom-[26px]" style={{ right: MARGE_DROITE }}>
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
            {echelle.map((v, i) => (
              <line
                key={v}
                x1="0"
                x2="1000"
                y1={(y(v) * 10).toFixed(1)}
                y2={(y(v) * 10).toFixed(1)}
                stroke={i === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.07)'}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {trous ? (
              <path d={trous} fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="2 4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ) : null}
            <path
              d={trace}
              fill="none"
              stroke={couleur}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {echelle.map((v, i) => (
            <span
              key={v}
              aria-hidden="true"
              // Une graduation trop près de l'étiquette de la dernière valeur s'efface derrière elle.
              className={`absolute left-full ml-2.5 -translate-y-1/2 whitespace-nowrap text-[12px] leading-none tabular-nums text-gray-500 ${
                Math.abs(y(v) - y(dernier.valeur)) * (HAUTEUR_TRACE / 100) < 15 ? 'invisible' : ''
              }`}
              style={{ top: `${y(v)}%` }}
            >
              {etiquettes[i]}
            </span>
          ))}
          <span
            aria-hidden="true"
            className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
            style={{ left: '100%', top: `${y(dernier.valeur)}%`, backgroundColor: couleur }}
          />
          {/* La dernière valeur au bout de la courbe, sur l'axe : le grand chiffre en tête de carte répétait la tuile du bandeau. */}
          <span
            aria-hidden="true"
            className="absolute left-full ml-2 -translate-y-1/2 whitespace-nowrap rounded bg-[#111] px-1.5 py-[3px] text-[12px] font-semibold leading-none tabular-nums text-white"
            style={{ top: `${y(dernier.valeur)}%` }}
          >
            {derniere}
          </span>
        </div>
        {/* Cinq dates sur ordinateur, trois sur téléphone. */}
        <div aria-hidden="true" className="absolute bottom-0 left-0 h-[14px] text-[12px] leading-none text-gray-500" style={{ right: MARGE_DROITE }}>
          {dates.map((d, i) => (
            <span
              key={i}
              className={`absolute bottom-0 whitespace-nowrap ${i === 0 ? '' : i === 4 ? '-translate-x-full' : '-translate-x-1/2'} ${
                i % 2 === 1 ? 'hidden @min-[500px]:block' : ''
              }`}
              style={{ left: `${i * 25}%` }}
            >
              {dateCourteFr(d)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GraphiqueBrvm({
  serie,
  valeur,
  variationSeance,
}: {
  /** Toutes les séances relevées, de la plus ancienne à la plus récente. */
  serie: PointDeCours[];
  /** La clôture de la dernière séance. */
  valeur: number;
  /** La variation de la dernière séance, telle que la BRVM la publie. */
  variationSeance: number | null;
}) {
  const couvertes = PERIODES.filter((p) => periodeCouverte(serie, p.jours)).map((p) => p.cle);
  const [choix, setChoix] = useState<ClePeriode | null>(
    couvertes.includes('trimestre') ? 'trimestre' : (couvertes.at(-1) ?? null),
  );
  const periode = PERIODES.find((p) => p.cle === choix) ?? null;
  const points = periode ? pointsDeLaPeriode(serie, periode.jours) : serie;
  const variation = periode ? variationSurLaPeriode(points) : null;
  const premier = points[0];
  const description =
    premier && points.length > 1
      ? `BRVM Composite ${periode ? periode.texte : 'depuis le début du relevé'} : de ${ecrireNombre(premier.valeur, 2)} points le ${jourMoisFr(premier.date)} à ${ecrireNombre(valeur, 2)} points le ${jourMoisFr(points.at(-1)!.date)}`
      : 'BRVM Composite';

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-[#111]">BRVM Composite</p>
          {/* Ce qu'est l'indice, en une ligne (validé par le propriétaire le 04/12/2026). Sur un téléphone de 320 px, elle passe
              sur deux lignes : « de la BRVM » et « en un chiffre » restent soudés, jamais « de » en bout de ligne. */}
          <p className="text-balance text-[13px] text-gray-500">{'toutes les actions de\u00a0la\u00a0BRVM en\u00a0un\u00a0chiffre'}</p>
          <p className="mt-1 text-[14px]">
            <span className="whitespace-nowrap">
              <VariationDuJour variation={variationSeance} />
              <span className="text-[13px] text-gray-500">{` sur la séance${variation !== null ? ',' : ''}`}</span>
            </span>
            {variation !== null && periode ? (
              <>
                {' '}
                <span className="whitespace-nowrap">
                  <VariationDuJour variation={variation} />
                  <span className="text-[13px] text-gray-500">{` ${periode.texte}`}</span>
                </span>
              </>
            ) : null}
          </p>
        </div>
        {couvertes.length > 1 ? (
          <div role="group" aria-label="Période du graphique" className="inline-flex gap-1 rounded-lg bg-black/[0.045] p-[3px]">
            {PERIODES.filter((p) => couvertes.includes(p.cle)).map((p) => {
              const actif = p.cle === choix;
              return (
                <button
                  key={p.cle}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => setChoix(p.cle)}
                  // La zone à toucher dépasse de 6 px en haut et en bas : 44 px sous le doigt, 32 px à l'œil.
                  // La période choisie en noir plein : blanc sur gris clair, elle se distinguait à peine (1,1:1).
                  className={`relative inline-flex min-h-[32px] items-center rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5 ${
                    actif ? 'bg-[#111] text-white' : 'text-gray-600 hover:text-[#111]'
                  }`}
                >
                  {p.libelle}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <Graphique
        points={points}
        description={description}
        couleur={variation === null || variation === 0 ? '#111' : variation > 0 ? COULEUR_HAUSSE : COULEUR_BAISSE}
      />
    </div>
  );
}
