import type { ChiffreAffiche, InstitutionAffichee } from '@/components/finance/QuiFaitQuoi';
import { INSTITUTIONS_FINANCE } from '@/data/institutions-finance';
import { encadreBceao } from '@/lib/bceao';
import { lireSeanceComplete, lireSeancesBrvm, SYMBOLE_BOA_NIGER } from '@/lib/brvm-seances';
import { dateLongueFr } from '@/lib/cours-du-jour';
import { typographieFr } from '@/lib/typographie-fr';

/**
 * Les neuf institutions de la carte « Le système financier de l'UEMOA » et ses
 * trois partenaires internationaux (03/12/2026), prêts pour la page Apprendre :
 * textes passés par la typographie française, chiffres lus chaque jour (taux
 * de la BCEAO, relevé de la BRVM) ou estimations annuelles de la BCEAO pour
 * l'Union. Un chiffre dont la source ne répond plus disparaît. Règle du propriétaire
 * (26/11/2026) : aucun chiffre incertain ni antérieur à 2025. La dette du
 * Niger, figée dans le code, a quitté la fiche de l'Union le 23/12/2026 : elle
 * vit sur la page Niger, où mène le lien « Le Niger en chiffres ».
 */

const NB = ' ';
/** Plus ancienne année qu'un chiffre de la page peut porter. */
const ANNEE_MINIMALE = 2025;

