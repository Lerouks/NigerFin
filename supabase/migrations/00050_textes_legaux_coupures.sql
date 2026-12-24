-- Textes légaux relus le 23/12/2026 pour leurs fins de ligne : CGU, CGV,
-- politique de confidentialité, cookies et mentions légales (24 sections).
-- Le sens juridique de chaque texte reste le même : aucune obligation, aucun
-- droit, aucun délai, aucun montant ni aucune exception n'est ajouté ou retiré.
-- Les tournures déjà mesurées par la passe visuelle du 23/12/2026 sont
-- reprises ; les autres changements se limitent à l'ordre des mots, à la
-- ponctuation ou à un synonyme exact. Chaque tournure retire des lignes étirées
-- ou creuses, mesurées sur neuf écrans (iPhone SE, iPhone 17, iPhone Pro Max,
-- Android 360 px, Pixel 7, iPad mini, 640, 1 280 et 1 440 px de large).
-- Mentions légales : « site » en minuscules, comme dans les autres pages, et
-- « politique de confidentialité » ; l'hébergement reste décrit sans nom de
-- prestataire (règle du 22/11/2026). Les apostrophes typographiques et les
-- espaces insécables avant « : » et « ; », que l'affichage posait déjà, sont
-- désormais dans le texte.
-- Les textes de secours du code disent la même chose : src/app/cgv/textes.ts
-- (vérifié par src/__tests__/conditions-de-vente.test.ts), les pages
-- mentions-legales, confidentialite, cgu et cookies.
-- Chaque mise à jour vise une section par son id ET par son texte exact
-- d'après 00049 : si le texte a changé entre-temps, elle ne s'applique pas.
-- Aucune autre opération. À passer après 00049, avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/migrations/00050_textes_legaux_coupures.sql
-- Retour arrière : supabase/retours/00050_retour.sql.
-- Vérification après passage :
--   select count(*) from public.legal_sections
--    where text like '%hébergent le site et assurent sa mise en ligne.%';
--   (doit donner 1)
--   select count(*) from public.legal_sections
--    where page_slug = 'mentions-legales' and text ~ '\mSite\M';
--   (doit donner 0)
begin;

-- cgu, « Accès NFI+ » : « en un seul paiement » passe avant « pour la durée choisie », qui remplace « pour une durée choisie » (défauts de fin de ligne mesurés sur neuf écrans : 2 avant, 0 après).
update public.legal_sections
   set text = $t$L’accès NFI+ s’achète en un seul paiement, pour la durée choisie, sans renouvellement automatique. Il prend fin à l’échéance.$t$,
       updated_at = now()
 where id = 'd9d01433-4269-42d1-bc08-fc2116eaee5a'
   and text = $t$L’accès NFI+ s’achète pour une durée choisie, en un seul paiement, sans renouvellement automatique. Il prend fin à l’échéance.$t$;

-- cgu, « Modification des CGU » : « à tout moment » passe avant « les présentes conditions », mêmes mots (défauts de fin de ligne mesurés sur neuf écrans : 1 avant, 0 après).
update public.legal_sections
   set text = $t$NFI REPORT peut modifier à tout moment les présentes conditions ; la version en vigueur est celle publiée sur le site.$t$,
       updated_at = now()
 where id = '3265917a-0234-4cd9-9dde-b5d52542dffc'
   and text = $t$NFI REPORT peut modifier les présentes conditions à tout moment ; la version en vigueur est celle publiée sur le site.$t$;

-- cgv, « L’accès NFI+ » : « L’accès NFI+ » en tête de phrase et « pendant sa durée » après les contenus, mêmes mots (défauts de fin de ligne mesurés sur neuf écrans : 2 avant, 0 après).
update public.legal_sections
   set text = $t$L’accès NFI+, acheté depuis un compte NFI REPORT, ouvre les contenus réservés aux membres pendant sa durée : les articles réservés, la newsletter en entier, les simulateurs avancés avec leurs PDF et les leçons réservées.$t$,
       updated_at = now()
 where id = '58671194-b0e7-4dc2-a280-e8dc9a2c02a8'
   and text = $t$Acheté depuis un compte NFI REPORT, l’accès NFI+ ouvre pendant sa durée les contenus réservés aux membres : les articles réservés, la newsletter en entier, les simulateurs avancés avec leurs PDF et les leçons réservées.$t$;

