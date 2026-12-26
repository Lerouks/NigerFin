-- Retour arrière de 00053_fins_de_ligne_des_textes.sql : remet chaque texte
-- d'avant la migration, seulement si la ligne porte encore la valeur posée
-- par 00053.
begin;

-- pib-croissance-et-recession : remet le texte d'avant la migration 00053.
update public.education_lessons
   set content = $t$Le produit intérieur brut, ou PIB, mesure la richesse créée dans un pays en une année.

1. **La croissance se calcule sur le PIB réel.** Il retire l'effet de la hausse des prix et ne mesure que les quantités produites.
2. **Le Niger a connu une forte croissance.** Mesurée par l'Institut national de la statistique, elle a atteint 6,9 % en 2025.
3. **Une récession fait reculer le PIB réel.** Au Niger, elle vient le plus souvent d'une chute des prix des matières premières ou d'une mauvaise saison des pluies.

Quand l'économie croît, les entreprises vendent en général davantage, et leurs bénéfices progressent.$t$
 where id = 'e19820d9-c47b-486a-8a00-5421cae21360'
   and content = $t$Le produit intérieur brut, ou PIB, mesure la richesse créée dans un pays en une année.

1. **La croissance se calcule sur le PIB réel.** Il retire l'effet de la hausse des prix et ne mesure que les quantités produites.
2. **Le Niger a connu une forte croissance.** L'Institut national de la statistique l'a mesurée à 6,9 % en 2025.
3. **Une récession fait reculer le PIB réel.** Au Niger, elle vient le plus souvent d'une chute des prix des matières premières ou d'une mauvaise saison des pluies.

Quand l'économie croît, les entreprises vendent en général davantage, et leurs bénéfices progressent.$t$;

-- construire-un-portefeuille-diversifie : remet le texte d'avant la migration 00053.
update public.education_lessons
   set content = $t$Diversifier, c'est répartir votre argent sur plusieurs placements, pour qu'un seul coup dur ne fasse pas tout perdre.

1. **Mélangez les types de placements.** Les actions apportent la croissance, les obligations la stabilité et l'argent disponible la sécurité.
2. **Variez les secteurs et les pays.** À la BRVM, choisissez des entreprises aux activités différentes, implantées dans plusieurs États de l'UEMOA.
3. **Rééquilibrez une ou deux fois par an.** Vendez en partie ce qui a beaucoup monté et rachetez ce qui a pris du retard, pour revenir à la répartition voulue.

Avec peu d'argent, un seul OPCVM diversifié peut suffire pour commencer.$t$
 where id = '25982d18-e744-4bff-9da3-6f6df0f6f629'
   and content = $t$Diversifier, c'est répartir votre argent sur plusieurs placements, pour qu'un seul coup dur ne fasse pas tout perdre.

1. **Mélangez les types de placements.** Les actions apportent la croissance, les obligations la stabilité et l'argent disponible la sécurité.
2. **Variez les secteurs et les pays.** À la BRVM, choisissez des entreprises aux activités différentes, implantées dans plusieurs États de l'UEMOA.
3. **Rééquilibrez une ou deux fois par an.** Vendez en partie ce qui a beaucoup monté et rachetez ce qui a pris du retard, pour revenir à la répartition voulue.

Pour commencer avec peu d'argent, un seul OPCVM diversifié peut suffire.$t$;

-- le-deficit-de-l-etat : remet le texte d'avant la migration 00053.
update public.education_lessons
   set quiz = $j$[{"bonne": 1, "choix": ["10 % du PIB", "2,5 % du PIB", "22,5 % du PIB"], "explication": "L'écart entre dépenses et recettes est de 100 milliards de FCFA. Rapporté aux 4 000 milliards de PIB, il représente 2,5 %, le niveau du Niger en 2025.", "question": "Un État perçoit 900 milliards de FCFA, dons compris, et dépense 1 000 milliards. Son PIB est de 4 000 milliards de FCFA. Quel est son déficit ?"}]$j$::jsonb
 where id = '4714d127-5e52-4f0f-a706-5247fe1b99a4'
   and quiz = $j$[{"bonne": 1, "choix": ["10 % du PIB", "2,5 % du PIB", "22,5 % du PIB"], "explication": "L'écart entre dépenses et recettes est de 100 milliards de FCFA. Rapporté aux 4 000 milliards de PIB, le déficit représente 2,5 %, le niveau du Niger en 2025.", "question": "Un État perçoit 900 milliards de FCFA, dons compris, et dépense 1 000 milliards. Son PIB vaut 4 000 milliards de FCFA. Quel est son déficit ?"}]$j$::jsonb;