const nombre = (valeur: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(valeur);

const pourcentage = (valeur: number, decimales: number) => `${nombre(valeur, decimales)}${NB}%`;

/**
 * Le titre des chiffres d'une fiche : « du jour » seulement pour ce qui est
 * relevé chaque jour, le taux de la BCEAO et la séance de la BRVM. Ceux de
 * l'Union sont des estimations annuelles de la BCEAO (23/12/2026).
 */
export function titreDesChiffres(id: string): string {
  if (id === 'bceao' || id === 'brvm') return 'Ses chiffres du jour';
  if (id === 'uemoa') return 'Ses derniers chiffres';
  return 'Ses chiffres';
}

export async function lireInstitutionsAffichees(): Promise<InstitutionAffichee[]> {
  const [encadre, composite, seance] = await Promise.all([
    encadreBceao().catch(() => null),
    lireSeancesBrvm('composite').catch(() => []),
    lireSeanceComplete().catch(() => null),
  ]);
  const taux = encadre?.taux ?? null;
  const uemoa = encadre?.uemoa ?? null;
  const derniereSeance = composite.at(-1) ?? null;
  const boan = seance?.actions.find((a) => a.symbole === SYMBOLE_BOA_NIGER) ?? null;
  const nombreActions = seance?.actions.length ?? null;

  const croissance =
    uemoa?.croissance !== null && uemoa?.croissance !== undefined && uemoa.anneeEstimations && uemoa.anneeEstimations >= ANNEE_MINIMALE
      ? { valeur: uemoa.croissance, annee: uemoa.anneeEstimations }
      : null;
  const inflation = uemoa?.inflation && uemoa.inflation.annee >= ANNEE_MINIMALE ? uemoa.inflation : null;

  const chiffres: Record<'bceao' | 'uemoa' | 'brvm', ChiffreAffiche[]> = {
    bceao: taux
      ? [
          { libelle: 'Taux directeur', valeur: pourcentage(taux.principal, 2), detail: `depuis le ${dateLongueFr(taux.depuis)}` },
          ...(taux.pretMarginal !== null
            ? [{ libelle: 'Taux du prêt marginal', valeur: pourcentage(taux.pretMarginal, 2), detail: 'pour les besoins urgents des banques' }]
            : []),
        ]
      : [],
    uemoa: [
      ...(croissance
        ? [{ libelle: `Croissance de l’Union en ${croissance.annee}`, valeur: pourcentage(croissance.valeur, 1), detail: 'estimation de la BCEAO' }]
        : []),
      ...(inflation ? [{ libelle: `Inflation de l’Union en ${inflation.annee}`, valeur: pourcentage(inflation.valeur, 1), detail: 'en moyenne sur l’année' }] : []),
    ],
    brvm: [
      ...(derniereSeance
        ? [{ libelle: 'BRVM Composite', valeur: nombre(derniereSeance.cloture, 2), detail: `clôture du ${dateLongueFr(derniereSeance.date)}` }]
        : []),
      ...(boan ? [{ libelle: 'Bank of Africa Niger', valeur: `${nombre(boan.cloture, 0)}${NB}FCFA`, detail: 'cours de clôture' }] : []),
    ],
  };

  // Une ligne par source, assez courte pour tenir sur un téléphone de 320 px.
  const sources: Record<string, string[]> = {
    bceao: taux ? ['Taux relevés chaque jour sur le site de la BCEAO.'] : [],
    uemoa: croissance || inflation ? [`Union : BCEAO${uemoa?.miseAJour ? `, au ${dateLongueFr(uemoa.miseAJour)}` : ''}.`] : [],
    brvm: chiffres.brvm.length > 0 ? ['Cours relevés après chaque séance de la BRVM.'] : [],
  };

  const phraseBoaNiger = nombreActions
    ? `Bank of Africa Niger est la seule société nigérienne parmi les ${nombreActions} sociétés cotées.`
    : 'Bank of Africa Niger est la seule société nigérienne cotée.';

  const institutions: InstitutionAffichee[] = INSTITUTIONS_FINANCE.map((i) => ({
    id: i.id,
    sigle: i.sigle,
    nomComplet: typographieFr(i.nomComplet),
    role: typographieFr(i.role),
    logo: i.logo,
    presentation: i.presentation.map(typographieFr),
    pourVous: (i.id === 'brvm' ? [...i.pourVous, phraseBoaNiger] : i.pourVous).map(typographieFr),
    chiffres: (chiffres[i.id as keyof typeof chiffres] ?? []).map((c) => ({
      libelle: typographieFr(c.libelle),
      valeur: c.valeur,
      detail: c.detail ? typographieFr(c.detail) : undefined,
    })),
    titreChiffres: typographieFr(titreDesChiffres(i.id)),
    sources: (sources[i.id] ?? []).map(typographieFr),
    site: i.site,
    lienInterne: i.lienInterne,
    ...(i.groupe ? { groupe: i.groupe } : {}),
  }));

  return institutions;
}

/** Les textes fixes de la carte, passés par la typographie française. */
export const TEXTES_QUI_FAIT_QUOI = {
  // Choisi par le propriétaire le 26/11/2026, à la place de « Qui fait quoi dans la finance ».
  titre: typographieFr('Le système financier de l’UEMOA'),
  // Proposée au propriétaire le 03/12/2026 avec les partenaires : « neuf » n'était plus juste.
  // « Ce que font … au quotidien » : avec « : ce qu’ils font », le sujet et le verbe
  // se séparaient à 320 et 360 px. « partenaires internationaux » soudés : sur
  // ordinateur, l'adjectif partait seul à la ligne suivante (03/12/2026).
  intro: typographieFr(
    'Ce que font les grandes institutions de la finance ouest-africaine et les partenaires\u00a0internationaux du Niger, et ce que cela change pour votre argent au quotidien.',
  ),
  // Choisi par le propriétaire le 03/12/2026 (« Oui, groupe à part »).
  partenaires: typographieFr('Les partenaires internationaux'),
  aide: typographieFr('Choisissez une institution pour ouvrir sa fiche.'),
  mention: [
    // Deux phrases et non trois depuis le 04/12/2026 : sans sa date, la première
    // était trop courte et finissait à 320 px sur « indicatif. » seul, comme la
    // troisième sur « d’investissement. » ; plus longues, leurs fins de ligne se règlent.
    'Ces informations sont données à titre indicatif et ne constituent pas un conseil d’investissement.',
    'Elles peuvent évoluer : vérifiez-les auprès de l’institution avant toute démarche.',
  ].map(typographieFr),
};