-- cgv, « Durées et prix » : un point-virgule au lieu d’un point entre les durées et les prix (défauts de fin de ligne mesurés sur neuf écrans : 2 avant, 0 après).
update public.legal_sections
   set text = $t$L’accès NFI+ s’achète pour 1 mois, 3 mois ou 1 an ; les prix, en francs CFA, figurent sur la page Tarifs et sur la page de paiement.$t$,
       updated_at = now()
 where id = 'b43e6d5b-4904-4192-b4f6-c27d94ffb069'
   and text = $t$L’accès NFI+ s’achète pour 1 mois, 3 mois ou 1 an. Les prix, en francs CFA, figurent sur la page Tarifs et sur la page de paiement.$t$;

-- cgv, « Ouverture de l’accès » : un point-virgule au lieu d’un point avant l’envoi de la facture (défauts de fin de ligne mesurés sur neuf écrans : 4 avant, 0 après).
update public.legal_sections
   set text = $t$Votre accès NFI+ s’ouvre dès la confirmation du paiement : un mail vous l’annonce et vous donne sa date de fin ; vous recevez ensuite votre facture certifiée par mail, et elle reste dans votre compte.$t$,
       updated_at = now()
 where id = '26f9b979-baef-4f53-8007-b2a2aecf6da4'
   and text = $t$Votre accès NFI+ s’ouvre dès la confirmation du paiement : un mail vous l’annonce et vous donne sa date de fin. Vous recevez ensuite votre facture certifiée par mail, et elle reste dans votre compte.$t$;

-- cgv, « Panne du site » : « sont ajoutés d’office » pour « s’ajoutent d’office » (défauts de fin de ligne mesurés sur neuf écrans : 3 avant, 0 après).
update public.legal_sections
   set text = $t$Si le site reste en panne plus de 24 heures, les jours perdus sont ajoutés d’office à votre accès NFI+.$t$,
       updated_at = now()
 where id = '4d0587d0-2261-40b1-ba98-b146d75a98de'
   and text = $t$Si le site reste en panne plus de 24 heures, les jours perdus s’ajoutent d’office à votre accès NFI+.$t$;

-- cgv, « Annulation et remboursements » : deux-points au lieu d’un point après l’ouverture immédiate, sans les soudures devenues inutiles, et « écrivez à l’adresse » (défauts de fin de ligne mesurés sur neuf écrans : 10 avant, 2 après).
update public.legal_sections
   set text = $t$En payant, vous demandez l’ouverture immédiate de votre accès NFI+ : une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.

Si vous avez payé deux fois par erreur, vous choisissez entre garder le second paiement, qui prolonge votre accès, et vous le faire rembourser.

Si votre paiement est débité sans que votre accès s’ouvre, il vous est alors remboursé.

Au-delà de 3 jours de panne, vous pouvez vous faire rembourser les jours perdus au lieu de les voir ajoutés à votre accès NFI+.

Pour être remboursé, écrivez à l’adresse contact@nfireport.com : vous recevez la somme par Mobile Money sous 7 jours.$t$,
       updated_at = now()
 where id = '47729528-5835-4d44-8c5c-77282f2f4597'
   and text = $t$En payant, vous demandez l’ouverture immédiate de votre accès NFI+. Une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.

Si vous avez payé deux fois par erreur, vous choisissez entre garder le second paiement, qui prolonge votre accès, et vous le faire rembourser.

Si votre paiement est débité sans que votre accès s’ouvre, il vous est alors remboursé.

Au-delà de 3 jours de panne, vous pouvez vous faire rembourser les jours perdus au lieu de les voir ajoutés à votre accès NFI+.

Pour être remboursé, écrivez à contact@nfireport.com : vous recevez la somme par Mobile Money sous 7 jours.$t$;

-- cgv, « Données personnelles » : « obéit à la politique de confidentialité » pour « suit la politique de confidentialité » (défauts de fin de ligne mesurés sur neuf écrans : 3 avant, 1 après).
update public.legal_sections
   set text = $t$Le traitement de vos données personnelles obéit à la politique de confidentialité du site.$t$,
       updated_at = now()
 where id = 'ebb6e242-73f7-4a54-ada2-27077a6cd68f'
   and text = $t$Le traitement de vos données personnelles suit la politique de confidentialité du site.$t$;

