import { ReglageLignes } from '@/components/article/ReglageLignes';
import { debutsSoudes, finSoudee, ponctuationFr, souderMotsOutils, typographieFr } from '@/lib/typographie-fr';

/*
 * Texte du bas de chaque simulateur, réécrit le 01/12/2026 et validé par Raouf
 * (« ok »). Un seul bloc par page : il remplace le bloc « éducation » de
 * ToolContent et l'ancien texte de référencement, qui se suivaient et se
 * répétaient. Les exemples chiffrés sont ceux qu'affiche le simulateur pour les
 * mêmes valeurs ; les règles citées ont été lues dans leurs textes officiels
 * (décision n°19 du 29/12/2025 du Conseil des ministres de l'UMOA pour l'usure,
 * articles 143, 148, 149 et 150 du Code général des impôts 2026 pour l'ITS).
 * Les mots ne se changent pas sans l'accord de Raouf.
 */

type Bloc =
  | { paragraphe: string }
  | { tableau: { legende: string; lignes: [string, string][] } }
  | { puces: string[] };

interface Section {
  titre: string;
  blocs: Bloc[];
}

interface TexteSimulateur {
  ouverture: string;
  sections: Section[];
  /** Affichée en petit à la fin : date des règles citées et réserve. */
  mention?: string;
}

