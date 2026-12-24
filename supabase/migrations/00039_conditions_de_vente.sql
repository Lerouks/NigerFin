-- 00039 : conditions générales de vente de l'accès NFI+ (étape 6), et CGU de la
-- base alignées sur NFI+ (le texte publié dit encore « Accès Premium »).
--
-- 1. Les 11 sections de la page /cgv, page_slug 'cgv'. Elles ne s'ajoutent
--    que si la page n'a encore aucune section : rejouer le fichier ne double rien.
--    Mêmes textes que src/app/cgv/textes.ts (vérifié par un test).
-- 2. CGU, sections « Accès au service » et « Accès Premium » : Premium devient
--    NFI+. Chaque mise à jour ne touche que l'ancien texte exact.
--
-- Appliquer seule, après 00038, avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/migrations/00039_conditions_de_vente.sql
--
-- Retour arrière :
--   delete from public.legal_sections where page_slug = 'cgv';
--   update public.legal_sections set text = 'L''accès aux articles gratuits est ouvert à tous. L''accès au contenu premium nécessite la création d''un compte et la souscription d''un abonnement payant.'
--     where page_slug = 'cgu' and heading = 'Accès au service';
--   update public.legal_sections set heading = 'Accès Premium', text = 'L’accès Premium s’achète pour une durée choisie, en un seul paiement, sans renouvellement automatique. Il prend fin à l’échéance.'
--     where page_slug = 'cgu' and heading = 'Accès NFI+';

begin;

insert into public.legal_sections (page_slug, heading, text, display_order)
select 'cgv', v.heading, v.text, v.display_order
from (values
  ('Vendeur', 'Le vendeur est NFI Group SARL, la société qui édite NFI Report.

RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com', 1),
  ('L’accès NFI+', 'Acheté depuis un compte NFI Report, l’accès NFI+ ouvre pendant sa durée les contenus réservés aux membres : les articles réservés, la newsletter en entier, les simulateurs avancés avec leurs PDF et les leçons réservées.', 2),
  ('Durées et prix', 'L’accès NFI+ s’achète pour 1 mois, 3 mois ou 1 an. Les prix, en francs CFA, figurent sur la page Tarifs et sur la page de paiement.', 3),
  ('Paiement', 'Vous payez en une seule fois, par Mobile Money ou carte bancaire, sur la page sécurisée d’iPayMoney : NFI Report ne conserve donc aucune donnée bancaire.', 4),
  ('Ouverture de l’accès', 'Votre accès NFI+ s’ouvre dès la confirmation du paiement : un mail vous l’annonce, avec sa date de fin.

Vous recevez ensuite votre facture certifiée par mail, et elle reste dans votre compte.', 5),
  ('Fin de l’accès', 'L’accès NFI+ ne se renouvelle pas automatiquement : vous payez une fois pour la durée choisie, et rien n’est prélevé ensuite.

Avant sa date de fin, un mail vous propose de le prolonger : si vous le faites, la nouvelle durée s’ajoute aux jours qu’il vous reste ; sinon, l’accès s’arrête à cette date.', 6),
  ('Panne du site', 'Si le site reste en panne plus de 24 heures, les jours perdus s’ajoutent d’office à votre accès NFI+.', 7),
  ('Annulation et remboursements', 'En payant, vous demandez l’ouverture immédiate de votre accès NFI+ ; une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.

Si vous avez payé deux fois par erreur, vous choisissez entre garder le second paiement, qui prolonge votre accès, et vous le faire rembourser.

Si votre paiement est débité sans que votre accès s’ouvre, il vous est alors remboursé.

Au-delà de 3 jours de panne, vous pouvez vous faire rembourser les jours perdus au lieu de les garder.

Pour être remboursé, écrivez à contact@nfireport.com : vous recevez la somme par Mobile Money sous 7 jours.', 8),
  ('Données personnelles', 'Le traitement de vos données personnelles suit la politique de confidentialité du site.', 9),
  ('Modification des conditions', 'NFI Report peut modifier les présentes conditions à tout moment : la version publiée sur le site fait foi.', 10),
  ('Droit applicable et litiges', 'Les présentes conditions sont régies par le droit de la République du Niger.

En cas de litige, les parties recherchent d’abord une solution amiable ; à défaut d’accord, le litige relève des tribunaux compétents de Niamey, au Niger.', 11)
) as v(heading, text, display_order)
where not exists (select 1 from public.legal_sections where page_slug = 'cgv');

update public.legal_sections
set text = 'L’accès aux articles gratuits est ouvert à tous. Le contenu NFI+ nécessite un compte et l’achat d’un accès NFI+.', updated_at = now()
where page_slug = 'cgu' and heading = 'Accès au service' and text = 'L''accès aux articles gratuits est ouvert à tous. L''accès au contenu premium nécessite la création d''un compte et la souscription d''un abonnement payant.';

update public.legal_sections
set heading = 'Accès NFI+', text = 'L’accès NFI+ s’achète pour une durée choisie, en un seul paiement, sans renouvellement automatique. Il prend fin à l’échéance.', updated_at = now()
where page_slug = 'cgu' and heading = 'Accès Premium' and text = 'L’accès Premium s’achète pour une durée choisie, en un seul paiement, sans renouvellement automatique. Il prend fin à l’échéance.';

commit;
