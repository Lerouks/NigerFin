'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';
import { ChampNombre, afficher, nettoyer } from '../ChampNombre';
import { brute, indexProche, uniteDe, voisin, type Echelle } from './echelles';

/**
 * La molette des simulateurs (choix du propriétaire du 05/12/2026, « B · Molette » :
 * « jouer avec les chiffres rapidement » sans taper au clavier, la même façon
 * de faire sur tous les simulateurs).
 *
 * - La valeur en grand, avec son unité. C'est un vrai champ : un toucher ouvre
 *   le clavier du téléphone pour taper un chiffre précis.
 * - Dessous, une règle graduée qui défile sous une aiguille fixe. Le défilement
 *   natif du téléphone (élan, arrêt net sur une graduation) donne la sensation
 *   d'une molette. À la souris on la tire ; au clavier, les flèches la font
 *   tourner d'un cran (Maj : dix crans).
 * - Pour une durée, des raccourcis en un toucher.
 *
 * Le simulateur reçoit la même chaîne brute qu'avant : ses calculs ne bougent
 * pas. Mise au point après deux relectures (design et téléphone) le 05/12/2026.
 */

export interface ChampMoletteProps {
  id: string;
  libelle: string;
  /** Le libellé n'est lu que par les lecteurs d'écran : la carte le porte déjà en titre. */
  libelleCache?: boolean;
  /** Une précision sous le libellé (« Adultes et enfants à charge. »). */
  aide?: string;
  echelle: Echelle;
  /** Chaîne brute, comme avant : chiffres, et un point pour les décimales. */
  valeur: string;
  surChange: (brute: string) => void;
  /** Montré en gris quand le champ est vidé ; la règle se place alors sur lui. */
  placeholder?: string;
}

/** La valeur lue, ou null quand le champ est vide. */
function lire(valeur: string): number | null {
  if (valeur.trim() === '') return null;
  const v = Number(valeur);
  return Number.isFinite(v) ? v : null;
}

/** La valeur du texte gris, sur laquelle la règle se place quand le champ est vide. */
function lireExemple(placeholder: string | undefined, echelle: Echelle): number | null {
  if (!placeholder) return null;
  return lire(nettoyer(placeholder, !!echelle.decimales));
}

/** Texte lu par un lecteur d'écran : « 5 000 000 FCFA ». */
function texteValeur(echelle: Echelle, valeur: string): string {
  const v = lire(valeur);
  if (v === null) return 'vide';
  return `${afficher(valeur, !!echelle.decimales, !!echelle.milliers)} ${uniteDe(echelle, v)}`;
}

/** Flèches du clavier : un cran, dix avec Maj ou les touches de page. */
function toucheClavier(e: KeyboardEvent, echelle: Echelle, valeur: string, surChange: (b: string) => void, horizontal: boolean) {
  const crans = e.shiftKey ? 10 : 1;
  const v = lire(valeur);
  let cible: number | null = null;
  if (e.key === 'ArrowUp' || (horizontal && e.key === 'ArrowRight')) cible = voisin(echelle.valeurs, v, 1, crans);
  else if (e.key === 'ArrowDown' || (horizontal && e.key === 'ArrowLeft')) cible = voisin(echelle.valeurs, v, -1, crans);
  else if (e.key === 'PageUp') cible = voisin(echelle.valeurs, v, 1, 10);
  else if (e.key === 'PageDown') cible = voisin(echelle.valeurs, v, -1, 10);
  else if (horizontal && e.key === 'Home') cible = echelle.valeurs[0]!;
  else if (horizontal && e.key === 'End') cible = echelle.valeurs[echelle.valeurs.length - 1]!;
  if (cible === null) return;
  e.preventDefault();
  const nouvelle = brute(cible, echelle);
  if (nouvelle !== valeur) surChange(nouvelle);
}

/** À l'entrée dans le champ, tout son texte est choisi : on retape une valeur sans rien effacer. */
function toutSelectionner(e: FocusEvent) {
  const champ = e.target;
  if (!(champ instanceof HTMLInputElement)) return;
  window.setTimeout(() => {
    if (document.activeElement === champ) champ.select();
  }, 0);
}

/* ─────────────────────────── La valeur et son unité ─────────────────────────── */

const ECART_UNITE = 6;

/**
 * La valeur centrée, l'unité à 6 px du dernier chiffre quelle que soit la
 * longueur du nombre. Le champ couvre toute la zone : un toucher n'importe où
 * l'ouvre, et comme le geste est celui de la personne, le clavier du téléphone
 * apparaît. Un calque sans clic, qui recopie le texte en invisible, place
 * l'unité. 26 px avec « ! » : la règle des 16 px des champs sur téléphone
 * (globals.css) ne doit pas la réduire.
 */
