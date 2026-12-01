import { ReglageLignes } from '@/components/article/ReglageLignes';
import { PROTECTION } from '@/components/pdf/lettre';
import { paragrapheFr } from '@/lib/typographie-fr';

/**
 * Avertissement commun aux six simulateurs, posé sous le simulateur, avant les
 * textes explicatifs : un filet, puis une ligne discrète. Le même texte figure en
 * pied de chaque page du PDF (src/components/pdf/lettre.ts, PROTECTION). Le
 * régleur des lignes évite une ligne creuse sur les petits écrans (« et n’engage
 * pas » seul à 320 px).
 */
export function AvertissementSimulateur() {
  return (
    <ReglageLignes className="mt-10 border-t border-black/[0.06] pt-5">
      <p data-avertissement className="max-w-3xl text-[13px] leading-[1.7] text-gray-500 text-pretty">
        {paragrapheFr(PROTECTION, 44)}
      </p>
    </ReglageLignes>
  );
}
