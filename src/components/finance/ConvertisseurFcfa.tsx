'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { convertirFcfa, ecrireNombre, lireMontant } from '@/lib/bourse';

export interface MonnaieConvertie {
  /** Au pluriel : « Euros », « Dollars ». */
  libelle: string;
  /** Ce que vaut une unité de la monnaie en FCFA. */
  fcfaParUnite: number;
  decimales: number;
}

const MONTANT_DE_DEPART = 100_000;

/** Dix chiffres au plus, un peu moins de dix milliards : au-delà, les résultats sortaient de leur colonne. */
const CHIFFRES_MAX = 10;

const chiffresDe = (texte: string) => texte.replace(/\D/g, '');

/** Les chiffres tapés, groupés par milliers comme sur le reste de la page. */
function saisieEcrite(chiffres: string): string {
  const utiles = chiffres.replace(/^0+(?=\d)/, '').slice(0, CHIFFRES_MAX);
  return utiles ? ecrireNombre(Number(utiles), 0) : '';
}

/** La position, dans le texte écrit, qui suit le n-ième chiffre. */
function positionApres(texte: string, n: number): number {
  if (n <= 0) return 0;
  let vus = 0;
  for (let i = 0; i < texte.length; i++) {
    if (/\d/.test(texte[i]!)) vus++;
    if (vus === n) return i + 1;
  }
  return texte.length;
}

/**
 * Le convertisseur de la carte « Convertir » de la page Bourse (maquette « S1 ·
 * Tableau de bord », 04/12/2026) : un montant en francs CFA, et sa valeur aux
 * cours affichés dans la page. Rien n'est envoyé nulle part : le calcul se fait
 * dans le navigateur.
 *
 * Corrigé après l'audit du 04/12/2026 : le premier toucher sélectionne tout le
 * montant (taper 25000 donnait « 10 000 025 000 ») ; un montant collé avec ses
 * centimes (« 100 000,00 ») n'est plus lu cent fois trop grand ; effacer juste
 * après l'espace des milliers efface le chiffre qui la précède ; le curseur
 * reste où on l'a mis ; un seul cadre au toucher ; le résultat est annoncé aux
 * lecteurs d'écran.
 */
export function ConvertisseurFcfa({ monnaies, mention }: { monnaies: MonnaieConvertie[]; mention: string }) {
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);
  const vientDEtreTouche = useRef(false);
  const curseur = useRef<number | null>(null);
  const aSaisi = useRef(false);
  const [saisie, setSaisie] = useState(() => ecrireNombre(MONTANT_DE_DEPART, 0));
  const [annonce, setAnnonce] = useState('');
  const montant = lireMontant(saisie) ?? 0;
  const resultats = monnaies.map((m) => ({ ...m, valeur: ecrireNombre(convertirFcfa(montant, m.fcfaParUnite) ?? 0, m.decimales) }));
  const texteAnnonce = resultats.map((r) => `${r.valeur} ${r.libelle.toLowerCase()}`).join(', ');

  // Le curseur après la remise en forme : derrière le même nombre de chiffres qu'avant.
  useLayoutEffect(() => {
    if (curseur.current === null || !champ.current || document.activeElement !== champ.current) return;
    const position = positionApres(saisie, curseur.current);
    champ.current.setSelectionRange(position, position);
    curseur.current = null;
  }, [saisie]);

  // Annoncé une fois la frappe finie, pas à chaque chiffre, et jamais à l'arrivée sur la page.
  useEffect(() => {
    if (!aSaisi.current) return;
    const minuteur = window.setTimeout(() => setAnnonce(texteAnnonce), 700);
    return () => window.clearTimeout(minuteur);
  }, [texteAnnonce]);

  function changer(e: React.ChangeEvent<HTMLInputElement>) {
    aSaisi.current = true;
    const sorte = (e.nativeEvent as InputEvent).inputType ?? '';
    let texte = e.target.value;
    let position = e.target.selectionStart ?? texte.length;
    // Collé avec ses centimes : on garde les francs (« 1,500,000.00 » → 1 500 000).
    if (sorte === 'insertFromPaste' || sorte === 'insertReplacementText' || sorte === 'insertFromDrop') {
      texte = texte.replace(/[.,]\d{1,2}(?=\D*$)/, '');
      position = texte.length;
    }
    // Retour arrière juste après l'espace des milliers : on efface le chiffre d'avant.
    if (sorte === 'deleteContentBackward' && chiffresDe(texte) === chiffresDe(saisie) && position > 0) {
      texte = texte.slice(0, position - 1) + texte.slice(position);
      position -= 1;
    }
    curseur.current = chiffresDe(texte.slice(0, position)).replace(/^0+(?=\d)/, '').length;
    setSaisie(saisieEcrite(chiffresDe(texte)));
  }

  function toutSelectionner() {
    const c = champ.current;
    if (c) c.setSelectionRange(0, c.value.length);
  }

  return (
    <div>
      <label htmlFor={id} className="mt-3 block text-[13px] text-gray-500">
        Montant en francs CFA
      </label>
      <div className="mt-2.5 flex items-center gap-3 rounded-lg border border-[#8a8e95] px-3 transition-colors focus-within:border-[#111] focus-within:ring-1 focus-within:ring-[#111]">
        <input
          ref={champ}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={saisie}
          onChange={changer}
          onFocus={() => {
            vientDEtreTouche.current = true;
            requestAnimationFrame(toutSelectionner);
          }}
          // Safari place le curseur au relâcher du doigt, après la sélection : on la refait.
          onMouseUp={(e) => {
            if (!vientDEtreTouche.current) return;
            vientDEtreTouche.current = false;
            e.preventDefault();
            toutSelectionner();
          }}
          onBlur={() => {
            vientDEtreTouche.current = false;
          }}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[18px] font-semibold tabular-nums text-[#111] outline-none focus-visible:outline-none"
        />
        <span className="text-[14px] text-gray-500">FCFA</span>
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {resultats.map((m) => (
          <div key={m.libelle} className="min-w-0">
            <dt className="text-[13px] text-gray-500">{m.libelle}</dt>
            <dd className="text-[17px] font-bold tabular-nums text-[#111]">{m.valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="sr-only" aria-live="polite">
        {annonce}
      </p>
      <p className="mt-3.5 text-balance text-[13px] text-gray-500">{mention}</p>
    </div>
  );
}
