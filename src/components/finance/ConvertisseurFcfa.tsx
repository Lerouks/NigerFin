'use client';

import { useId, useState } from 'react';
import { convertirFcfa, ecrireNombre, lireMontant } from '@/lib/bourse';

export interface MonnaieConvertie {
  /** Au pluriel : « Euros », « Dollars ». */
  libelle: string;
  /** Ce que vaut une unité de la monnaie en FCFA. */
  fcfaParUnite: number;
  decimales: number;
}

const MONTANT_DE_DEPART = 100_000;

/** Les chiffres tapés, groupés par milliers comme sur le reste de la page. */
function saisieEcrite(texte: string): string {
  const chiffres = texte.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13);
  return chiffres ? ecrireNombre(Number(chiffres), 0) : '';
}

/**
 * Le convertisseur de la carte « Convertir » de la page Bourse (maquette « S1 ·
 * Tableau de bord », 04/12/2026) : un montant en francs CFA, et sa valeur aux
 * cours affichés dans la page. Rien n'est envoyé nulle part : le calcul se fait
 * dans le navigateur.
 */
export function ConvertisseurFcfa({ monnaies, mention }: { monnaies: MonnaieConvertie[]; mention: string }) {
  const id = useId();
  const [saisie, setSaisie] = useState(() => ecrireNombre(MONTANT_DE_DEPART, 0));
  const montant = lireMontant(saisie) ?? 0;

  return (
    <div>
      <label htmlFor={id} className="mt-3 block text-[13px] text-gray-500">
        Montant en francs CFA
      </label>
      <div className="mt-2.5 flex items-center gap-3 rounded-lg border border-black/15 px-3 transition-colors focus-within:border-[#111]">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={saisie}
          onChange={(e) => setSaisie(saisieEcrite(e.target.value))}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[18px] font-semibold tabular-nums text-[#111] outline-none"
        />
        <span className="text-[14px] text-gray-500">FCFA</span>
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {monnaies.map((m) => (
          <div key={m.libelle} className="min-w-0">
            <dt className="text-[13px] text-gray-500">{m.libelle}</dt>
            <dd className="text-[17px] font-bold tabular-nums text-[#111]">
              {ecrireNombre(convertirFcfa(montant, m.fcfaParUnite) ?? 0, m.decimales)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3.5 text-balance text-[13px] text-gray-500">{mention}</p>
    </div>
  );
}
