import { PROTECTION } from '@/components/pdf/lettre';
import { paragrapheFr } from '@/lib/typographie-fr';

/**
 * Avertissement commun aux six simulateurs, posé sous le simulateur, avant les
 * textes explicatifs : un filet, puis une ligne discrète. Le même texte figure en
 * pied de chaque page du PDF (src/components/pdf/lettre.ts, PROTECTION).
 */
export function AvertissementSimulateur() {
  return (
    <p className="mt-10 border-t border-black/[0.06] pt-5 text-[13px] leading-[1.7] text-gray-500 text-pretty">
      <span className="block max-w-3xl">{paragrapheFr(PROTECTION, 44)}</span>
    </p>
  );
}