-- cgv, « Modification des conditions » : « à tout moment » passe avant « les présentes conditions », mêmes mots (défauts de fin de ligne mesurés sur neuf écrans : 1 avant, 0 après).
update public.legal_sections
   set text = $t$NFI REPORT peut modifier à tout moment les présentes conditions : la version publiée sur le site fait foi.$t$,
       updated_at = now()
 where id = '972aa12f-5fc2-42f7-8d27-4554dd9e799f'
   and text = $t$NFI REPORT peut modifier les présentes conditions à tout moment : la version publiée sur le site fait foi.$t$;

-- confidentialite, « Responsable du traitement et collecte des données » : dernière phrase « Pour toute question sur le traitement de vos données, écrivez à contact@nfireport.com. » au lieu de « …, l’adresse contact@nfireport.com est à votre disposition. » (défauts de fin de ligne mesurés sur neuf écrans : 10 avant, 7 après).
update public.legal_sections
   set text = $t$Le responsable du traitement des données personnelles collectées sur le site NFI REPORT est NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA, au capital social de 1 000 000 FCFA, immatriculée au RCCM Niger sous le numéro NE-NIM-01-2026-B12-00204, NIF 164936/R, dont le siège social est situé Quartier Plateau, 8001 Niamey, Niger. NFI Group SARL recueille l’adresse e-mail des inscrits à la newsletter, des données de navigation pour mesurer l’audience du site et les informations de compte des lecteurs et des membres NFI+. Pour toute question sur le traitement de vos données, écrivez à contact@nfireport.com.$t$,
       updated_at = now()
 where id = 'a17042fc-ad87-48ea-97d5-22fd87182235'
   and text = $t$Le responsable du traitement des données personnelles collectées sur le site NFI REPORT est NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA, au capital social de 1 000 000 FCFA, immatriculée au RCCM Niger sous le numéro NE-NIM-01-2026-B12-00204, NIF 164936/R, dont le siège social est situé Quartier Plateau, 8001 Niamey, Niger. NFI Group SARL recueille l’adresse e-mail des inscrits à la newsletter, des données de navigation pour mesurer l’audience du site et les informations de compte des lecteurs et des membres NFI+. Pour toute question relative au traitement de vos données, l’adresse contact@nfireport.com est à votre disposition.$t$;

-- confidentialite, « Connexion avec Google » : « Lorsque » pour « Si », un point-virgule entre les deux premières phrases du deuxième paragraphe et « À tout moment » en tête de phrase (défauts de fin de ligne mesurés sur neuf écrans : 14 avant, 7 après).
update public.legal_sections
   set text = $t$Lorsque vous vous connectez avec votre compte Google, Google transmet à NFI REPORT votre nom, votre adresse e-mail et l’image de votre profil. Elles servent à créer votre compte, à vous reconnaître à chaque connexion et à vous écrire à son sujet. NFI REPORT n’a accès ni à votre mot de passe Google, ni à vos e-mails, ni à vos fichiers. Votre adresse e-mail ne reçoit la newsletter de NFI REPORT que si vous l’avez demandée.

Ces informations sont conservées avec votre compte ; elles ne sont ni vendues ni utilisées pour de la publicité, et ne sont transmises qu’aux prestataires techniques qui font fonctionner le site. L’usage que fait NFI REPORT des informations reçues de Google respecte les règles de Google sur les données des utilisateurs (Google API Services User Data Policy), y compris les exigences d’utilisation limitée.

À tout moment, vous pouvez retirer cet accès depuis les paramètres de sécurité de votre compte Google. Pour supprimer votre compte et ces informations, utilisez « Supprimer mon compte » dans Mon compte, ou écrivez à contact@nfireport.com pour en faire la demande.$t$,
       updated_at = now()
 where id = 'bf5a825f-66ec-40f6-be7f-b80dbc0d44a4'
   and text = $t$Si vous vous connectez avec votre compte Google, Google transmet à NFI REPORT votre nom, votre adresse e-mail et l’image de votre profil. Elles servent à créer votre compte, à vous reconnaître à chaque connexion et à vous écrire à son sujet. NFI REPORT n’a accès ni à votre mot de passe Google, ni à vos e-mails, ni à vos fichiers. Votre adresse e-mail ne reçoit la newsletter de NFI REPORT que si vous l’avez demandée.

