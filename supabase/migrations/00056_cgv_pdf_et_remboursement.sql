-- CGV relues le 28/12/2026 sur deux décisions du propriétaire (liste d'ouverture,
-- points 1 et 2). Aucune autre obligation, aucun autre droit, délai ou montant ne
-- change. Chaque mise à jour vise sa section par son id et par son texte exact
-- d'avant : si la base porte un autre texte, rien ne change. Retour :
-- supabase/retours/00056_retour.sql.
begin;

-- cgv, « L’accès NFI+ » : le PDF des résultats est réservé à NFI+, y compris dans les simulateurs gratuits, et la page le dit.
update public.legal_sections
   set text = $t$L’accès NFI+, acheté depuis un compte NFI REPORT, ouvre les contenus réservés aux membres pendant sa durée : les articles réservés, la newsletter en entier, les simulateurs avancés, le PDF des résultats, y compris dans les simulateurs gratuits, et les leçons réservées.$t$,
       updated_at = now()
 where id = '58671194-b0e7-4dc2-a280-e8dc9a2c02a8'
   and text = $t$L’accès NFI+, acheté depuis un compte NFI REPORT, ouvre les contenus réservés aux membres pendant sa durée : les articles réservés, la newsletter en entier, les simulateurs avancés avec leurs PDF et les leçons réservées.$t$;

-- cgv, « Annulation et remboursements » : le remboursement se fait par le moyen de paiement utilisé ou par Mobile Money, et plus seulement par Mobile Money.
update public.legal_sections
   set text = $t$En payant, vous demandez l’ouverture immédiate de votre accès NFI+ : une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.

Si vous avez payé deux fois par erreur, vous choisissez entre garder le second paiement, qui prolonge votre accès, et vous le faire rembourser.

Si votre paiement est débité sans que votre accès s’ouvre, il vous est alors remboursé.

Au-delà de 3 jours de panne, vous pouvez vous faire rembourser les jours perdus au lieu de les voir ajoutés à votre accès NFI+.

Pour être remboursé, écrivez à l’adresse contact@nfireport.com : vous recevez la somme par le moyen de paiement utilisé ou par Mobile Money sous 7 jours.$t$,
       updated_at = now()
 where id = '47729528-5835-4d44-8c5c-77282f2f4597'
   and text = $t$En payant, vous demandez l’ouverture immédiate de votre accès NFI+ : une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.

Si vous avez payé deux fois par erreur, vous choisissez entre garder le second paiement, qui prolonge votre accès, et vous le faire rembourser.

Si votre paiement est débité sans que votre accès s’ouvre, il vous est alors remboursé.

Au-delà de 3 jours de panne, vous pouvez vous faire rembourser les jours perdus au lieu de les voir ajoutés à votre accès NFI+.

Pour être remboursé, écrivez à l’adresse contact@nfireport.com : vous recevez la somme par Mobile Money sous 7 jours.$t$;

commit;
