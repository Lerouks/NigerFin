import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BlocTexte, type Bloc } from '@/components/page/BlocTexte';

const TEXTE_A_PROPOS: readonly Bloc[] = [
  { titre: 'Pourquoi NFI Report existe' },
  { paragraphe: 'Le Niger figure parmi les pays les moins couverts par les médias du monde. Les informations économiques et financières disponibles sur le pays restent rares, fragmentées, souvent en anglais ou pensées pour un lectorat international. Côté local, les ressources éditoriales spécialisées en économie sont limitées, alors même que la demande explose.' },
  { paragraphe: 'NFI Report a été lancé pour combler ce manque. Nous publions des analyses sur l’économie nigérienne, les marchés financiers ouest-africains, les entreprises du pays et l’actualité de la zone UEMOA. Nous voulons devenir la référence francophone de l’information économique sur le Niger.' },
  { titre: 'Nos lignes éditoriales' },
  {
    liste: [
      '<strong>Économie nigérienne</strong> : croissance du PIB, inflation, dette publique, balance commerciale, agriculture, mines, énergie et services.',
      '<strong>Finance et marchés</strong> : BRVM, banques nigériennes, microfinance, Mobile Money, fintechs et politique monétaire de la BCEAO.',
      '<strong>Entreprises stratégiques</strong> : SOMAÏR, NIGELEC, SONIBANK, SONIDEP, BAGRI, SOPAMIN, Niger Telecoms et le tissu des PME locales.',
      '<strong>Éducation financière</strong> : des cours gratuits pensés pour le Niger et l’UEMOA, du débutant à l’investisseur averti.',
      '<strong>Simulateurs</strong> : emprunt, salaire, budget familial et intérêts, calibrés sur les réalités du Niger.',
    ],
  },
  { titre: 'Pour qui écrivons-nous' },
  { paragraphe: 'Notre audience est large, mais nos lecteurs partagent un point commun : ils veulent comprendre l’économie pour mieux décider. Ce sont des étudiants, de jeunes diplômés qui veulent placer leur première épargne, des cadres, des dirigeants, des entrepreneurs qui cherchent à se financer, des investisseurs et des membres de la diaspora qui suivent le pays depuis l’étranger.' },
  { paragraphe: 'Nous écrivons également pour les journalistes, les chercheurs et les organisations internationales qui suivent la zone UEMOA. Nous rendons l’information économique de qualité accessible à tous, sans jargon inutile ni simplification excessive.' },
];

export function AboutSeoBlock() {
  return (
    <BlocTexte blocs={TEXTE_A_PROPOS} centre>
      <Link
        href="/contact"
        className="mt-8 inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-[#111] hover:text-[#111]/70 transition-colors"
      >
        Nous contacter
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </BlocTexte>
  );
}
