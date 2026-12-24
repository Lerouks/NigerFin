import { BlocTexte, type Bloc } from '@/components/page/BlocTexte';
import { LIEN_APPEL } from '@/components/page/texte-regle';

/**
 * Ce que deviennent les messages, sans promesse de plus que la politique de
 * confidentialité (23/12/2026) : le formulaire ne demande que le nom,
 * l'adresse e-mail, le sujet et le message ; ni durée de conservation ni
 * « confidentialité » garantie ne sont écrites ailleurs. « notre » et « à »
 * restent soudés au lien qui suit, jamais seuls en bout de ligne ; le lien de
 * la politique peut, lui, passer sur deux lignes.
 */
const CONFIDENTIALITE =
  'Votre nom, votre adresse e-mail et votre message servent seulement à vous répondre. ' +
  'Leur traitement suit notre\u00a0<a href="/confidentialite" class="underline underline-offset-2 hover:text-[#111]">politique de confidentialité</a>, ' +
  `et vous pouvez en demander la suppression à\u00a0<a href="mailto:contact@nfireport.com" class="${LIEN_APPEL}">contact@nfireport.com</a>.`;

const TEXTE_CONTACT: readonly Bloc[] = [
  { titre: 'Comment nous joindre' },
  { paragraphe: 'Ce formulaire permet d’écrire à NFI REPORT pour toute demande relative à nos articles, nos analyses, nos simulateurs financiers ou un partenariat.' },
  { paragraphe: 'Pour une demande professionnelle (collaboration, interview, prise de parole), indiquez votre organisation, votre fonction et le projet.' },
  { titre: 'Types de demandes que nous traitons' },
  {
    liste: [
      '<strong>Demandes éditoriales</strong> : suggestions de sujets, signalements d’informations, corrections, droits de réponse, demandes de clarification sur un article publié.',
      '<strong>Collaborations éditoriales</strong> : coproduction de contenus, échange d’expertise sectorielle avec des institutions, des banques, des entreprises et des ONG actives au Niger ou dans l’UEMOA.',
      '<strong>Publicité</strong> : toute demande d’une entreprise ou d’une institution qui souhaite toucher nos lecteurs (consultez aussi notre page Publicité).',
      '<strong>Demandes de presse</strong> : sollicitations d’interviews, déclarations officielles, communiqués de presse à diffuser, demandes de citations pour d’autres médias.',
      '<strong>Membres NFI+</strong> : une question sur votre accès, sa prolongation, la facturation, les contenus réservés ou un problème technique.',
      '<strong>Suggestions et retours</strong> : améliorations à apporter au site, aux simulateurs financiers, à la newsletter, à l’offre éditoriale en général.',
    ],
  },
  { titre: 'Confidentialité de vos messages' },
  { paragraphe: CONFIDENTIALITE },
];

export function ContactSeoBlock() {
  return <BlocTexte blocs={TEXTE_CONTACT} centre />;
}