function ValeurCentree({ id, echelle, valeur, surChange, placeholder, decrit }: ChampMoletteProps & { decrit?: string }) {
  const unite = useRef<HTMLSpanElement>(null);
  const [largeurUnite, setLargeurUnite] = useState(0);
  useLayoutEffect(() => {
    const el = unite.current;
    if (!el) return;
    const regler = () => setLargeurUnite(el.offsetWidth);
    regler();
    const obs = new ResizeObserver(regler);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const affiche = afficher(valeur, !!echelle.decimales, !!echelle.milliers);
  const pourUnite = lire(valeur) ?? lireExemple(placeholder, echelle) ?? 0;
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <ChampNombre
        id={id}
        valeur={valeur}
        surChange={surChange}
        placeholder={placeholder}
        decimales={echelle.decimales}
        milliers={echelle.milliers}
        aria-describedby={decrit}
        className="h-full w-full min-w-0 cursor-text bg-transparent text-center text-[26px]! font-bold tabular-nums text-[#111] outline-none placeholder:text-gray-300 focus-visible:outline-none"
        style={{ paddingRight: largeurUnite + ECART_UNITE }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center" style={{ gap: ECART_UNITE }}>
        <span className="invisible whitespace-pre text-[26px] font-bold tabular-nums">{affiche || placeholder || ''}</span>
        <span ref={unite} className="shrink-0 text-[15px] font-semibold text-[#111]">
          {uniteDe(echelle, pourUnite)}
        </span>
      </div>
    </div>
  );
}

/* ──────────────────────────────── La règle ──────────────────────────────── */

/**
 * Un défilement n'est celui de la personne que s'il suit de moins de 250 ms un
 * signe de sa main (doigt, souris, pavé tactile) ou un défilement qui en suivait
 * un (l'élan). Ceux que lance le code pour rejoindre une valeur tapée ou un
 * raccourci ne touchent donc jamais à la valeur (« 9,37 » tapé vite restait
 * sinon sur 9,3). La molette de la souris fait défiler la page, pas la règle.
 */
function Regle({ id, echelle, valeur, surChange, placeholder, boite, decrit }: ChampMoletteProps & { boite: RefObject<HTMLDivElement | null>; decrit?: string }) {
  const [marge, setMarge] = useState(0);
  const pas = echelle.pas;
  const n = echelle.valeurs.length;
  const v = lire(valeur);
  const position = v ?? lireExemple(placeholder, echelle);
  const index = position === null ? 0 : indexProche(echelle.valeurs, position);
  const indexCourant = useRef(index);
  useLayoutEffect(() => {
    indexCourant.current = index;
  }, [index]);
  const main = useRef(0);
  const image = useRef(0);
  const glisse = useRef<{ x: number; gauche: number } | null>(null);
  const premier = useRef(true);

  useLayoutEffect(() => {
    const el = boite.current;
    if (!el) return;
    const regler = () => setMarge(Math.max(0, el.clientWidth / 2 - pas / 2));
    regler();
    const obs = new ResizeObserver(regler);
    obs.observe(el);
    return () => obs.disconnect();
  }, [boite, pas]);

  // Une valeur venue d'ailleurs (raccourci, clavier, chiffre tapé) : la règle tourne jusqu'à elle.
  useEffect(() => {
    const el = boite.current;
    if (!el || marge === 0) return;
    if (performance.now() - main.current < 300 || glisse.current) return;
    if (Math.round(el.scrollLeft / pas) === index) {
      premier.current = false;
      return;
    }
    el.scrollTo({ left: index * pas, behavior: premier.current ? 'auto' : 'smooth' });
    premier.current = false;
  }, [index, marge, boite, pas]);

  const defiler = () => {
    const el = boite.current;
    if (!el) return;
    const maintenant = performance.now();
    if (maintenant - main.current > 250) return;
    main.current = maintenant;
    if (image.current) return;
    image.current = window.requestAnimationFrame(() => {
      image.current = 0;
      const i = Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / pas)));
      if (i !== indexCourant.current) {
        indexCourant.current = i;
        surChange(brute(echelle.valeurs[i]!, echelle));
      }
    });
  };

  const prendreMain = () => {
    main.current = performance.now();
  };

  return (
    // L'anneau du focus est porté par ce cadre : sur la règle, le fondu des bords le rognait.
    <div className="relative -mx-1 mt-1 rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#111]">
      <div
        ref={boite}
        role="slider"
        tabIndex={0}
        aria-labelledby={`${id}-libelle`}
        aria-describedby={decrit}
        aria-valuemin={echelle.valeurs[0]}
        aria-valuemax={echelle.valeurs[n - 1]}
        aria-valuenow={v ?? undefined}
        aria-valuetext={texteValeur(echelle, valeur)}
        onScroll={defiler}
        onTouchStart={prendreMain}
        onTouchMove={prendreMain}
        onWheel={prendreMain}
        onKeyDown={(e) => toucheClavier(e, echelle, valeur, surChange, true)}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          const el = e.currentTarget;
          prendreMain();
          glisse.current = { x: e.clientX, gauche: el.scrollLeft };
          el.setPointerCapture(e.pointerId);
          el.style.scrollSnapType = 'none';
        }}
        onPointerMove={(e) => {
          if (!glisse.current) return;
          prendreMain();
          e.currentTarget.scrollLeft = glisse.current.gauche - (e.clientX - glisse.current.x);
        }}
        onPointerUp={(e) => {
          if (!glisse.current) return;
          const el = e.currentTarget;
          glisse.current = null;
          prendreMain();
          el.style.scrollSnapType = '';
          el.scrollTo({ left: Math.round(el.scrollLeft / pas) * pas, behavior: 'smooth' });
        }}
        className="snap-x snap-mandatory overflow-x-auto overscroll-x-contain outline-none focus-visible:outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none [mask-image:linear-gradient(to_right,transparent,transparent_5%,#000_24%,#000_76%,transparent_95%,transparent)]"
      >
        <div aria-hidden="true" className="flex w-max items-start pt-1.5 pb-1">
          <div className="shrink-0" style={{ width: marge }} />
          {echelle.valeurs.map((graduee) => {
            const repere = echelle.reperes.includes(graduee);
            return (
              <div key={graduee} className="relative flex h-[48px] shrink-0 snap-center justify-center" style={{ width: pas }}>
                <span className={`w-px rounded-full ${repere ? 'h-[18px] bg-[#111]' : 'mt-[5px] h-[9px] bg-black/25'}`} />
                {repere ? (
                  <span className="absolute top-[24px] left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] tabular-nums text-gray-500">
                    {echelle.repere(graduee)}
                  </span>
                ) : null}
              </div>
            );
          })}
          <div className="shrink-0" style={{ width: marge }} />
        </div>
      </div>
      {/* L'aiguille, fixe au milieu. */}
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-[28px] w-[3px] -translate-x-1/2 rounded-full bg-[#111]" />
    </div>
  );
}