Ces informations sont conservées avec votre compte. Elles ne sont ni vendues ni utilisées pour de la publicité, et ne sont transmises qu’aux prestataires techniques qui font fonctionner le site. L’usage que fait NFI REPORT des informations reçues de Google respecte les règles de Google sur les données des utilisateurs (Google API Services User Data Policy), y compris les exigences d’utilisation limitée.

Vous pouvez retirer cet accès à tout moment depuis les paramètres de sécurité de votre compte Google. Pour supprimer votre compte et ces informations, utilisez « Supprimer mon compte » dans Mon compte, ou écrivez à contact@nfireport.com pour en faire la demande.$t$;

-- confidentialite, « Vos droits » : « sur vos données » avant la liste des quatre droits, « il vous suffit d’écrire » (défauts de fin de ligne mesurés sur neuf écrans : 4 avant, 0 après).
update public.legal_sections
   set text = $t$Conformément à la loi n° 2017-28 du 3 mai 2017 relative à la protection des données à caractère personnel, vous disposez sur vos données d’un droit d’accès, de rectification, de suppression et de portabilité ; pour l’exercer, il vous suffit d’écrire à contact@nfireport.com.$t$,
       updated_at = now()
 where id = '07553bcd-eb40-4dcd-8cb7-574914d32f5e'
   and text = $t$Conformément à la loi n° 2017-28 du 3 mai 2017 relative à la protection des données à caractère personnel, vous disposez d’un droit d’accès, de rectification, de suppression et de portabilité de vos données ; pour l’exercer, il suffit d’écrire à contact@nfireport.com.$t$;

-- cookies, « Cookies utilisés » : une phrase au lieu de deux, « avec votre accord » pour « si vous l’acceptez » (défauts de fin de ligne mesurés sur neuf écrans : 5 avant, 0 après).
update public.legal_sections
   set text = $t$Le site utilise des cookies qui lui sont nécessaires, par exemple pour vous garder connecté à votre compte ; avec votre accord, il utilise aussi des outils de mesure d’audience et de suivi des erreurs techniques.$t$,
       updated_at = now()
 where id = 'bd3953f8-a4c1-4d75-9601-e3533dc9e16e'
   and text = $t$Le site utilise des cookies qui lui sont nécessaires, par exemple pour vous garder connecté à votre compte. Si vous l’acceptez, il utilise aussi des outils de mesure d’audience et de suivi des erreurs techniques.$t$;

-- mentions-legales, « 1. Éditeur du site » : « site » en minuscules, apostrophes typographiques, insécables avant « : » (défauts de fin de ligne mesurés sur neuf écrans : 4 avant, 4 après).
update public.legal_sections
   set text = $t$Le site NFI REPORT (nfireport.com) est édité par NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA.

Capital social : 1 000 000 FCFA
RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com
Téléphone : +227 91 70 71 94

Le site constitue un service de presse en ligne spécialisé dans l’information économique et financière relative au Niger et à l’Afrique de l’Ouest.$t$,
       updated_at = now()
 where id = '78d09952-99f7-4234-a46d-e3e80d84baf8'
   and text = $t$Le site NFI REPORT (nfireport.com) est édité par NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA.

Capital social : 1 000 000 FCFA
RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com
Téléphone : +227 91 70 71 94

Le Site constitue un service de presse en ligne spécialisé dans l'information économique et financière relative au Niger et à l'Afrique de l'Ouest.$t$;

-- mentions-legales, « 2. Hébergement » : « site » en minuscules ; « hébergent le site et assurent sa mise en ligne » pour « assurent l’hébergement du site et sa mise en ligne », toujours sans nom de prestataire (défauts de fin de ligne mesurés sur neuf écrans : 4 avant, 1 après).
update public.legal_sections
   set text = $t$Des prestataires techniques spécialisés hébergent le site et assurent sa mise en ligne.$t$,
       updated_at = now()
 where id = '96e60a61-3167-45e1-9d8d-06d50854d8dd'
   and text = $t$Des prestataires techniques spécialisés assurent l’hébergement du Site et sa mise en ligne.$t$;