-- les-formes-juridiques-au-niger : remet le texte d'avant la migration 00053.
update public.education_lessons
   set content = $t$La forme juridique décide de ce que vous risquez sur vos biens personnels et de la façon dont l'entreprise est dirigée.

1. **L'entreprise individuelle est la plus simple.** En revanche, vos biens personnels peuvent servir à payer les dettes de l'activité.
2. **SARL, SAS et SA limitent le risque aux apports.** La SARL demande un capital minimum de 1 000 000 FCFA, sauf loi nationale contraire ; la SA, 10 000 000 FCFA ; la SAS, un montant libre.
3. **Les sociétés cotées sont des SA.** La SAS, elle, n'a pas le droit de faire appel public à l'épargne, ni d'entrer en Bourse.

Faites vérifier vos statuts par un professionnel du droit.$t$
 where id = '6c87e09b-5690-4de6-ba6d-1bb840bbea0d'
   and content = $t$La forme juridique décide de ce que vous risquez sur vos biens personnels, ainsi que de la façon dont l'entreprise est dirigée.

1. **L'entreprise individuelle est la plus simple.** En revanche, vos biens personnels peuvent servir à payer les dettes de l'activité.
2. **SARL, SAS et SA limitent le risque aux apports.** La SARL demande un capital minimum de 1 000 000 FCFA, sauf loi nationale contraire ; la SA, 10 000 000 FCFA ; la SAS, un montant libre.
3. **Les sociétés cotées sont des SA.** La SAS, elle, n'a pas le droit de faire appel public à l'épargne, ni d'entrer en Bourse.

Faites vérifier vos statuts par un professionnel du droit.$t$;

-- somair : remet le texte d'avant la migration 00053.
update public.strategic_enterprises
   set detailed_description = $t$Créée en 1968, la SOMAÏR a été le principal producteur d’uranium du Niger. Contrôlée par le groupe Orano (anciennement Areva) jusqu’à sa nationalisation par l’État du Niger en 2025, elle exploitait le gisement d’Arlit, dans la région d’Agadez, par la méthode de lixiviation en tas et à ciel ouvert. En 2026, elle a été remplacée par la société publique TSUMCO SA, qui a reçu en août le permis d’exploitation du site. L’uranium a longtemps été la première exportation du pays.$t$
 where id = '4271685b-4d99-4045-8334-4a61fcc86cc5'
   and detailed_description = $t$Créée en 1968, la SOMAÏR a été le principal producteur de l’uranium du Niger. Contrôlée par le groupe Orano, ex-Areva, jusqu’à sa nationalisation par l’État du Niger en 2025, elle exploitait le gisement d’Arlit, dans la région d’Agadez, par la méthode de lixiviation en tas et à ciel ouvert. En 2026, elle a été remplacée par la société publique TSUMCO SA, qui a reçu en août le permis d’exploitation du site. Pendant longtemps, l’uranium a été la première exportation du pays.$t$;

-- niger-telecoms : remet le texte d'avant la migration 00053.
update public.strategic_enterprises
   set detailed_description = $t$Niger Telecoms est l'opérateur historique du pays, né en 2016 de la fusion de la SONITEL et de l'opérateur mobile SahelCom. Il propose le téléphone fixe, le mobile et l'accès à internet. Il gère aussi le réseau national en fibre optique, essentiel pour relier le pays.$t$
 where id = 'b001af73-dcd6-4ddb-8e27-9fe0ee61ec21'
   and detailed_description = $t$Niger Telecoms, opérateur historique du pays, est né en 2016 de la fusion de la SONITEL et de l'opérateur mobile SahelCom. Il propose le téléphone fixe, le mobile et l'accès à internet. Il gère aussi le réseau national en fibre optique, essentiel pour relier le pays.$t$;

-- sopamin : remet le texte d'avant la migration 00053.
update public.strategic_enterprises
   set detailed_description = $t$Créée en 2007, la SOPAMIN gère les participations de l'État du Niger dans les sociétés minières (uranium, or, charbon). Elle veille à la valorisation des ressources du sous-sol. Au nom de l'État, elle contrôle les opérateurs et vend sa part de la production.$t$
 where id = 'f97f58bc-9410-468d-84d6-f3ab520aba4f'
   and detailed_description = $t$Créée en 2007, la SOPAMIN gère les participations de l'État dans les sociétés minières du Niger (uranium, or, charbon). Elle veille à la valorisation des ressources du sous-sol. Au nom de l'État, elle contrôle les opérateurs et vend sa part de la production.$t$;

commit;