/* ─────────────────────────────── Raccourcis ─────────────────────────────── */

function Raccourcis({ echelle, valeur, surChange }: Pick<ChampMoletteProps, 'echelle' | 'valeur' | 'surChange'>) {
  const liste = echelle.raccourcis ?? [];
  if (liste.length === 0) return null;
  const etiquette = (r: number) => `${r.toLocaleString('fr-FR')} ${uniteDe(echelle, r)}`;
  const plusLong = Math.max(...liste.map((r) => etiquette(r).length));
  // Quatre colonnes seulement si la carte laisse à chaque étiquette sa place avec
  // 8 px de marge de chaque côté ; sinon deux rangées de deux. La règle suit la
  // largeur de la carte, pas celle de l'écran.
  const colonnes = plusLong <= 7 ? '@[18.5rem]:grid-cols-4' : '@[26rem]:grid-cols-4';
  const v = lire(valeur);
  return (
    <div className="@container mt-3">
      <div className={`grid grid-cols-2 gap-1.5 ${colonnes}`}>
        {liste.map((r) => {
          const choisi = v !== null && Math.abs(v - r) < 1e-9;
          return (
            <button
              key={r}
              type="button"
              aria-pressed={choisi}
              onClick={() => surChange(brute(r, echelle))}
              className={`h-11 rounded-lg border px-2 text-[14px] font-medium tabular-nums whitespace-nowrap transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111] ${
                choisi ? 'border-[#111] bg-[#111] text-white' : 'border-black/[0.08] bg-white text-[#111] hover:border-black/30'
              }`}
            >
              {etiquette(r)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────────────────────── Le champ ──────────────────────────────── */

export function ChampMolette(props: ChampMoletteProps) {
  const { id, libelle, libelleCache = false, aide, echelle, valeur, surChange } = props;
  const regle = useRef<HTMLDivElement>(null);
  // La valeur d'avant la saisie, rendue par Échap.
  const avant = useRef(valeur);
  const decrit = aide ? `${id}-aide` : undefined;
  return (
    <div>
      <label
        id={`${id}-libelle`}
        htmlFor={id}
        className={libelleCache ? 'sr-only' : 'block text-center text-[13px] font-medium text-gray-700'}
      >
        {libelle}
      </label>
      {aide ? (
        <p id={decrit} className="mt-0.5 text-center text-[12px] text-gray-600">
          {aide}
        </p>
      ) : null}
      {/* Le chiffre est un vrai champ, toujours là : un toucher ouvre le clavier du téléphone. */}
      <div
        className="mx-auto mt-1 flex h-12 max-w-[20rem] rounded-lg transition-colors hover:bg-black/[0.03] has-[input:focus]:bg-[#f4f4f3] has-[input:focus]:ring-2 has-[input:focus]:ring-[#111]"
        onFocus={(e) => {
          avant.current = valeur;
          toutSelectionner(e);
        }}
        onKeyDown={(e) => {
          const champ = e.target as HTMLInputElement;
          if (e.key === 'Enter') {
            e.preventDefault();
            champ.blur();
            regle.current?.focus();
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            if (avant.current !== valeur) surChange(avant.current);
            champ.blur();
            return;
          }
          toucheClavier(e, echelle, valeur, surChange, false);
        }}
      >
        <ValeurCentree {...props} decrit={decrit} />
      </div>
      <Regle {...props} boite={regle} decrit={decrit} />
      <Raccourcis echelle={echelle} valeur={valeur} surChange={surChange} />
    </div>
  );
}
