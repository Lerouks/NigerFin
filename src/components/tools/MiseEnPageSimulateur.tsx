'use client';

import { useRef, type ReactNode } from 'react';
import { pourcentFr } from './format';
import { BarreResultat } from './molette/BarreResultat';

/**
 * Présentation « Côte à côte » des simulateurs, choisie par le propriétaire le
 * 30/11/2026 sur planche (version B, contre l'actuelle et « Le relevé »).
 *
 * - Ordinateur : le formulaire à gauche, le résultat à droite ; pour un long
 *   formulaire, le résultat reste visible pendant qu'on fait défiler.
 * - Téléphone : le formulaire, puis le bloc noir juste en dessous.
 * - Un seul bloc noir réunit le rappel des données, le chiffre principal, les
 *   chiffres secondaires et une barre de répartition : il se partage seul en
 *   capture. Les blocs qui répétaient ces chiffres (cartes, demi-anneau,
 *   tableau « Résumé ») ont disparu.
 *
 * Aucune logique de calcul ici : chaque simulateur garde ses formules et ses
 * textes, il ne fait que ranger son affichage dans ces cases.
 */
export function MiseEnPageSimulateur({
  formulaire,
  resultat,
  vide,
  suite,
  long = false,
  barre,
}: {
  formulaire: ReactNode;
  /** Le bloc noir, ou null tant que rien n'est saisi. */
  resultat: ReactNode | null;
  /** Ce qui s'affiche à la place du résultat tant que rien n'est saisi. */
  vide: ReactNode;
  /** Le reste (courbe, analyse, détail, PDF), sous les deux colonnes. */
  suite?: ReactNode;
  /** Formulaire long : le résultat suit le défilement sur ordinateur. */
  long?: boolean;
  /**
   * Le chiffre principal rappelé en bas de l'écran sur téléphone tant que le
   * bloc noir est plus bas (molette du 05/12/2026) ; null tant que rien n'est calculé.
   */
  barre?: { libelle: string; valeur: ReactNode } | null;
}) {
  const bloc = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-6 lg:space-y-8">
      <div
        className={`grid gap-6 lg:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ${long ? 'items-start' : ''}`}
      >
        <div className="min-w-0 space-y-6">{formulaire}</div>
        <div ref={bloc} className={`min-w-0 ${long ? 'lg:sticky lg:top-[136px]' : ''}`}>{resultat ?? vide}</div>
      </div>
      {resultat && suite ? <div className="space-y-6">{suite}</div> : null}
      {barre !== undefined ? <BarreResultat cible={bloc} libelle={barre?.libelle ?? ''} valeur={resultat && barre ? barre.valeur : null} /> : null}
    </div>
  );
}

/** Un montant et son unité ne se séparent jamais ; l'unité, plus petite. */
export function Montant({ valeur, unite = 'FCFA', className = '' }: { valeur: ReactNode; unite?: string; className?: string }) {
  return (
    <span className={`tabular-nums whitespace-nowrap ${className}`}>
      {valeur}
      {unite ? <span className="text-[max(12px,0.55em)] font-semibold ml-[0.25em]">{unite}</span> : null}
    </span>
  );
}

export interface ChiffreSecondaire {
  libelle: string;
  valeur: ReactNode;
}

export interface PartRepartition {
  libelle: string;
  valeur: number;
}

// Sur fond noir, du plus clair au plus sombre : chaque part porte aussi son nom
// et sa valeur dans la légende (charte NFI, ni couleur ni doré).
const TEINTES_PARTS = ['#ffffff', '#c4c7cc', '#8a8e95', '#5f6368'];

export function BarreRepartition({ parts }: { parts: PartRepartition[] }) {
  const total = parts.reduce((somme, p) => somme + Math.max(p.valeur, 0), 0);
  if (total <= 0) return null;
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 rounded-full overflow-hidden bg-white/15" aria-hidden="true">
        {parts.map((p, i) => (
          <div
            key={p.libelle}
            style={{ width: `${(Math.max(p.valeur, 0) / total) * 100}%`, background: TEINTES_PARTS[i % TEINTES_PARTS.length] }}
          />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-white/70">
        {parts.map((p, i) => (
          <span key={p.libelle} className="inline-flex items-center gap-2 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: TEINTES_PARTS[i % TEINTES_PARTS.length] }} />
            {p.libelle} {pourcentFr((Math.max(p.valeur, 0) / total) * 100, 1)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BlocResultat({
  rappel,
  libelle,
  valeur,
  secondaires = [],
  parts,
}: {
  /** Rappel des données saisies, pour une capture qui se suffit à elle-même. */
  rappel?: ReactNode;
  libelle: string;
  /** Le chiffre principal, déjà mis en forme (souvent un <Montant />). */
  valeur: ReactNode;
  secondaires?: ChiffreSecondaire[];
  parts?: PartRepartition[];
}) {
  return (
    <div className="bg-[#111] text-white rounded-xl p-5 sm:p-7 flex flex-col h-full" role="status" aria-live="polite">
      {rappel ? <p className="text-[13px] text-white/70">{rappel}</p> : null}
      <p className={`${rappel ? 'mt-4' : ''} text-[13px] text-white/70`}>{libelle}</p>
      <p className="mt-1 text-[30px] min-[360px]:text-[34px] sm:text-[40px] leading-none font-bold">{valeur}</p>
      {secondaires.length > 0 ? (
        <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-1 min-[420px]:grid-cols-2 gap-4">
          {secondaires.map((s) => (
            <div key={s.libelle}>
              <p className="text-[13px] text-white/70">{s.libelle}</p>
              <p className="mt-0.5 text-[19px] font-semibold">{s.valeur}</p>
            </div>
          ))}
        </div>
      ) : null}
      {parts && parts.length > 0 ? (
        <div className="mt-6 lg:mt-auto lg:pt-6">
          <BarreRepartition parts={parts} />
        </div>
      ) : null}
    </div>
  );
}
