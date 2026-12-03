import { BlocTexte, type Bloc } from '@/components/page/BlocTexte';

const TEXTE_CONTACT: readonly Bloc[] = [
  { titre: 'Comment nous joindre' },
  { paragraphe: 'Ce formulaire permet d’écrire à NFI Report pour toute demande relative à nos articles, nos analyses, nos simulateurs financiers ou un partenariat.' },
  { paragraphe: 'Pour les demandes professionnelles structurées (partenariats stratégiques, interviews, prises de parole, reconnaissance de presse), n’hésitez pas à joindre votre organisation, votre fonction et un descriptif précis du projet.' },
  { titre: 'Types de demandes que nous traitons' },
  {
    liste: [
      '<strong>Demandes éditoriales</strong> : suggestions de sujets, signalements d’informations, corrections, droits de réponse, demandes de clarification sur un article publié.',
      '<strong>Partenariats stratégiques</strong> : collaboration éditoriale, co-production de contenus, échange d’expertise sectorielle avec institutions, banques, entreprises et ONG actives au Niger ou en UEMOA.',
      '<strong>Publicité et partenariats</strong> : toute demande d’une entreprise ou d’une institution qui souhaite toucher nos lecteurs (consultez aussi notre page Publicité).',
      '<strong>Demandes presse</strong> : sollicitations d’interviews, déclarations officielles, communiqués de presse à diffuser, demandes de citations pour d’autres médias.',
      '<strong>Support abonnés Premium</strong> : une question sur l’abonnement, la facturation, l’accès aux contenus payants, le renouvellement ou un problème technique.',
      '<strong>Suggestions et retours</strong> : améliorations à apporter au site, aux simulateurs financiers, à la newsletter, à l’offre éditoriale en général.',
    ],
  },
  { titre: 'Confidentialité de vos messages' },
  { paragraphe: 'Toutes les communications adressées à NFI Report sont traitées de manière confidentielle. Vos données personnelles (nom, email, téléphone) sont conservées uniquement pour répondre à votre demande, pendant une durée maximale de 12 mois. Elles ne sont jamais partagées avec des tiers à des fins commerciales. Vous pouvez demander leur suppression à tout moment, comme le prévoient notre politique de confidentialité et la loi nigérienne n° 2017-28 relative à la protection des données à caractère personnel.' },
];

export function ContactSeoBlock() {
  return <BlocTexte blocs={TEXTE_CONTACT} centre />;
}
