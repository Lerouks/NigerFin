'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { ESPACE_FINE } from './format';

/**
 * Champ de saisie d'un nombre pour les simulateurs (30/11/2026).
 *
 * Il AFFICHE la valeur à la française (« 5 000 000 », « 8,5 ») mais transmet
 * au simulateur la même chaîne brute qu'un champ « number » d'avant
 * (« 5000000 », « 8.5 ») : les calculs lisent toujours `Number(valeur)`, ils
 * ne changent pas. Clavier numérique sur téléphone ; 16 px pour que l'iPhone
 * et l'iPad ne zooment pas quand on touche le champ ; le curseur garde sa
 * place quand les espaces des milliers apparaissent.
 */
export const CLASSE_CHAMP =
  'w-full border border-black/8 px-4 py-3 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-black bg-background text-[16px] tabular-nums';

interface ChampNombreProps {
  id: string;
  /** Chaîne brute, comme avant : chiffres, et un point pour les décimales. */
  valeur: string;
  surChange: (brute: string) => void;
  placeholder?: string;
  /** Vrai pour un taux (8,5) : la virgule et le point sont acceptés. */
  decimales?: boolean;
  /** Vrai pour un montant : espaces entre les milliers. */
  milliers?: boolean;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

function grouper(chiffres: string): string {
  return chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE_FINE);
}

export function afficher(brute: string, decimales: boolean, milliers: boolean): string {
  if (!brute) return '';
  const [entier = '', fraction] = brute.split('.');
  const partieEntiere = milliers ? grouper(entier) : entier;
  if (!decimales || fraction === undefined) return partieEntiere;
  return `${partieEntiere},${fraction}`;
}

/** La chaîne brute transmise au simulateur, comme un champ « number » d'avant. */
export function nettoyer(saisie: string, decimales: boolean): string {
  if (!decimales) return saisie.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const s = saisie.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const i = s.indexOf(',');
  const entier = (i === -1 ? s : s.slice(0, i)).replace(/^0+(?=\d)/, '');
  return i === -1 ? entier : `${entier}.${s.slice(i + 1).replace(/,/g, '')}`;
}

/** Caractères qui comptent pour le curseur : les chiffres, et la virgule d'un taux. */
function estUtile(caractere: string, decimales: boolean): boolean {
  return decimales ? /[\d,.]/.test(caractere) : /\d/.test(caractere);
}

function utilesAvant(texte: string, position: number, decimales: boolean): number {
  return [...texte.slice(0, position)].filter((c) => estUtile(c, decimales)).length;
}

export function ChampNombre({
  id,
  valeur,
  surChange,
  placeholder,
  decimales = false,
  milliers = false,
  className = CLASSE_CHAMP,
  style,
  ...aria
}: ChampNombreProps) {
  const champ = useRef<HTMLInputElement>(null);
  const curseur = useRef<number | null>(null);
  const affiche = afficher(valeur, decimales, milliers);

  // Après chaque frappe, le curseur revient derrière le même nombre de
  // chiffres qu'avant, même si une espace des milliers est apparue.
  useLayoutEffect(() => {
    const el = champ.current;
    const cible = curseur.current;
    if (!el || cible === null || document.activeElement !== el) return;
    curseur.current = null;
    let vus = 0;
    let position = 0;
    while (position < el.value.length && vus < cible) {
      if (estUtile(el.value.charAt(position), decimales)) vus += 1;
      position += 1;
    }
    el.setSelectionRange(position, position);
  }, [affiche, decimales]);

  return (
    <input
      ref={champ}
      id={id}
      type="text"
      inputMode={decimales ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={affiche}
      onChange={(e) => {
        const el = e.target;
        curseur.current = utilesAvant(el.value, el.selectionStart ?? el.value.length, decimales);
        surChange(nettoyer(el.value, decimales));
      }}
      placeholder={placeholder}
      className={className}
      style={style}
      {...aria}
    />
  );
}

/**
 * Champ avec son libellé et son unité dans la case (« FCFA », « % », « mois »),
 * présentation « Côte à côte » du 30/11/2026. Même valeur brute transmise.
 */
export function ChampUnite({
  libelle,
  unite,
  aide,
  ...champ
}: Omit<ChampNombreProps, 'className' | 'style'> & { libelle: string; unite: string; aide?: string }) {
  const marge = unite.length <= 1 ? 'pr-10' : unite.length <= 4 ? 'pr-14' : 'pr-16';
  return (
    <div>
      <label htmlFor={champ.id} className="block text-[13px] font-medium text-gray-700 mb-2">
        {libelle}
      </label>
      <div className="relative">
        <ChampNombre
          {...champ}
          className={`w-full border border-black/8 pl-4 ${marge} py-3 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-black bg-background text-[16px] tabular-nums`}
        />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-gray-500">
          {unite}
        </span>
      </div>
      {aide ? <p className="text-[12px] text-gray-600 mt-1">{aide}</p> : null}
    </div>
  );
}