-- mentions-legales, « 3. Propriété intellectuelle » : « site » en minuscules ; le sigle OAPI avant son nom développé, « dont » pour « notamment » (défauts de fin de ligne mesurés sur neuf écrans : 12 avant, 1 après).
update public.legal_sections
   set text = $t$L’ensemble des contenus du site (articles, analyses, graphiques, infographies, logos, marques, bases de données, structure, mise en page et logiciels) est protégé par les lois nigériennes et les conventions internationales relatives à la propriété intellectuelle, dont l’Accord de Bangui révisé instituant l’OAPI (Organisation Africaine de la Propriété Intellectuelle). Toute reproduction, représentation, diffusion, adaptation, traduction ou exploitation, totale ou partielle, des contenus du site, par quelque procédé que ce soit et sur quelque support que ce soit, sans l’autorisation écrite préalable de NFI REPORT, est strictement interdite et constitue une contrefaçon sanctionnée par les textes en vigueur. Les citations courtes à des fins d’information sont tolérées sous réserve d’indiquer clairement la source « NFI REPORT » et de fournir un lien actif vers l’article d’origine.$t$,
       updated_at = now()
 where id = '397a604d-a773-428b-b9a1-a605e54d4a25'
   and text = $t$L'ensemble des contenus du Site (articles, analyses, graphiques, infographies, logos, marques, bases de données, structure, mise en page et logiciels) est protégé par les lois nigériennes et les conventions internationales relatives à la propriété intellectuelle, notamment l'Accord de Bangui révisé instituant l'Organisation Africaine de la Propriété Intellectuelle (OAPI). Toute reproduction, représentation, diffusion, adaptation, traduction ou exploitation, totale ou partielle, des contenus du Site, par quelque procédé que ce soit et sur quelque support que ce soit, sans l'autorisation écrite préalable de NFI REPORT, est strictement interdite et constitue une contrefaçon sanctionnée par les textes en vigueur. Les citations courtes à des fins d'information sont tolérées sous réserve d'indiquer clairement la source « NFI REPORT » et de fournir un lien actif vers l'article d'origine.$t$;

-- mentions-legales, « 4. Responsabilité éditoriale, aucun conseil en investissement » : « site » en minuscules, apostrophes typographiques (défauts de fin de ligne mesurés sur neuf écrans : 9 avant, 9 après).
update public.legal_sections
   set text = $t$Les informations publiées sur le site sont fournies exclusivement à titre informatif et pédagogique. Elles ne constituent en aucun cas un conseil en investissement, une recommandation personnalisée, une sollicitation, une offre d’achat ou de vente d’instruments financiers, ni un conseil juridique, fiscal ou comptable. NFI REPORT n’est pas un prestataire de services d’investissement agréé et n’exerce aucune activité réglementée par les autorités de marché. NFI REPORT s’efforce de fournir des informations exactes, complètes et à jour, mais ne garantit ni l’exhaustivité, ni l’exactitude, ni l’actualité des contenus publiés. L’utilisateur reconnaît utiliser ces informations sous sa seule et entière responsabilité. NFI REPORT décline toute responsabilité en cas de pertes financières, dommages directs, indirects, matériels ou immatériels résultant de l’utilisation des informations diffusées sur le site ou d’une décision prise sur la base de ces informations.$t$,
       updated_at = now()
 where id = 'd3654b43-4f22-4222-9068-c9f303fd31ba'
   and text = $t$Les informations publiées sur le Site sont fournies exclusivement à titre informatif et pédagogique. Elles ne constituent en aucun cas un conseil en investissement, une recommandation personnalisée, une sollicitation, une offre d'achat ou de vente d'instruments financiers, ni un conseil juridique, fiscal ou comptable. NFI REPORT n'est pas un prestataire de services d'investissement agréé et n'exerce aucune activité réglementée par les autorités de marché. NFI REPORT s'efforce de fournir des informations exactes, complètes et à jour, mais ne garantit ni l'exhaustivité, ni l'exactitude, ni l'actualité des contenus publiés. L'utilisateur reconnaît utiliser ces informations sous sa seule et entière responsabilité. NFI REPORT décline toute responsabilité en cas de pertes financières, dommages directs, indirects, matériels ou immatériels résultant de l'utilisation des informations diffusées sur le Site ou d'une décision prise sur la base de ces informations.$t$;

