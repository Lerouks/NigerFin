import type { Metadata } from 'next';
import { DynamicLegalPage } from '@/components/DynamicLegalPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { classeJustifie, texteJustifie } from '@/components/TexteJustifie';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Politique de confidentialité et données',
  description: 'Politique de confidentialité de NFI Report : les données recueillies sur le site, leur usage et vos droits.',
  alternates: { canonical: '/confidentialite' },
};

const LIEN = 'underline underline-offset-2 decoration-black/30 hover:text-[#111] hover:decoration-[#111]';

// Règle éditoriale du 22/11/2026 : aucune promesse au nom de NFI (délai,
// garantie, engagement) et aucun nom de prestataire. Le texte reste général.
export default async function ConfidentialitePage() {
  const initialSections = await fetchLegalSections('confidentialite');
  return (
    <DynamicLegalPage
      title="Politique de confidentialité"
      initialSections={initialSections}
      introParagraphs={[
        'La présente politique décrit les données recueillies sur le site nfireport.com, l’usage qui en est fait et les droits dont vous disposez.',
        'Elle s’inscrit dans le cadre de la loi n° 2017-28 du 3 mai 2017 relative à la protection des données à caractère personnel. La Haute Autorité de Protection des Données à Caractère Personnel (HAPDP) du Niger est l’autorité de contrôle compétente.',
      ]}
      fallbackSections={[
        {
          heading: 'Responsable du traitement et collecte des données',
          text: 'Le responsable du traitement des données personnelles recueillies sur le site NFI Report est NFI Group SARL, dont le siège est à Niamey (Niger). NFI Group SARL recueille l’adresse e-mail des inscrits à la newsletter, des données de navigation pour mesurer l’audience du site et les informations de compte des lecteurs et des membres\u00a0NFI+.',
        },
        {
          heading: 'Utilisation des données',
          text: 'Vos données servent à envoyer la newsletter, à gérer votre compte et votre accès NFI+, et à améliorer le site.',
        },
        {
          heading: 'Vos droits',
          text: 'Conformément à la loi n° 2017-28 du 3 mai 2017 relative à la protection des données à caractère personnel, vous disposez d’un droit d’accès, de rectification, de suppression et de portabilité de vos données ; pour l’exercer, il suffit d’écrire à contact@nfireport.com.',
        },
      ]}
      annexe={
        // Crédit exigé par la licence CC BY-SA 4.0 de la photo de la page
        // d'attente (auteur, modification, licence et son lien). Raouf l'a
        // voulu ici plutôt que sous la photo (05/12/2026) ; le lien
        // « Politique de confidentialité » de la page d'attente y mène.
        <section>
          <h2 className="text-center lg:text-left text-lg min-[360px]:text-xl font-bold mb-3">Crédit photo</h2>
          <p className={`${classeJustifie} text-gray-600 text-[15px] leading-[1.8]`} data-justifie="">
            {texteJustifie('La photo du fleuve Niger à Niamey, en page d’accueil, est de')}{' '}
            <a
              href="https://commons.wikimedia.org/wiki/File:Coucher_du_soleil_sur_le_fleuve_Niger_(_Djoliba)_%C3%A0_Niamey._Sunset_Niamey_11.jpg"
              target="_blank"
              rel="noopener noreferrer"
              className={LIEN}
            >
              Barke11
            </a>{' '}
            {texteJustifie('(Wikimedia Commons). NFI\u00a0REPORT l’a passée en noir et blanc, et elle reste sous licence')}{' '}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr"
              target="_blank"
              rel="noopener noreferrer"
              className={`${LIEN} whitespace-nowrap`}
            >
              CC BY-SA 4.0
            </a>
            .
          </p>
        </section>
      }
    />
  );
}
