import type { Metadata } from 'next';
import { DynamicLegalPage } from '@/components/DynamicLegalPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Conditions générales d’utilisation',
  description: 'Conditions générales d’utilisation de NFI REPORT : accès au service, accès NFI+, droits et obligations.',
  chemin: '/cgu',
});

// Règle éditoriale du 22/11/2026 : aucune promesse au nom de NFI et un texte
// général, sans détail inutile.
export default async function CGUPage() {
  const initialSections = await fetchLegalSections('cgu');
  return (
    <DynamicLegalPage
      title="Conditions générales d’utilisation"
      initialSections={initialSections}
      // L'introduction ne redit plus les sections (23/12/2026) : l'acceptation
      // des conditions est dans « Objet », leur modification dans
      // « Modification des CGU ». Elle présente le site et la portée des
      // conditions ; « Objet » dit ce qu'elles régissent, une seule fois.
      introParagraphs={[
        'Le site NFI REPORT (nfireport.com), édité par NFI Group SARL, est un média d’information économique et financière consacré au Niger et à l’Afrique de l’Ouest.',
        'Les présentes conditions couvrent l’ensemble des services du site\u00a0: les articles, les simulateurs, les cours, la newsletter et les commentaires.',
      ]}
      // Secours : le texte de la base, mot pour mot. « Accès NFI+ » et
      // « Modification des CGU » y reçoivent de 00050 une nouvelle tournure, même
      // sens (une ligne étirée de 18 à 19 px à 1 280 px, et « présentes
      // conditions » seul sur une ligne à moitié vide sur iPhone SE, 23/12/2026).
      fallbackSections={[
        { heading: 'Objet', text: 'Les présentes conditions générales d’utilisation régissent l’accès et l’utilisation du site NFI REPORT. En accédant au site, vous les acceptez sans réserve.' },
        { heading: 'Accès au service', text: "L'accès aux articles gratuits est ouvert à tous ; le contenu NFI+ nécessite un compte et l'achat d'un accès NFI+." },
        { heading: 'Accès NFI+', text: 'L’accès NFI+ s’achète en un seul paiement, pour la durée choisie, sans renouvellement automatique. Il prend fin à l’échéance.' },
        { heading: 'Commentaires', text: 'Les utilisateurs inscrits peuvent publier des commentaires ; tout commentaire contraire aux lois en vigueur sera supprimé sans préavis.' },
        { heading: 'Modification des CGU', text: 'NFI REPORT peut modifier à tout moment les présentes conditions ; la version en vigueur est celle publiée sur le site.' },
      ]}
    />
  );
}
