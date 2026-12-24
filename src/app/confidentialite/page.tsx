import type { Metadata } from 'next';
import { DynamicLegalPage } from '@/components/DynamicLegalPage';
import { fetchLegalSections } from '@/lib/legal-sections';
import { classeJustifie, texteJustifie } from '@/components/TexteJustifie';
import { getSiteFeatures } from '@/lib/site-data';
import { metadonneesDePage } from '@/lib/metadonnees';

export const revalidate = 86400;

export const metadata: Metadata = metadonneesDePage({
  titre: 'Politique de confidentialité et données',
  description: 'Politique de confidentialité de NFI REPORT : les données recueillies sur le site, leur usage et vos droits.',
  chemin: '/confidentialite',
});

const LIEN = 'underline underline-offset-2 decoration-black/30 hover:text-[#111] hover:decoration-[#111]';

// Règle éditoriale du 22/11/2026 : aucune promesse au nom de NFI (délai,
// garantie, engagement) et aucun nom de prestataire. Le texte reste général.
export default async function ConfidentialitePage() {
  const [initialSections, { prelaunchEnabled }] = await Promise.all([
    fetchLegalSections('confidentialite'),
    getSiteFeatures(),
  ]);
  return (
    <DynamicLegalPage
      title="Politique de confidentialité"
      initialSections={initialSections}
      introParagraphs={[
        'La présente politique décrit les données recueillies sur le site nfireport.com, l’usage qui en est fait et les droits dont vous disposez.',
        'Elle s’inscrit dans le cadre de la loi n° 2017-28 du 3 mai 2017 relative à la protection des données à caractère personnel. La Haute Autorité de Protection des Données à Caractère Personnel (HAPDP) du Niger est l’autorité de contrôle compétente.',
      ]}
      // Secours : les textes de la base, mot pour mot, tels que 00050 les pose
      // (fins de ligne reprises le 23/12/2026, même sens). « Connexion avec
      // Google », présente en base, manquait au secours.
      fallbackSections={[
        {
          heading: 'Responsable du traitement et collecte des données',
          text: 'Le responsable du traitement des données personnelles collectées sur le site NFI REPORT est NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA, au capital social de 1\u00a0000\u00a0000\u00a0FCFA, immatriculée au RCCM\u00a0Niger sous le numéro NE-NIM-01-2026-B12-00204, NIF\u00a0164936/R, dont le siège social est situé Quartier Plateau, 8001\u00a0Niamey, Niger. NFI Group SARL recueille l’adresse e-mail des inscrits à la newsletter, des données de navigation pour mesurer l’audience du site et les informations de compte des lecteurs et des membres\u00a0NFI+. Pour toute question sur le traitement de vos données, écrivez à contact@nfireport.com.',
        },
        {
          heading: 'Utilisation des données',
          text: 'Vos données servent à envoyer la newsletter, à gérer votre compte et votre accès NFI+, et à améliorer le site.',
        },
        {
          heading: 'Connexion avec Google',
          text: 'Lorsque vous vous connectez avec votre compte Google, Google transmet à NFI REPORT votre nom, votre adresse e-mail et l’image de votre profil. Elles servent à créer votre compte, à vous reconnaître à chaque connexion et à vous écrire à son sujet. NFI REPORT n’a accès ni à votre mot de passe Google, ni à vos e-mails, ni à vos fichiers. Votre adresse e-mail ne reçoit la newsletter de NFI REPORT que si vous l’avez demandée.\n\nCes informations sont conservées avec votre compte\u00a0; elles ne sont ni vendues ni utilisées pour de la publicité, et ne sont transmises qu’aux prestataires techniques qui font fonctionner le site. L’usage que fait NFI REPORT des informations reçues de Google respecte les règles de Google sur les données des utilisateurs (Google API Services User Data Policy), y compris les exigences d’utilisation limitée.\n\nÀ tout moment, vous pouvez retirer cet accès depuis les paramètres de sécurité de votre compte Google. Pour supprimer votre compte et ces informations, utilisez «\u00a0Supprimer mon compte\u00a0» dans Mon compte, ou écrivez à contact@nfireport.com pour en faire la demande.',
        },
        {
          heading: 'Vos droits',
          text: 'Conformément à la loi n° 2017-28 du 3 mai 2017 relative à la protection des données à caractère personnel, vous disposez sur vos données d’un droit d’accès, de rectification, de suppression et de portabilité\u00a0; pour l’exercer, il vous suffit d’écrire à contact@nfireport.com.',
        },
      ]}
      annexe={
        // Crédit exigé par la licence CC BY-SA 4.0 de la photo de la page
        // d'attente (auteur, modification, licence et son lien). Le propriétaire l'a
        // voulu ici plutôt que sous la photo (05/12/2026) ; le lien
        // « Politique de confidentialité » de la page d'attente y mène.
        // Affiché pendant le pré-lancement seulement : la page d'attente est
        // alors l'accueil du site, et la photo ne sert nulle part ailleurs.
        // À l'ouverture, « en page d'accueil » deviendrait faux (23/12/2026).
        prelaunchEnabled ? (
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
        ) : undefined
      }
    />
  );
}
