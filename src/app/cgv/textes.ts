// Conditions générales de vente de l’accès NFI+ (étape 6, écrites le 10/12/2026 à
// partir des seules décisions du propriétaire du 05/12 et du 07/12, et des textes déjà
// publiés : mentions légales, CGU, questions des pages NFI+).
//
// Les sections vont aussi en base, par supabase/migrations/00039_conditions_de_vente.sql :
// ces textes de secours doivent rester identiques à la migration (test
// src/__tests__/conditions-de-vente.test.ts). L’introduction n’existe que dans le code.
// Le 23/12/2026, 00050_textes_legaux_coupures.sql en a repris les fins de ligne (ordre
// des mots, ponctuation, un synonyme exact, même sens) : le test la suit aussi.

export const CGV_INTRO: string[] = [
  "Les présentes conditions générales de vente régissent l’achat de l’accès NFI+ sur le site nfireport.com\u00a0: votre paiement vaut acceptation de ces conditions.",
];

export const CGV_SECTIONS: { heading: string; text: string }[] = [
  {
    heading: "Vendeur",
    text: "Le vendeur est NFI\u00a0Group\u00a0SARL, la société qui édite NFI REPORT.\n\nRCCM\u00a0: NE-NIM-01-2026-B12-00204\nNIF\u00a0: 164936/R\nSiège social\u00a0: Quartier\u00a0Plateau\n8001\u00a0Niamey, Niger\nE-mail\u00a0: contact@nfireport.com",
  },
  {
    heading: "L’accès NFI+",
    text: "L’accès NFI+, acheté depuis un compte NFI REPORT, ouvre les contenus réservés aux membres pendant sa durée\u00a0: les articles réservés, la newsletter en entier, les simulateurs avancés, le PDF des résultats, y\u00a0compris dans les simulateurs gratuits, et les leçons réservées.",
  },
  {
    heading: "Durées et prix",
    text: "L’accès NFI+ s’achète pour 1\u00a0mois, 3\u00a0mois ou 1\u00a0an\u00a0; les prix, en francs\u00a0CFA, figurent sur la page Tarifs et sur la page de paiement.",
  },
  {
    heading: "Paiement",
    text: "Vous payez en une\u00a0seule\u00a0fois, par Mobile\u00a0Money ou carte\u00a0bancaire, sur la page sécurisée d’iPayMoney\u00a0: NFI REPORT ne conserve donc aucune donnée bancaire.",
  },
  {
    heading: "Ouverture de l’accès",
    text: "Votre accès NFI+ s’ouvre dès la confirmation du paiement\u00a0: un mail vous l’annonce et vous donne sa date de fin\u00a0; vous recevez ensuite votre facture certifiée par mail, et elle reste dans votre compte.",
  },
  {
    heading: "Fin de l’accès",
    text: "L’accès NFI+ ne se renouvelle pas automatiquement\u00a0: vous payez une fois pour la durée choisie, et rien n’est prélevé ensuite.\n\nAvant sa date de fin, un mail vous propose de le prolonger\u00a0: si vous le faites, la nouvelle durée s’ajoute aux jours qu’il vous reste\u202f; sinon, l’accès s’arrête à cette date.",
  },
  {
    heading: "Panne du site",
    text: "Si le site reste en panne plus de 24\u00a0heures, les jours perdus sont ajoutés d’office à votre accès NFI+.",
  },
  {
    heading: "Annulation et remboursements",
    text: "En payant, vous demandez l’ouverture immédiate de votre accès NFI+\u00a0: une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.\n\nSi vous avez payé deux fois par erreur, vous choisissez entre garder le second paiement, qui prolonge votre accès, et vous le faire rembourser.\n\nSi votre paiement est débité sans que votre accès s’ouvre, il vous est alors remboursé.\n\nAu-delà de 3\u00a0jours de panne, vous pouvez vous faire rembourser les jours perdus au lieu de les voir ajoutés à votre accès NFI+.\n\nPour être remboursé, écrivez à l’adresse contact@nfireport.com\u00a0: vous recevez la somme par le moyen de paiement utilisé ou par Mobile\u00a0Money sous 7\u00a0jours.",
  },
  {
    heading: "Données personnelles",
    text: "Le traitement de vos données personnelles obéit à la politique de confidentialité du site.",
  },
  {
    heading: "Modification des conditions",
    text: "NFI REPORT peut modifier à tout moment les présentes conditions\u00a0: la version publiée sur le site fait foi.",
  },
  {
    heading: "Droit applicable et litiges",
    text: "Les présentes conditions sont régies par le droit de la République du\u00a0Niger.\n\nEn cas de litige, les parties recherchent d’abord une solution amiable\u202f; à défaut d’accord, le litige relève des tribunaux compétents de\u00a0Niamey, au Niger.",
  },
];