-- mentions-legales, « 5. Données de marché et indicateurs financiers » : « site » en minuscules (défauts de fin de ligne mesurés sur neuf écrans : 3 avant, 3 après).
update public.legal_sections
   set text = $t$Les données de marché, cours, indices et indicateurs économiques affichés sur le site proviennent de sources considérées comme fiables (BCEAO, BRVM, institutions publiques, agences officielles). Elles sont fournies à titre indicatif et peuvent comporter des retards, erreurs ou omissions indépendants de la volonté de NFI REPORT. Elles ne se substituent en aucun cas aux données officielles publiées par les institutions concernées, qui font seules foi. NFI REPORT ne saurait être tenu responsable de toute décision prise sur la base de ces données.$t$,
       updated_at = now()
 where id = '5c0b0077-705f-4728-92f0-e77056ba4621'
   and text = $t$Les données de marché, cours, indices et indicateurs économiques affichés sur le Site proviennent de sources considérées comme fiables (BCEAO, BRVM, institutions publiques, agences officielles). Elles sont fournies à titre indicatif et peuvent comporter des retards, erreurs ou omissions indépendants de la volonté de NFI REPORT. Elles ne se substituent en aucun cas aux données officielles publiées par les institutions concernées, qui font seules foi. NFI REPORT ne saurait être tenu responsable de toute décision prise sur la base de ces données.$t$;

-- mentions-legales, « 6. Limitation de responsabilité » : « site » en minuscules ; « pour cause de maintenance, de mise à jour ou de force majeure », les trois mêmes cas (défauts de fin de ligne mesurés sur neuf écrans : 6 avant, 1 après).
update public.legal_sections
   set text = $t$NFI REPORT ne saurait être tenu responsable : des interruptions temporaires du site pour cause de maintenance, de mise à jour ou de force majeure ; des dommages résultant de l’utilisation ou de l’impossibilité d’utiliser le site ; des contenus de sites tiers vers lesquels des liens hypertextes peuvent renvoyer ; de tout préjudice résultant d’un accès non autorisé au site ou d’une intrusion malveillante. L’utilisateur est seul responsable de l’utilisation qu’il fait des contenus du site et des décisions qu’il prend sur la base de ces informations. Dans toute la mesure permise par la loi applicable, la responsabilité cumulée de NFI REPORT à l’égard d’un utilisateur ne pourra excéder le montant effectivement payé par cet utilisateur au cours des douze derniers mois au titre de son accès NFI+.$t$,
       updated_at = now()
 where id = 'c0d5f5c6-6975-4f86-a677-e311b5676979'
   and text = $t$NFI REPORT ne saurait être tenu responsable : des interruptions temporaires du Site pour maintenance, mise à jour ou cas de force majeure ; des dommages résultant de l'utilisation ou de l'impossibilité d'utiliser le Site ; des contenus de sites tiers vers lesquels des liens hypertextes peuvent renvoyer ; de tout préjudice résultant d'un accès non autorisé au Site ou d'une intrusion malveillante. L'utilisateur est seul responsable de l'utilisation qu'il fait des contenus du Site et des décisions qu'il prend sur la base de ces informations. Dans toute la mesure permise par la loi applicable, la responsabilité cumulée de NFI REPORT à l’égard d’un utilisateur ne pourra excéder le montant effectivement payé par cet utilisateur au cours des douze derniers mois au titre de son accès NFI+.$t$;

