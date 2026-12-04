import { PARITE_EURO_FCFA, ageEnJours, dateLongueFr, getCoursDuJour, getDevisesDuJour, type Cours } from '@/lib/cours-du-jour';
import { Carte } from './Carte';
import { ConvertisseurFcfa, type MonnaieConvertie } from './ConvertisseurFcfa';

/**
 * La carte « Convertir » de la page Bourse : 100 000 FCFA au départ, en euros,
 * dollars, nairas et yuans. Les cours sont ceux de la page, lus aux mêmes
 * sources que la carte du franc CFA ; une monnaie sans cours récent n'y est
 * pas, et la carte disparaît sans cours du tout.
 */
export async function Convertir({ aujourdhui = new Date() }: { aujourdhui?: Date }) {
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
    <Carte id="convertir" titre="Convertir">
      <ConvertisseurFcfa monnaies={monnaies} mention={`Aux cours de référence du ${dateLongueFr(dernier.date)}.`} />
    </Carte>
  );
}
