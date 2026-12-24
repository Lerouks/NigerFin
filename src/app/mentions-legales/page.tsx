import type { Metadata } from 'next';
import { DynamicLegalPage } from '@/components/DynamicLegalPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Mentions légales : éditeur et hébergeur',
  description: 'Mentions légales de NFI REPORT : éditeur, hébergeur, propriété intellectuelle et conditions d’utilisation du site.',
  chemin: '/mentions-legales',
});

export default async function MentionsLegalesPage() {
  const initialSections = await fetchLegalSections('mentions-legales');
  return (
    <DynamicLegalPage
      title="Mentions légales"
      initialSections={initialSections}
      // Une seule phrase d'introduction (23/12/2026) : les trois paragraphes qui
      // la suivaient redisaient les sections 4, 3 et 10, mot pour mot pour les
      // citations courtes.
      // « de nfireport.com … du site » plutôt que « du site nfireport.com … du
      // service » : sur iPhone SE, « du site nfireport.com » restait seul sur une
      // ligne à moitié vide (56 %, 23/12/2026).
      introParagraphs={[
        "Les présentes mentions légales identifient l'éditeur de nfireport.com et précisent les conditions juridiques d'utilisation du site.",
      ]}
      // Secours : les textes de la base, mot pour mot, tels que 00050 les pose
      // (23/12/2026) : « site » en minuscules, apostrophes typographiques, et des
      // fins de ligne reprises sans changer le sens (sections 2, 3, 6, 7 et 10).
      fallbackSections={[
        {
          heading: '1. Éditeur du site',
          text: "Le site NFI REPORT (nfireport.com) est édité par NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA.\n\nCapital social\u00A0: 1\u202F000\u202F000\u00A0FCFA\nRCCM\u00A0: NE-NIM-01-2026-B12-00204\nNIF\u00A0: 164936/R\nSiège social\u00A0: Quartier Plateau\n8001\u00A0Niamey, Niger\nE-mail\u00A0: contact@nfireport.com\nTéléphone\u00A0: +227 91 70 71 94\n\nLe site constitue un service de presse en ligne spécialisé dans l’information économique et financière relative au Niger et à l’Afrique de l’Ouest.",
        },
        {
          heading: '2. Hébergement',
          text: 'Des prestataires techniques spécialisés hébergent le site et assurent sa mise en ligne.',
        },
        {
          heading: '3. Propriété intellectuelle',
          text: "L’ensemble des contenus du site (articles, analyses, graphiques, infographies, logos, marques, bases de données, structure, mise en page et logiciels) est protégé par les lois nigériennes et les conventions internationales relatives à la propriété intellectuelle, dont l’Accord de Bangui révisé instituant l’OAPI (Organisation Africaine de la Propriété Intellectuelle). Toute reproduction, représentation, diffusion, adaptation, traduction ou exploitation, totale ou partielle, des contenus du site, par quelque procédé que ce soit et sur quelque support que ce soit, sans l’autorisation écrite préalable de NFI REPORT, est strictement interdite et constitue une contrefaçon sanctionnée par les textes en vigueur. Les citations courtes à des fins d’information sont tolérées sous réserve d’indiquer clairement la source «\u00A0NFI REPORT\u00A0» et de fournir un lien actif vers l’article d’origine.",
        },
        {
          heading: '4. Responsabilité éditoriale, aucun conseil en investissement',
          text: "Les informations publiées sur le site sont fournies exclusivement à titre informatif et pédagogique. Elles ne constituent en aucun cas un conseil en investissement, une recommandation personnalisée, une sollicitation, une offre d’achat ou de vente d’instruments financiers, ni un conseil juridique, fiscal ou comptable. NFI REPORT n’est pas un prestataire de services d’investissement agréé et n’exerce aucune activité réglementée par les autorités de marché. NFI REPORT s’efforce de fournir des informations exactes, complètes et à jour, mais ne garantit ni l’exhaustivité, ni l’exactitude, ni l’actualité des contenus publiés. L’utilisateur reconnaît utiliser ces informations sous sa seule et entière responsabilité. NFI REPORT décline toute responsabilité en cas de pertes financières, dommages directs, indirects, matériels ou immatériels résultant de l’utilisation des informations diffusées sur le site ou d’une décision prise sur la base de ces informations.",
        },
        {
          heading: '5. Données de marché et indicateurs financiers',
          text: "Les données de marché, cours, indices et indicateurs économiques affichés sur le site proviennent de sources considérées comme fiables (BCEAO, BRVM, institutions publiques, agences officielles). Elles sont fournies à titre indicatif et peuvent comporter des retards, erreurs ou omissions indépendants de la volonté de NFI REPORT. Elles ne se substituent en aucun cas aux données officielles publiées par les institutions concernées, qui font seules foi. NFI REPORT ne saurait être tenu responsable de toute décision prise sur la base de ces données.",
        },
        {
          heading: '6. Limitation de responsabilité',
          text: "NFI REPORT ne saurait être tenu responsable\u00A0: des interruptions temporaires du site pour cause de maintenance, de mise à jour ou de force majeure\u00A0; des dommages résultant de l’utilisation ou de l’impossibilité d’utiliser le site\u00A0; des contenus de sites tiers vers lesquels des liens hypertextes peuvent renvoyer\u00A0; de tout préjudice résultant d’un accès non autorisé au site ou d’une intrusion malveillante. L’utilisateur est seul responsable de l’utilisation qu’il fait des contenus du site et des décisions qu’il prend sur la base de ces informations. Dans toute la mesure permise par la loi applicable, la responsabilité cumulée de NFI REPORT à l’égard d’un utilisateur ne pourra excéder le montant effectivement payé par cet utilisateur au cours des douze derniers mois au titre de son accès NFI+.",
        },
        {
          heading: '7. Contenus utilisateurs et commentaires',
          text: "Les utilisateurs qui publient des commentaires, participent aux discussions ou transmettent des contenus sur le site sont seuls et pleinement responsables de leurs contributions. En publiant un contenu, l’utilisateur garantit détenir les droits nécessaires et concède à NFI REPORT une licence non exclusive, gratuite et mondiale d’utilisation de ce contenu dans le cadre du site. NFI REPORT se réserve le droit, sans préavis ni justification, de modérer, modifier ou supprimer tout contenu contraire aux lois en vigueur au Niger, à l’ordre public, aux bonnes mœurs ou aux présentes mentions légales, et de suspendre ou résilier le compte de tout utilisateur contrevenant.",
        },
        {
          heading: '8. Paiements',
          // Mêmes faits en une phrase de plus (23/12/2026) : « spécialisé. NFI REPORT »
          // restait en bout de ligne de 768 à 1 440 px, et « Les tarifs sont indiqués »
          // seul sur une ligne creuse sur téléphone.
          text: 'Les paiements sont traités par un prestataire de paiement spécialisé\u00A0: NFI REPORT ne conserve aucune donnée bancaire, et les tarifs sont indiqués en francs CFA (XOF).',
        },
        {
          heading: '9. Protection des données personnelles',
          text: "Le traitement des données personnelles des utilisateurs est décrit en détail dans la politique de confidentialité, accessible depuis le site, laquelle fait partie intégrante des présentes mentions légales.",
        },
        {
          heading: '10. Droit applicable et juridiction compétente',
          text: "Les présentes mentions légales sont régies par le droit nigérien. En cas de litige relatif à l’utilisation du site, les parties s’engagent à rechercher une solution amiable avant toute action contentieuse. À défaut d’accord amiable dans un délai raisonnable, les tribunaux compétents de Niamey (Niger) seront seuls compétents pour connaître du litige, conformément aux règles de compétence territoriale du Code de procédure civile nigérien.",
        },
        {
          heading: '11. Contact',
          // Une seule ligne dès 768 px : l'ancienne phrase finissait sur trois mots,
          // sous une ligne très étirée (23/12/2026).
          text: 'Pour toute question sur ces mentions, écrivez à contact@nfireport.com.',
        },
      ]}
    />
  );
}