-- mentions-legales, « 7. Contenus utilisateurs et commentaires » : « site » en minuscules ; « garantit détenir » pour « garantit qu’il détient » (défauts de fin de ligne mesurés sur neuf écrans : 5 avant, 5 après).
update public.legal_sections
   set text = $t$Les utilisateurs qui publient des commentaires, participent aux discussions ou transmettent des contenus sur le site sont seuls et pleinement responsables de leurs contributions. En publiant un contenu, l’utilisateur garantit détenir les droits nécessaires et concède à NFI REPORT une licence non exclusive, gratuite et mondiale d’utilisation de ce contenu dans le cadre du site. NFI REPORT se réserve le droit, sans préavis ni justification, de modérer, modifier ou supprimer tout contenu contraire aux lois en vigueur au Niger, à l’ordre public, aux bonnes mœurs ou aux présentes mentions légales, et de suspendre ou résilier le compte de tout utilisateur contrevenant.$t$,
       updated_at = now()
 where id = '4ee3bf5f-ba34-41df-bdde-2d636047cfc7'
   and text = $t$Les utilisateurs qui publient des commentaires, participent aux discussions ou transmettent des contenus sur le Site sont seuls et pleinement responsables de leurs contributions. En publiant un contenu, l'utilisateur garantit qu'il détient les droits nécessaires et concède à NFI REPORT une licence non exclusive, gratuite et mondiale d'utilisation de ce contenu dans le cadre du Site. NFI REPORT se réserve le droit, sans préavis ni justification, de modérer, modifier ou supprimer tout contenu contraire aux lois en vigueur au Niger, à l'ordre public, aux bonnes mœurs ou aux présentes mentions légales, et de suspendre ou résilier le compte de tout utilisateur contrevenant.$t$;

-- mentions-legales, « 8. Paiements » : les trois mêmes faits en une phrase (défauts de fin de ligne mesurés sur neuf écrans : 18 avant, 0 après).
update public.legal_sections
   set text = $t$Les paiements sont traités par un prestataire de paiement spécialisé : NFI REPORT ne conserve aucune donnée bancaire, et les tarifs sont indiqués en francs CFA (XOF).$t$,
       updated_at = now()
 where id = '8ecd2399-feb4-45c0-84ee-f66641c8aba5'
   and text = $t$Les paiements sont traités par un prestataire de paiement spécialisé. NFI REPORT ne conserve aucune donnée bancaire. Les tarifs sont indiqués en francs CFA (XOF).$t$;

-- mentions-legales, « 9. Protection des données personnelles » : « site » et « politique de confidentialité » en minuscules (défauts de fin de ligne mesurés sur neuf écrans : 1 avant, 1 après).
update public.legal_sections
   set text = $t$Le traitement des données personnelles des utilisateurs est décrit en détail dans la politique de confidentialité, accessible depuis le site, laquelle fait partie intégrante des présentes mentions légales.$t$,
       updated_at = now()
 where id = '33ebebec-29f6-4950-899b-5ebc5b666c50'
   and text = $t$Le traitement des données personnelles des utilisateurs est décrit en détail dans la Politique de Confidentialité, accessible depuis le Site, laquelle fait partie intégrante des présentes mentions légales.$t$;

-- mentions-legales, « 10. Droit applicable et juridiction compétente » : « site » en minuscules ; « le droit nigérien » pour « le droit de la République du Niger » (défauts de fin de ligne mesurés sur neuf écrans : 4 avant, 1 après).
update public.legal_sections
   set text = $t$Les présentes mentions légales sont régies par le droit nigérien. En cas de litige relatif à l’utilisation du site, les parties s’engagent à rechercher une solution amiable avant toute action contentieuse. À défaut d’accord amiable dans un délai raisonnable, les tribunaux compétents de Niamey (Niger) seront seuls compétents pour connaître du litige, conformément aux règles de compétence territoriale du Code de procédure civile nigérien.$t$,
       updated_at = now()
 where id = 'dbef7785-1258-4642-8d2d-6b4f0e6c5d3e'
   and text = $t$Les présentes mentions légales sont régies par le droit de la République du Niger. En cas de litige relatif à l'utilisation du Site, les parties s'engagent à rechercher une solution amiable avant toute action contentieuse. À défaut d'accord amiable dans un délai raisonnable, les tribunaux compétents de Niamey (Niger) seront seuls compétents pour connaître du litige, conformément aux règles de compétence territoriale du Code de procédure civile nigérien.$t$;

-- mentions-legales, « 11. Contact » : « Pour toute question sur ces mentions, écrivez à » pour « Pour toute question relative aux présentes mentions légales, vous pouvez écrire à » (défauts de fin de ligne mesurés sur neuf écrans : 6 avant, 6 après).
update public.legal_sections
   set text = $t$Pour toute question sur ces mentions, écrivez à contact@nfireport.com.$t$,
       updated_at = now()
 where id = '10b6b1cf-08c0-4429-8124-a35d33cc7b81'
   and text = $t$Pour toute question relative aux présentes mentions légales, vous pouvez écrire à contact@nfireport.com.$t$;

commit;
