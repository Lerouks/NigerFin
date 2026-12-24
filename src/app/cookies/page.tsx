import type { Metadata } from 'next';
import { DynamicLegalPage } from '@/components/DynamicLegalPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Politique de cookies : usage et préférences',
  description: 'Politique de cookies de NFI REPORT : les cookies utilisés et la façon de les gérer.',
  chemin: '/cookies',
});

// Règle éditoriale du 22/11/2026 : texte général, sans nom d'outil ni
// fonction annoncée qui n'existe pas. Le lien « Choix des cookies » du pied de
// page existe depuis le 25/11/2026 (il rouvre le bandeau) : le texte le cite.
// La section « Gestion des cookies » affichée vient de la base (legal_sections) ;
// la version de secours ci-dessous porte le même texte. L'introduction ne reprend pas
// la section « Cookies utilisés » (doublon retiré le 12/12/2026).
export default async function CookiesPage() {
  const initialSections = await fetchLegalSections('cookies');
  return (
    <DynamicLegalPage
      title="Politique de cookies"
      initialSections={initialSections}
      // Une seule phrase d'objet (23/12/2026) : ce qu'est un cookie est dit dans
      // sa section, et le lien « Choix des cookies » dans « Gestion des cookies ».
      // L'introduction les redisait, avec d'autres mots, et sa première phrase,
      // seule sur sa ligne, s'étirait sur toute la colonne.
      introParagraphs={[
        'La présente politique explique l’usage des cookies sur le site NFI REPORT et la façon d’accepter ou de refuser la mesure d’audience et le suivi des erreurs.',
      ]}
      fallbackSections={[
        { heading: "Qu'est-ce qu'un cookie ?", text: 'Un cookie est un petit fichier enregistré par votre navigateur lors de votre visite. Il permet au site de vous reconnaître et de mémoriser vos préférences.' },
        // « Avec votre accord » : « Si vous l’acceptez » n'avait pas d'antécédent clair
        // (23/12/2026). La base reçoit le même texte de 00050.
        { heading: 'Cookies utilisés', text: 'Le site utilise des cookies qui lui sont nécessaires, par exemple pour vous garder connecté à votre compte ; avec votre accord, il utilise aussi des outils de mesure d’audience et de suivi des erreurs techniques.' },
        { heading: 'Gestion des cookies', text: 'Le lien « Choix des cookies », en bas de chaque page, rouvre le bandeau pour changer d’avis aussi simplement que la première fois ; les cookies déjà enregistrés se suppriment depuis les paramètres de votre navigateur internet.' },
      ]}
    />
  );
}