const TEXTES: Record<string, TexteSimulateur> = {
  'emprunt': {
    ouverture:
      'Le simulateur d’emprunt calcule la mensualité d’un crédit et ce qu’il coûte au total, à partir de la somme empruntée et des conditions de la banque (le taux annuel et la durée en mois).',
    sections: [
      {
        titre: 'Une mensualité fixe jusqu’à la dernière',
        blocs: [
          {
            paragraphe:
              'Le calcul suit la formule du crédit à mensualités constantes, avec un taux mensuel égal au taux annuel divisé par 12. Les intérêts se calculent sur le capital qui reste dû : ils pèsent davantage sur les premières mensualités, puis baissent à mesure que le capital se rembourse. Par exemple, 5 000 000 FCFA empruntés à 8 pour cent sur 24 mois donnent une mensualité de 226 136 FCFA, soit 427 275 FCFA d’intérêts au total.',
          },
        ],
      },
      {
        titre: 'Un taux plafonné dans l’UMOA',
        blocs: [
          {
            paragraphe:
              'Au Niger, comme dans les autres pays de l’UMOA (l’union monétaire de la BCEAO), le taux d’un crédit ne peut pas dépasser le taux de l’usure. Le Conseil des ministres de l’UMOA l’a fixé le 29 décembre 2025, pour une entrée en vigueur le 1er juin 2026 : 14 pour cent par an pour un prêt bancaire, 24 pour cent pour tous les autres prêteurs, microfinance comprise. Sur le même exemple, un taux de 14 pour cent porte les intérêts à 761 546 FCFA.',
          },
        ],
      },
      {
        titre: 'Avant de signer',
        blocs: [
          {
            puces: [
              'Comparer les offres sur leur coût total, frais de dossier et assurance compris : deux crédits au même taux peuvent coûter des sommes différentes.',
              'Raccourcir la durée quand le revenu le permet : à 8 pour cent, 5 000 000 FCFA sur 48 mois coûtent 859 101 FCFA d’intérêts, plus du double des 427 275 FCFA d’un crédit sur 24 mois.',
              'Demander avant de signer ce que coûte un remboursement anticipé (rembourser tout ou partie du crédit plus tôt que prévu).',
              'Garder une réserve d’au moins trois mensualités pour passer un mois difficile sans retard de paiement.',
            ],
          },
        ],
      },
    ],
    mention:
      'Taux de l’usure en vigueur au 1er décembre 2026 ; ils peuvent évoluer, et l’offre écrite de la banque fait foi. Ce contenu ne constitue pas un conseil financier personnalisé.',
  },
  'interets-simples': {
    ouverture:
      'Le simulateur d’intérêts simples calcule ce que rapporte une somme placée quand les intérêts ne s’ajoutent pas au capital : ils sont versés à part, et le capital reste le même jusqu’à la fin.',
    sections: [
      {
        titre: 'Le même gain chaque année',
        blocs: [
          {
            paragraphe:
              'Les intérêts se calculent en multipliant le capital par le taux annuel, puis par la durée en années. Le gain est donc identique d’une année à l’autre. Par exemple, 1 000 000 FCFA placés à 5 pour cent pendant trois ans rapportent 150 000 FCFA. Une durée de quelques mois s’écrit en fraction d’année : six mois font 0,5 an, soit 25 000 FCFA dans le même exemple.',
          },
        ],
      },
      {
        titre: 'Quand ce calcul s’applique',
        blocs: [
          {
            paragraphe:
              'Ce calcul correspond aux placements dont les intérêts sont retirés au lieu d’être replacés, comme un dépôt à terme dont on encaisse les intérêts à chaque échéance. Dès que les intérêts restent placés et rapportent à leur tour, le résultat se calcule avec le simulateur d’intérêts composés.',
          },
        ],
      },
      {
        titre: 'Pour comparer deux placements',
        blocs: [
          {
            puces: [
              'Rapporter le taux à la durée réelle : un taux annuel de 5 pour cent sur six mois rapporte 2,5 pour cent du capital.',
              'Demander si les intérêts sont versés ou replacés : replacés, ils rapportent davantage.',
              'Comparer le taux à la hausse des prix : un placement à 3 pour cent quand les prix montent de 3 pour cent ne fait que garder le pouvoir d’achat.',
              'Vérifier à quelle date le capital redevient disponible, et ce que coûte un retrait avant l’échéance.',
            ],
          },
        ],
      },
    ],
  },
  'interets-composes': {
    ouverture:
      'Le simulateur d’intérêts composés montre ce que devient une épargne quand ses intérêts restent placés et rapportent à leur tour. Des versements réguliers peuvent s’ajouter au capital de départ.',
    sections: [
      {
        titre: 'Des intérêts qui rapportent des intérêts',
        blocs: [
          {
            paragraphe:
              'À chaque période, les intérêts gagnés rejoignent le capital, et la période suivante se calcule sur ce nouveau montant. Le simulateur laisse choisir le rythme de cet ajout, de l’année au jour. Par exemple, 1 000 000 FCFA placés à 7 pour cent avec un ajout chaque mois deviennent 1 417 625 FCFA en cinq ans, puis 8 116 497 FCFA en trente ans, contre 3 100 000 FCFA en intérêts simples.',
          },
        ],
      },
      {
        titre: 'Le temps fait la différence',
        blocs: [
          {
            paragraphe:
              'À titre d’exemple, à 7 pour cent, 100 000 FCFA de départ puis 50 000 FCFA par mois pendant vingt ans donnent 26 450 207 FCFA. Avec 100 000 FCFA par mois pendant dix ans, la somme versée est la même, 12 100 000 FCFA, mais le résultat tombe à 17 509 447 FCFA. Sur la BRVM, des dividendes réinvestis en actions suivent la même logique, avec un rendement qui change d’une année à l’autre.',
          },
        ],
      },
      {
        titre: 'Ce qui fait grossir une épargne',
        blocs: [
          {
            puces: [
              'Commencer tôt, même avec de petits montants : dans l’exemple ci-dessus, dix années de plus rapportent davantage qu’un versement doublé.',
              'Laisser les intérêts placés : chaque retrait réduit la base sur laquelle se calculent les intérêts suivants.',
              'Tenir compte de la hausse des prix : à 7 pour cent par an quand les prix montent de 3 pour cent, le pouvoir d’achat de l’épargne progresse d’environ 4 pour cent par an.',
              'Garder en tête que le taux saisi est une hypothèse : un placement en actions ne rapporte pas le même pourcentage chaque année.',
            ],
          },
        ],
      },
    ],
  },
  'salaire': {
    ouverture:
      'Le simulateur de salaire estime le salaire net à partir du brut mensuel, en retirant les cotisations du salarié et l’ITS (l’impôt sur les traitements et salaires). Il donne aussi ce que le salarié coûte à son employeur.',
    sections: [
      {
        titre: 'Du brut au salaire imposable',
        blocs: [
          {
            paragraphe:
              'Avant le barème, l’article 143 du Code général des impôts 2026 retire du salaire les retenues pour la retraite, puis un abattement de 13 pour cent pour frais professionnels. Les personnes à charge ouvrent droit à un abattement de plus, de 7 pour cent pour une personne à 30 pour cent pour sept (article 149).',
          },
        ],
      },
      {
        titre: 'Le barème de l’ITS en 2026',
        blocs: [
          {
            paragraphe:
              'L’ITS se calcule chaque mois, par tranches : chaque taux ne s’applique qu’à la part du salaire comprise dans sa tranche (article 150).',
          },
          {
            tableau: {
              legende: 'Barème mensuel de l’ITS en 2026',
              lignes: [
                ['Jusqu’à 25 000 FCFA', '1 pour cent'],
                ['De 25 001 à 50 000 FCFA', '2 pour cent'],
                ['De 50 001 à 100 000 FCFA', '6 pour cent'],
                ['De 100 001 à 150 000 FCFA', '13 pour cent'],
                ['De 150 001 à 300 000 FCFA', '25 pour cent'],
                ['De 300 001 à 400 000 FCFA', '30 pour cent'],
                ['De 400 001 à 700 000 FCFA', '32 pour cent'],
                ['De 700 001 à 1 000 000 FCFA', '34 pour cent'],
                ['Au-delà de 1 000 000 FCFA', '35 pour cent'],
              ],
            },
          },
          {
            paragraphe:
              'Par exemple, un salaire imposable de 150 000 FCFA paie 10 250 FCFA d’ITS par mois, soit moins de 7 pour cent.',
          },
        ],
      },
      {
        titre: 'Les personnes à charge',
        blocs: [
          {
            paragraphe:
              'Le Code compte jusqu’à sept personnes à charge par ménage, dont six enfants au plus, avec des conditions d’âge pour les enfants. Quand les deux conjoints travaillent, ils remplissent l’imprimé de répartition des charges de famille et le remettent chacun à son employeur.',
          },
        ],
      },
    ],
    mention:
      'Barème et abattements du Code général des impôts 2026, en vigueur au 1er décembre 2026 ; ils peuvent changer avec chaque loi de finances. Ce contenu ne constitue pas un conseil fiscal personnalisé.',
  },
  'indices-economiques': {
    ouverture:
      'La page Indices économiques rassemble les grands chiffres de l’économie du Niger : la richesse produite et sa croissance, les prix, la dette publique, les comptes avec l’extérieur et la population.',
    sections: [
      {
        titre: 'D’où viennent les chiffres',
        blocs: [
          {
            paragraphe:
              'Les séries annuelles viennent de la Banque mondiale et du FMI, qui publient avec un ou deux ans de décalage ; le PIB (la richesse produite en un an) y figure en francs CFA courants. Les chiffres plus récents viennent des bulletins de l’Institut national de la statistique (INS), avec la date de leur dernière publication.',
          },
        ],
      },
      {
        titre: 'Lire la croissance et la dette',
        blocs: [
          {
            paragraphe:
              'La croissance réelle mesure la hausse de la production une fois la hausse des prix retirée. Par exemple, un PIB qui gagne 5 pour cent en francs CFA courants quand les prix montent de 3 pour cent correspond à une croissance réelle d’environ 2 pour cent. Pour la dette publique, les pays de l’UEMOA se donnent un plafond de 70 pour cent du PIB, et pour l’inflation, 3 pour cent par an.',
          },
        ],
      },
      {
        titre: 'Ce que ces chiffres disent du quotidien',
        blocs: [
          {
            puces: [
              'Comparer l’inflation au rendement de son épargne : un placement qui rapporte moins que la hausse des prix fait perdre du pouvoir d’achat.',
              'Regarder la date de chaque chiffre : une série de la Banque mondiale décrit une année écoulée, un bulletin de l’INS des mois plus récents.',
              'Lire le PIB par habitant avec la population : il ne monte que si la richesse grandit plus vite que le nombre d’habitants.',
            ],
          },
        ],
      },
    ],
  },
  'budget-familial': {
    ouverture:
      'Le simulateur de budget familial compare les dépenses d’un foyer à son revenu mensuel. Il calcule ce qui reste en fin de mois et la part du revenu que prend chaque poste de dépense.',
    sections: [
      {
        titre: 'Chaque poste face à une fourchette',
        blocs: [
          {
            paragraphe:
              'Les dépenses se rangent en six postes : l’alimentation, le logement, le transport, la scolarité, la santé et les autres dépenses. Le simulateur rapporte chacun au revenu et le compare à une fourchette de repère, par exemple 35 à 50 pour cent du revenu pour l’alimentation et 15 à 25 pour cent pour le logement. Ces fourchettes servent de repères, et chaque foyer les adapte à sa situation.',
          },
        ],
      },
      {
        titre: 'Le taux d’épargne',
        blocs: [
          {
            paragraphe:
              'Le taux d’épargne est la part du revenu qui reste une fois les dépenses payées. Le simulateur vise au moins 10 pour cent et signale un déficit dès que les dépenses dépassent le revenu. Par exemple, un revenu de 250 000 FCFA et 220 000 FCFA de dépenses laissent 30 000 FCFA, soit 12 pour cent d’épargne ; pour un foyer de cinq personnes, ces dépenses font 1 467 FCFA par personne et par jour.',
          },
        ],
      },
      {
        titre: 'Pour un budget qui tient',
        blocs: [
          {
            puces: [
              'Noter toutes les dépenses pendant un mois avant de remplir le simulateur : les petites dépenses du quotidien pèsent vite sur le total.',
              'Inscrire l’argent donné ou envoyé aux proches dans les autres dépenses, pour qu’il entre dans le calcul.',
              'Mettre l’épargne de côté dès l’arrivée du salaire, avant les autres dépenses.',
              'Refaire le calcul quand le revenu ou les prix changent.',
            ],
          },
        ],
      },
    ],
  },
};

