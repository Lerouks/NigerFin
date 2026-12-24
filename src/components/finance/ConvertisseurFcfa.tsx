'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDownUp, ChevronDown } from 'lucide-react';
import { convertirFcfa, ecrireMontantFcfa, ecrireNombre, lireMontant } from '@/lib/bourse';

export interface MonnaieConvertie {
  /** Au pluriel : « Euros », « Dollars ». */
  libelle: string;
  /** Ce que vaut une unité de la monnaie en FCFA. */
  fcfaParUnite: number;
  decimales: number;
}

const MONTANT_FCFA_DE_DEPART = 100_000;
const MONTANT_DEVISE_DE_DEPART = 100;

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
 * Tableau de bord », 04/12/2026) : un montant en francs CFA et sa valeur aux
 * cours affichés dans la page, ou l'inverse. Rien n'est envoyé nulle part : le
 * calcul se fait dans le navigateur.
 *
 * Dans les deux sens depuis le 04/12/2026 (le propriétaire, « Convertir dans les deux
 * sens ») : le bouton « Inverser » fait taper un montant en euros, en dollars,
 * en nairas ou en yuans et lire sa valeur en francs CFA. Chaque sens garde son
 * propre montant.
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
  const [versFcfa, setVersFcfa] = useState(false);
  const [saisieFcfa, setSaisieFcfa] = useState(() => ecrireNombre(MONTANT_FCFA_DE_DEPART, 0));
  const [saisieDevise, setSaisieDevise] = useState(() => ecrireNombre(MONTANT_DEVISE_DE_DEPART, 0));
  const [indexDevise, setIndexDevise] = useState(0);
  const [annonce, setAnnonce] = useState('');
  const devise = monnaies[Math.min(indexDevise, monnaies.length - 1)] ?? null;
  const inverse = versFcfa && devise !== null;
  const saisie = inverse ? saisieDevise : saisieFcfa;
  const montant = lireMontant(saisie) ?? 0;
  const resultats = monnaies.map((m) => ({ ...m, valeur: ecrireNombre(convertirFcfa(montant, m.fcfaParUnite) ?? 0, m.decimales) }));
  const enFcfa = devise ? ecrireMontantFcfa(montant * devise.fcfaParUnite) : '';
  const texteAnnonce = inverse ? `${enFcfa} francs CFA` : resultats.map((r) => `${r.valeur} ${r.libelle.toLowerCase()}`).join(', ');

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
    // Collé avec ses centimes : on garde les unités (« 1,500,000.00 » → 1 500 000).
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
    (inverse ? setSaisieDevise : setSaisieFcfa)(saisieEcrite(chiffresDe(texte)));
  }

  function toutSelectionner() {
    const c = champ.current;
    if (c) c.setSelectionRange(0, c.value.length);
  }

  return (
    <div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13px] text-gray-500">
          {inverse ? 'Montant en devise' : 'Montant en francs CFA'}
        </label>
        {monnaies.length > 0 ? (
          <button
            type="button"
            onClick={() => setVersFcfa((v) => !v)}
            // La zone à toucher dépasse de 10 px en haut et en bas, comme le bouton « Sources ».
            className="relative -mr-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] text-gray-600 transition-colors after:absolute after:inset-x-0 after:-inset-y-2.5 hover:bg-black/[0.04] hover:text-[#111]"
          >
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
            Inverser
            <span className="sr-only">{inverse ? ' : convertir des francs CFA en devises' : ' : convertir une devise en francs CFA'}</span>
          </button>
        ) : null}
      </div>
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
        {inverse ? (
          // La devise se choisit dans le champ même ; 16 px, pour que Safari ne zoome pas sur la page au toucher.
          <div className="relative -mr-1 shrink-0">
            <select
              aria-label="Devise"
              value={indexDevise}
              onChange={(e) => setIndexDevise(Number(e.target.value))}
              className="cursor-pointer appearance-none bg-transparent py-2.5 pl-1 pr-5 text-right text-[16px] text-gray-600 outline-none"
            >
              {monnaies.map((m, i) => (
                <option key={m.libelle} value={i}>
                  {m.libelle.toLowerCase()}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          </div>
        ) : (
          <span className="text-[14px] text-gray-500">FCFA</span>
        )}
      </div>
      {inverse ? (
        <dl className="mt-3.5">
          <dt className="text-[13px] text-gray-500">En francs CFA</dt>
          <dd className="text-[17px] font-bold tabular-nums text-[#111]">
            {/* Une espace fine insécable avant l'unité : lue « 65 596 FCFA », pas « 65 596FCFA ». */}
            {`${enFcfa}\u202f`}
            <span className="text-[12px] font-normal text-gray-500">FCFA</span>
          </dd>
        </dl>
      ) : (
        <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
          {resultats.map((m) => (
            <div key={m.libelle} className="min-w-0">
              <dt className="text-[13px] text-gray-500">{m.libelle}</dt>
              <dd className="text-[17px] font-bold tabular-nums text-[#111]">{m.valeur}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="sr-only" aria-live="polite">
        {annonce}
      </p>
      <p className="mt-3.5 text-balance text-[13px] text-gray-500">{mention}</p>
    </div>
  );
}
