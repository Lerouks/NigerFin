import { auJourFr } from '@/lib/bourse';
import { PARITE_EURO_FCFA, ageEnJours, dateLongueFr, getCoursDuJour, getDevisesDuJour, type Cours } from '@/lib/cours-du-jour';
import { Carte } from './Carte';
import { ConvertisseurFcfa, type MonnaieConvertie } from './ConvertisseurFcfa';

/**
 * La carte « Convertir » de la page Bourse : 100 000 FCFA au départ, en euros,
 * dollars, nairas et yuans. Les cours sont ceux de la page, lus aux mêmes
 * sources que la carte du franc CFA ; une monnaie sans cours récent n'y est
 * pas, et la carte disparaît sans cours du tout.
 */
export async function Convertir({ aujourdhui = new Date(), className }: { aujourdhui?: Date; className?: string }) {
  const [devises, cours] = await Promise.all([
    getDevisesDuJour(aujourdhui).catch(() => null),
    getCoursDuJour(aujourdhui).catch(() => [] as Cours[]),
  ]);
  const dernier = devises?.jours.at(-1);
  if (!dernier || ageEnJours(dernier.date, aujourdhui) > 10) return null;
  const naira = cours.find((c) => c.cle === 'naira');
  const candidates: Array<{ libelle: string; fcfaParUnite: number | undefined; decimales: number }> = [
    { libelle: 'Euros', fcfaParUnite: PARITE_EURO_FCFA, decimales: 2 },
    { libelle: 'Dollars', fcfaParUnite: dernier.devises['Dollar us'], decimales: 2 },
    { libelle: 'Nairas', fcfaParUnite: naira ? naira.valeur / 100 : undefined, decimales: 0 },
    { libelle: 'Yuans', fcfaParUnite: dernier.devises['Yuan chinois'], decimales: 2 },
  ];
  const monnaies = candidates.filter((m): m is MonnaieConvertie => typeof m.fcfaParUnite === 'number' && m.fcfaParUnite > 0);
  return (
    <Carte id="convertir" className={className} titre="Convertir">
      <ConvertisseurFcfa
        monnaies={monnaies}
        // Le naira vient de la Banque centrale du Nigeria, avec sa propre date : la phrase la dit quand elle diffère.
        // « hors frais de change » (validé par le propriétaire le 04/12/2026) : le changeur ou la banque prend sa marge.
        // Insécables : « du » reste avec sa date, « hors frais de change » ne se coupe pas.
        mention={`Aux cours de référence du\u00a0${dateLongueFr(dernier.date)}${
          naira?.date && naira.date !== dernier.date && monnaies.some((m) => m.libelle === 'Nairas') ? ` (naira\u00a0${auJourFr(naira.date)})` : ''
        }, hors\u00a0frais\u00a0de\u00a0change.`}
      />
    </Carte>
  );
}