/** Ce qui ne se coupe jamais en fin de ligne : « 8 pour cent », « 1er juin », « article 143 ». */
export function soudures(texte: string): string {
  return texte
    .replace(/(\d) pour cent/g, '$1 pour cent')
    .replace(
      /(\d{1,2}(?:er)?) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/g,
      '$1 $2',
    )
    .replace(/(articles?) (\d)/g, '$1 $2');
}

/** Repère provisoire (zone privée d'Unicode) des soudures qui ne se coupent jamais. */
const SOUDURE_DURE = '\ue000';

const echapper = (texte: string) => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Paragraphe du texte, justifié sur ordinateur et tablette, aligné à gauche sur
 * téléphone (01/12/2026).
 * - Sur téléphone, le régleur des lignes des articles (ReglageLignes) choisit
 *   les coupures sur le rendu réel : ni mot-outil ni début de phrase en bout
 *   de ligne, ni dernière ligne de un à trois mots. Sur une colonne aussi
 *   étroite, la justification laissait ces défauts ou débordait de quelques
 *   pixels.
 * - Sur ordinateur, le texte reste justifié et le navigateur coupe seul : les
 *   mots à garder ensemble sont groupés dans un <span> qui ne se coupe pas,
 *   séparés par des espaces ordinaires que la justification étire comme les
 *   autres (une espace insécable, elle, ne s'étire pas et creusait des blancs).
 */
function paragraphe(texte: string): { __html: string } {
  // Deux sortes de soudures. Les dures ne se coupent jamais, même sur téléphone
  // où le régleur choisit les coupures : un nombre et son unité (« 150 000
  // FCFA », « 7 pour cent »), une date, un article de loi, l'espace avant le
  // deux-points. Les souples (mots-outils, débuts et fins de phrase) servent au
  // texte justifié ; le régleur, lui, les juge seul. Les dures sont mises de
  // côté le temps des soudures souples, puis rendues en insécables.
  const durs = ponctuationFr(soudures(texte)).replace(/\u00a0/g, SOUDURE_DURE);
  const soude = finSoudee(debutsSoudes(souderAutres(souderMotsOutils(durs)), 4, 40), 4, 40);
  const visible = (s: string) => echapper(s.replace(/\u00a0/g, ' ').replaceAll(SOUDURE_DURE, '\u00a0'));
  return {
    __html: soude
      .split(' ')
      .map((groupe) =>
        groupe.includes('\u00a0') || groupe.includes(SOUDURE_DURE)
          ? `<span class="whitespace-nowrap">${visible(groupe)}</span>`
          : visible(groupe),
      )
      .join(' '),
  };
}

/**
 * Mots qui, en bout de ligne, appellent le mot suivant, en plus des mots-outils
 * du site : pronoms sujets et quelques adverbes (liste du contrôle des lignes).
 */
const AUTRES = ['il', 'ils', 'elle', 'elles', 'on', 'moins', 'entre', 'aussi', 'donc', 'bien', 'doit', 'peut', 'quand'];
const AUTRE = new RegExp(`(^|[\\s\u00a0])(${AUTRES.join('|')}) (?=\\S)`, 'giu');
function souderAutres(texte: string): string {
  let avant = '';
  let apres = texte;
  while (apres !== avant) {
    avant = apres;
    apres = avant.replace(AUTRE, (_, debut: string, mot: string) => `${debut}${mot}\u00a0`);
  }
  return apres;
}

/**
 * Puce ou mention, alignée à gauche : le régleur pose lui-même ses coupures.
 * Les quatre derniers mots restent ensemble : sans cela, le régleur laissait
 * une dernière ligne de trois mots sur iPhone SE (« des sommes différentes. »).
 */
function html(texte: string): { __html: string } {
  return { __html: echapper(finSoudee(souderAutres(typographieFr(soudures(texte))), 4, 32)) };
}

export function texteDuSimulateur(slug: string): TexteSimulateur | undefined {
  return TEXTES[slug];
}

export function ToolSeoContent({ slug }: { slug: string }) {
  const texte = TEXTES[slug];
  if (!texte) return null;

  const classeParagraphe = 'leading-relaxed text-gray-700 text-left text-pretty sm:text-justify sm:hyphens-auto';
  return (
    <section className="border-t border-black/6 bg-white">
      {/* Même bord gauche que l'en-tête et le simulateur (30/11/2026). */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20">
        {/* Le régleur règle les paragraphes, les puces et la mention, sauf ce
            qui est justifié (ordinateur) et ce qui porte data-sans-reglage. */}
        <ReglageLignes className="max-w-3xl">
          <p className={`text-[15px] sm:text-[16px] ${classeParagraphe}`} dangerouslySetInnerHTML={paragraphe(texte.ouverture)} />

          {texte.sections.map((section) => (
            <div key={section.titre} className="mt-10">
              <h2 data-sans-reglage="" className="text-xl sm:text-2xl font-bold text-[#111] mb-3">{typographieFr(section.titre)}</h2>
              <div className="space-y-4">
                {section.blocs.map((bloc, i) => {
                  if ('paragraphe' in bloc) {
                    return <p key={i} className={`text-[15px] ${classeParagraphe}`} dangerouslySetInnerHTML={paragraphe(bloc.paragraphe)} />;
                  }
                  if ('tableau' in bloc) {
                    return (
                      <table key={i} data-sans-reglage="" className="w-full border-collapse text-[13px] min-[360px]:text-[14px] sm:text-[15px] text-gray-700">
                        <caption className="sr-only">{bloc.tableau.legende}</caption>
                        <tbody>
                          {bloc.tableau.lignes.map(([tranche, taux]) => (
                            <tr key={tranche} className="border-b border-black/6 last:border-b-0">
                              <td className="py-2 pr-4 align-top whitespace-nowrap">{typographieFr(soudures(tranche))}</td>
                              <td className="py-2 text-right align-top whitespace-nowrap font-medium text-[#111]">
                                {ponctuationFr(soudures(taux))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    );
                  }
                  return (
                    <ul key={i} className="space-y-2.5 text-[15px] text-gray-700">
                      {bloc.puces.map((element) => (
                        <li key={element} className="flex items-start gap-3">
                          <span aria-hidden="true" className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-gold" />
                          <span className="ligne-reglee leading-relaxed" dangerouslySetInnerHTML={html(element)} />
                        </li>
                      ))}
                    </ul>
                  );
                })}
              </div>
            </div>
          ))}

          {texte.mention && (
            <p className="mt-10 text-[13px] leading-relaxed text-gray-500" dangerouslySetInnerHTML={html(texte.mention)} />
          )}
        </ReglageLignes>
      </div>
    </section>
  );
}
