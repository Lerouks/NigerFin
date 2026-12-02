import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BlocTexte, type Bloc } from '@/components/page/BlocTexte';

const TEXTE_A_PROPOS: readonly Bloc[] = [
  { titre: 'Pourquoi NFI Report existe' },
  { paragraphe: 'Le Niger figure parmi les pays les moins couverts par les médias du monde. Les informations économiques et financières disponibles sur le pays restent rares, fragmentées, souvent en anglais ou pensées pour un lectorat international. Côté local, les ressources éditoriales spécialisées en économie sont limitées, alors même que la demande explose : jeunes diplômés qui veulent investir, entrepreneurs qui cherchent à se financer, cadres qui veulent comprendre la conjoncture, diaspora qui suit le pays depuis l’étranger.' },
  { paragraphe: 'NFI Report a été lancé pour combler ce manque. Chaque jour, nous publions des analyses contextualisées sur l’économie nigérienne, les marchés financiers ouest-africains, les entreprises stratégiques du pays, l’actualité de la zone UEMOA et les grandes tendances qui façonnent l’Afrique de l’Ouest. Notre ambition : devenir la référence francophone de l’information économique et financière sur le Niger et la sous-région.' },
  { titre: 'Nos lignes éditoriales' },
  {
    liste: [
      '<strong>Économie nigérienne</strong> : croissance du PIB, inflation, dette publique, balance commerciale et grands secteurs comme l’agriculture, les mines, l’énergie et les services.',
      '<strong>Finance et marchés</strong> : BRVM, banques nigériennes, microfinance, Mobile Money, fintechs, taux directeurs de la BCEAO et politique monétaire de l’UEMOA.',
      '<strong>Entreprises stratégiques</strong> : SOMAÏR, NIGELEC, SONIBANK, SONIDEP, BAGRI, SOPAMIN, Niger Telecoms et le tissu des PME locales.',
      '<strong>Éducation financière</strong> : cours et leçons gratuits adaptés au contexte nigérien et UEMOA, du débutant à l’investisseur averti.',
      '<strong>Simulateurs</strong> : emprunt, salaire, budget familial et intérêts, calibrés sur les réalités du Niger.',
    ],
  },
  { titre: 'Pour qui écrivons-nous' },
  { paragraphe: 'Notre audience est large mais nos lecteurs partagent un point commun : ils veulent comprendre l’économie pour mieux décider. Cela inclut des étudiants en économie ou finance qui préparent leur entrée dans la vie active, des jeunes diplômés qui veulent investir leur première épargne, des cadres et dirigeants d’entreprises qui pilotent leur stratégie dans un environnement complexe, des entrepreneurs qui cherchent à se financer, des investisseurs particuliers ou institutionnels qui s’intéressent au marché ouest-africain, et des membres de la diaspora nigérienne qui suivent le pays depuis l’étranger.' },
  { paragraphe: 'Les journalistes, les chercheurs et les organisations internationales trouvent aussi chez nous des analyses contextualisées et fiables sur le Niger et la zone UEMOA. Notre objectif : démocratiser l’accès à l’information économique de qualité, sans jargon inutile et sans simplifier à l’excès.' },
];

export function AboutSeoBlock() {
  return (
    <BlocTexte blocs={TEXTE_A_PROPOS}>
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
