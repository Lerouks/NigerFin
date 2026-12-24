-- Textes et faits relus le 23/12/2026 : fiches des entreprises, leçons d'Apprendre,
-- pages À propos et Publicité, marque « NFI REPORT » dans les textes des pages.
-- Chaque mise à jour vise une ligne par son id ET par la valeur exacte de la
-- colonne avant changement : si le texte a changé entre-temps, elle ne
-- s'applique pas. Aucune autre opération. Retour arrière :
-- supabase/retours/00049_retour.sql (remet les valeurs exactes d'avant).
-- Sources des faits : rapports ITIE Niger 2013 (eiti.org) et 2023 (itieniger.ne)
-- pour la SOPAMIN ; profil pays du Niger de l'UIT et Banque mondiale pour Niger
-- Telecoms ; loi n° 2013-24 du 6 mai 2013 (ANPER) pour la NIGELEC ; comptes
-- économiques rapides 2025 de l'INS pour la BAGRI et les leçons ; page « À
-- propos » de www.nigelec.ne pour l'actionnariat de la NIGELEC ; World Nuclear
-- News, Al Jazeera, mining.com.au, Financial Afrik et Sikafinance pour la
-- SOMAÏR et TSUMCO SA. Leçons : décisions du Conseil des ministres de l'UMOA
-- n° 19 du 29/12/2025 (taux de l'usure, bceao.int) et n° CM/UMOA/016/09/2014
-- (épargne réglementée, cb-umoa.org) ; brvm.org (indices, cote officielle,
-- horaires de cotation, règles de négociation) ; ngxgroup.com ; glossaire de
-- l'AMMC (ammc.ma) pour le MASI ; Acte uniforme OHADA relatif au droit des
-- sociétés commerciales et du GIE, révisé le 30 janvier 2014 ; World Nuclear
-- News et AFP pour Imouraren.
-- Leçons : règle du 26/11/2026, aucun chiffre antérieur à 2025 ni chiffre
-- incertain. Un chiffre visé part avec sa proposition ; il n'est corrigé que
-- d'après une source officielle citée ou par un calcul exact. Les dates
-- d'événements (création, fermeture, loi) restent.
-- Vérification après passage : les lignes visées doivent porter les nouvelles
-- valeurs (par exemple : select founded_year from public.strategic_enterprises
-- where slug = 'sopamin', qui doit donner 2007).
begin;

-- D1 : SOPAMIN créée par l'ordonnance n° 2007-003 du 17 août 2007 (rapports ITIE Niger 2013 et 2023).
update public.strategic_enterprises
   set founded_year = 2007
 where id = 'f97f58bc-9410-468d-84d6-f3ab520aba4f'
   and founded_year = 2006;

-- D1 et X59 : l'année 2007 ; la négociation des contrats, absente des missions publiées par l'ITIE, est retirée (un seul « et » par phrase).
update public.strategic_enterprises
   set detailed_description = $t$Créée en 2007, la SOPAMIN gère les participations de l'État du Niger dans les sociétés minières (uranium, or, charbon). Elle veille à la valorisation des ressources du sous-sol. Au nom de l'État, elle contrôle les opérateurs et vend sa part de la production.$t$
 where id = 'f97f58bc-9410-468d-84d6-f3ab520aba4f'
   and detailed_description = $t$Créée en 2006, la SOPAMIN gère les participations de l'État du Niger dans les sociétés minières (uranium, or, charbon). Elle veille à la valorisation des ressources du sous-sol. Au nom de l'État, elle négocie et suit les contrats miniers, contrôle les opérateurs et vend sa part de la production.$t$;

-- D3 : le nom complet répétait le nom (« Niger Telecoms (ex-SONITEL) » sous « Niger Telecoms »).
update public.strategic_enterprises
   set full_name = null
 where id = 'b001af73-dcd6-4ddb-8e27-9fe0ee61ec21'
   and full_name = $t$Niger Telecoms (ex-SONITEL)$t$;

-- D3 : né en 2016 de la fusion de la SONITEL et de SahelCom (profil pays du Niger, UIT ; Banque mondiale).
update public.strategic_enterprises
   set description = $t$Niger Telecoms est l'opérateur historique du pays, né de la fusion de la SONITEL et de SahelCom. Il propose le fixe, le mobile et internet. Il gère aussi le réseau national en fibre optique.$t$
 where id = 'b001af73-dcd6-4ddb-8e27-9fe0ee61ec21'
   and description = $t$Niger Telecoms est l'opérateur historique du pays, né de la SONITEL. Il propose le fixe, le mobile et internet, et gère le réseau national en fibre optique.$t$;

-- D3 : la même origine dans le texte détaillé, une phrase vague retirée (un seul « et » par phrase).
update public.strategic_enterprises
   set detailed_description = $t$Niger Telecoms est l'opérateur historique du pays, né en 2016 de la fusion de la SONITEL et de l'opérateur mobile SahelCom. Il propose le téléphone fixe, le mobile et l'accès à internet. Il gère aussi le réseau national en fibre optique, essentiel pour relier le pays.$t$
 where id = 'b001af73-dcd6-4ddb-8e27-9fe0ee61ec21'
   and detailed_description = $t$Niger Telecoms est l'opérateur historique du pays, né en 2016 de la restructuration de la SONITEL. Il propose le téléphone fixe, le mobile et l'accès à internet, et participe au développement du numérique. Il gère aussi le réseau national en fibre optique, essentiel pour relier le pays.$t$;

-- D3 : le point clé dit les deux sociétés d'origine.
update public.strategic_enterprises
   set key_facts = $j$[{"label": "Origine", "value": "SONITEL et SahelCom"}, {"label": "Offre", "value": "Fixe, mobile, internet"}, {"label": "Fibre", "value": "Réseau national"}]$j$::jsonb
 where id = 'b001af73-dcd6-4ddb-8e27-9fe0ee61ec21'
   and key_facts = $j$[{"label": "Prédécesseur", "value": "SONITEL"}, {"label": "Offre", "value": "Fixe, mobile, internet"}, {"label": "Fibre", "value": "Réseau national"}]$j$::jsonb;

-- D4 : l'électrification rurale relève de l'ANPER (loi n° 2013-24 du 6 mai 2013) ; « développe le solaire », effort du moment écrit au présent, est retiré.
update public.strategic_enterprises
   set description = $t$La NIGELEC produit, transporte et distribue l'électricité au Niger.$t$
 where id = '9695e3e7-51d6-42dc-b388-7223c1546def'
   and description = $t$La NIGELEC produit, transporte et distribue l'électricité au Niger, pilote l'électrification rurale et développe le solaire.$t$;

-- D4 et X59 : seule reste la phrase vérifiée ; l'électrification rurale, les importations et la diversification, sans date ni source, sont retirées.
update public.strategic_enterprises
   set detailed_description = $t$Créée en 1968, la NIGELEC est l'opérateur national de production, transport et distribution d'électricité au Niger.$t$
 where id = '9695e3e7-51d6-42dc-b388-7223c1546def'
   and detailed_description = $t$Créée en 1968, la NIGELEC est l'opérateur national de production, transport et distribution d'électricité au Niger. Elle assure l'accès à l'énergie sur l'ensemble du territoire et pilote les projets d'électrification rurale. Le Niger importe une part significative de son électricité depuis le Nigeria via la ligne d'interconnexion. La NIGELEC est au cœur des efforts de diversification énergétique du pays, notamment via le solaire et les centrales thermiques.$t$;

-- D4 : le point clé « Import : Depuis le Nigeria », fait du moment, est retiré.
update public.strategic_enterprises
   set key_facts = $j$[{"label": "Statut", "value": "Opérateur public"}, {"label": "Sources", "value": "Thermique, solaire"}]$j$::jsonb
 where id = '9695e3e7-51d6-42dc-b388-7223c1546def'
   and key_facts = $j$[{"label": "Statut", "value": "Opérateur public"}, {"label": "Import", "value": "Depuis le Nigeria"}, {"label": "Sources", "value": "Thermique, solaire"}]$j$::jsonb;

-- Actionnariat : la page « À propos » de www.nigelec.ne (lue le 23/12/2026) donne 99,38 % du capital à l'État du Niger, ce que « 100 % (nationalisée en 2025) » contredisait.
update public.strategic_enterprises
   set ownership = $t$État du Niger : 99,38 %$t$
 where id = '9695e3e7-51d6-42dc-b388-7223c1546def'
   and ownership = $t$État du Niger 100% (nationalisée en 2025)$t$;

-- D16 : plus de chiffre figé ; 47,4 % est la part de tout le secteur primaire (INS, comptes rapides 2025).
update public.strategic_enterprises
   set detailed_description = $t$Créée en 2010, la BAGRI est une banque dédiée au financement de l'agriculture et du monde rural. Elle prête aux exploitants et aux coopératives, avec des crédits calés sur les saisons. Au Niger, le secteur primaire, porté par l'agriculture et l'élevage, est le premier de l'économie : la BAGRI finance donc un secteur clé.$t$
 where id = '58a4a504-0077-48b9-90e9-2bee4891abde'
   and detailed_description = $t$Créée en 2010, la BAGRI est une banque dédiée au financement de l'agriculture et du monde rural. Elle prête aux exploitants et aux coopératives, avec des crédits calés sur les saisons. Au Niger, l'agriculture et l'élevage font 47,4 % du PIB (INS, 2025) : la BAGRI finance donc un secteur clé.$t$;

-- D16 : le point clé sans chiffre figé.
update public.strategic_enterprises
   set key_facts = $j$[{"label": "Mission", "value": "Crédit agricole"}, {"label": "Clients", "value": "Filière agricole"}, {"label": "Agriculture", "value": "Premier secteur"}]$j$::jsonb
 where id = '58a4a504-0077-48b9-90e9-2bee4891abde'
   and key_facts = $j$[{"label": "Mission", "value": "Crédit agricole"}, {"label": "Clients", "value": "Filière agricole"}, {"label": "Agriculture", "value": "47,4 % du PIB"}]$j$::jsonb;

-- Actionnariat : la nationalisation décidée en juin 2025 est confirmée (World Nuclear News, Al Jazeera), mais aucune source sûre ne donne la part exacte de l'État ; en août 2026, l'exploitation est passée à TSUMCO SA, société publique (mining.com.au). La colonne, facultative, est vidée.
update public.strategic_enterprises
   set ownership = null
 where id = '4271685b-4d99-4045-8334-4a61fcc86cc5'
   and ownership = $t$État du Niger 100% (nationalisée en 2025)$t$;

-- TSUMCO SA, société publique créée en mai 2026, remplace la SOMAÏR (Financial Afrik, 21/05/2026 ; World Nuclear News, 26/08/2026) ; le 21/08/2026, le Conseil des ministres lui a attribué le permis d'exploitation « In Azaoua », à Arlit (World Nuclear News ; Sikafinance, 24/08/2026). La fiche passe au passé ; rien d'autre ne change.
update public.strategic_enterprises
   set description = $t$La SOMAÏR a été le principal producteur d’uranium du Niger à partir de 1971. Contrôlée par le groupe Orano jusqu’à sa nationalisation en 2025, elle exploitait le gisement d’Arlit. Elle a été remplacée en 2026 par la société publique TSUMCO SA.$t$
 where id = '4271685b-4d99-4045-8334-4a61fcc86cc5'
   and description = $t$La SOMAÏR est le principal producteur d'uranium du Niger depuis 1971. Contrôlée par le groupe Orano jusqu'à sa nationalisation en 2025, elle exploite le gisement d'Arlit.$t$;

-- Même mise à jour dans le texte détaillé : TSUMCO SA remplace la SOMAÏR et a reçu en août 2026 le permis d'exploitation du site d'Arlit (Financial Afrik ; World Nuclear News ; Sikafinance).
update public.strategic_enterprises
   set detailed_description = $t$Créée en 1968, la SOMAÏR a été le principal producteur d’uranium du Niger. Contrôlée par le groupe Orano (anciennement Areva) jusqu’à sa nationalisation par l’État du Niger en 2025, elle exploitait le gisement d’Arlit, dans la région d’Agadez, par la méthode de lixiviation en tas et à ciel ouvert. En 2026, elle a été remplacée par la société publique TSUMCO SA, qui a reçu en août le permis d’exploitation du site. L’uranium a longtemps été la première exportation du pays.$t$
 where id = '4271685b-4d99-4045-8334-4a61fcc86cc5'
   and detailed_description = $t$Créée en 1968, la SOMAÏR est le principal producteur d'uranium du Niger. Contrôlée par le groupe Orano (anciennement Areva) jusqu'à sa nationalisation par l'État du Niger en 2025, elle exploite le gisement d'Arlit, dans la région d'Agadez, par la méthode de lixiviation en tas et à ciel ouvert. L'uranium a longtemps été la première exportation du pays.$t$;

-- D11 : inflation, 2025 seulement.
update public.education_lessons
   set content = $t$L'inflation est la hausse générale et durable des prix : chaque franc CFA permet d'acheter un peu moins qu'avant.

1. **Elle varie beaucoup au Niger.** Mesurés par l'Institut national de la statistique, les prix y ont baissé de 4,7 % en moyenne en 2025.
2. **Elle vient souvent de l'étranger.** Le Niger importe une grande part de ce qu'il consomme : quand les cours mondiaux montent, les prix locaux suivent.
3. **Elle ronge l'argent qui dort.** Avec des prix en hausse de 5 %, 1 000 000 FCFA gardés chez vous n'achètent plus que l'équivalent d'environ 950 000 FCFA d'avant.

Pour protéger votre épargne, placez-la à un taux plus élevé que l'inflation.$t$,
       updated_at = now()
 where id = 'ead7d932-030f-4504-b8b0-6de41d41c814'
   and content = $t$L'inflation est la hausse générale et durable des prix : chaque franc CFA permet d'acheter un peu moins qu'avant.

1. **Elle varie beaucoup au Niger.** Mesurés par l'Institut national de la statistique, les prix y ont augmenté de 9,1 % en moyenne en 2024, puis baissé de 4,7 % en 2025.
2. **Elle vient souvent de l'étranger.** Le Niger importe une grande part de ce qu'il consomme : quand les cours mondiaux montent, les prix locaux suivent.
3. **Elle ronge l'argent qui dort.** Avec des prix en hausse de 5 %, 1 000 000 FCFA gardés chez vous n'achètent plus que l'équivalent d'environ 950 000 FCFA d'avant.

Pour protéger votre épargne, placez-la à un taux plus élevé que l'inflation.$t$;

-- D11 : croissance, 2025 seulement.
update public.education_lessons
   set content = $t$Le produit intérieur brut, ou PIB, mesure la richesse créée dans un pays en une année.

1. **La croissance se calcule sur le PIB réel.** Il retire l'effet de la hausse des prix et ne mesure que les quantités produites.
2. **Le Niger a connu une forte croissance.** Mesurée par l'Institut national de la statistique, elle a atteint 6,9 % en 2025.
3. **Une récession fait reculer le PIB réel.** Au Niger, elle vient le plus souvent d'une chute des prix des matières premières ou d'une mauvaise saison des pluies.

Quand l'économie croît, les entreprises vendent en général davantage, et leurs bénéfices progressent.$t$,
       updated_at = now()
 where id = 'e19820d9-c47b-486a-8a00-5421cae21360'
   and content = $t$Le produit intérieur brut, ou PIB, mesure la richesse créée dans un pays en une année.

1. **La croissance se calcule sur le PIB réel.** Il retire l'effet de la hausse des prix et ne mesure que les quantités produites.
2. **Le Niger a connu une forte croissance.** Mesurée par l'Institut national de la statistique, elle a atteint 8,3 % en 2024, puis 6,9 % en 2025.
3. **Une récession fait reculer le PIB réel.** Au Niger, elle vient le plus souvent d'une chute des prix des matières premières ou d'une mauvaise saison des pluies.

Quand l'économie croît, les entreprises vendent en général davantage, et leurs bénéfices progressent.$t$;

-- D11 : taux de couverture, 2025 seulement.
update public.education_lessons
   set content = $t$Le taux de couverture dit quelle part de ses achats à l'étranger un pays paie avec ce qu'il y vend.

1. **Il rapporte les exportations aux importations.** À 100 %, les ventes à l'étranger couvrent la totalité des achats.
2. **Au Niger, il a atteint 81,5 % en 2025.** Mesuré par l'Institut national de la statistique, il signifie que pour 100 FCFA d'achats à l'étranger, le pays a vendu pour 81,5 FCFA.
3. **Sous 100 %, l'écart se finance autrement.** D'autres entrées d'argent le comblent : dons, prêts, investissements ou argent envoyé par la diaspora.

Quand ce taux monte, les ventes à l'étranger progressent plus vite que les achats.$t$,
       updated_at = now()
 where id = '3a0fdff2-406d-429d-b424-150b3bf20a19'
   and content = $t$Le taux de couverture dit quelle part de ses achats à l'étranger un pays paie avec ce qu'il y vend.

1. **Il rapporte les exportations aux importations.** À 100 %, les ventes à l'étranger couvrent la totalité des achats.
2. **Au Niger, il a gagné 23 points en un an.** L'Institut national de la statistique le chiffre à 81,5 % en 2025, contre 58,5 % en 2024 : pour 100 FCFA d'achats à l'étranger, le pays a vendu pour 81,5 FCFA.
3. **Sous 100 %, l'écart se finance autrement.** D'autres entrées d'argent le comblent : dons, prêts, investissements ou argent envoyé par la diaspora.

Quand ce taux monte, les ventes à l'étranger progressent plus vite que les achats.$t$;

-- D11 : déficit, 2025 seulement.
update public.education_lessons
   set content = $t$Quand l'État dépense plus qu'il ne perçoit en une année, l'écart s'appelle le déficit.

1. **L'État emprunte la différence.** Ces prêts s'ajoutent à sa dette, sur laquelle il paie des intérêts chaque année.
2. **Il se mesure en part du PIB.** L'Institut national de la statistique le chiffre au Niger à 2,5 % du PIB (la richesse produite en un an) en 2025, dons compris.
3. **Les dons le réduisent.** Versés sans remboursement par des partenaires, ils comptent dans les recettes. Hors dons, le déficit du Niger a atteint 4,6 % du PIB en 2025.

Un déficit qui recule signifie que la dette de l'État augmente moins vite.$t$,
       updated_at = now()
 where id = '4714d127-5e52-4f0f-a706-5247fe1b99a4'
   and content = $t$Quand l'État dépense plus qu'il ne perçoit en une année, l'écart s'appelle le déficit.

1. **L'État emprunte la différence.** Ces prêts s'ajoutent à sa dette, sur laquelle il paie des intérêts chaque année.
2. **Il se mesure en part du PIB.** L'Institut national de la statistique le chiffre au Niger à 2,5 % du PIB (la richesse produite en un an) en 2025, dons compris, contre 4,3 % en 2024.
3. **Les dons le réduisent.** Versés sans remboursement par des partenaires, ils comptent dans les recettes. Hors dons, le déficit du Niger a atteint 4,6 % du PIB en 2025.

Un déficit qui recule signifie que la dette de l'État augmente moins vite.$t$;

-- D25 : un OPCVM n'est pas forcément diversifié.
update public.education_lessons
   set content = $t$Diversifier, c'est répartir votre argent sur plusieurs placements, pour qu'un seul coup dur ne fasse pas tout perdre.

1. **Mélangez les types de placements.** Les actions apportent la croissance, les obligations la stabilité et l'argent disponible la sécurité.
2. **Variez les secteurs et les pays.** À la BRVM, choisissez des entreprises aux activités différentes, implantées dans plusieurs États de l'UEMOA.
3. **Rééquilibrez une ou deux fois par an.** Vendez en partie ce qui a beaucoup monté et rachetez ce qui a pris du retard, pour revenir à la répartition voulue.

Avec peu d'argent, un seul OPCVM diversifié peut suffire pour commencer.$t$,
       updated_at = now()
 where id = '25982d18-e744-4bff-9da3-6f6df0f6f629'
   and content = $t$Diversifier, c'est répartir votre argent sur plusieurs placements, pour qu'un seul coup dur ne fasse pas tout perdre.

1. **Mélangez les types de placements.** Les actions apportent la croissance, les obligations la stabilité et l'argent disponible la sécurité.
2. **Variez les secteurs et les pays.** À la BRVM, choisissez des entreprises aux activités différentes, implantées dans plusieurs États de l'UEMOA.
3. **Rééquilibrez une ou deux fois par an.** Vendez en partie ce qui a beaucoup monté et rachetez ce qui a pris du retard, pour revenir à la répartition voulue.

Avec peu d'argent, un seul fonds diversifié, appelé OPCVM, peut suffire pour commencer.$t$;

-- D26 : « nouveau » vieillirait.
update public.education_lessons
   set content = $t$Au Niger, les règles fiscales sont réunies dans le Code général des impôts, en vigueur depuis le 1er janvier 2026.

1. **L'impôt sur les traitements et salaires (ITS) est retenu à la source.** Son barème est progressif : chaque tranche du salaire imposable du mois a son propre taux, de 1 % à 35 %.
2. **Le taux normal de TVA est de 19 %.** Elle est payée par le consommateur et collectée par les entreprises.
3. **Les sociétés paient 30 % sur leur bénéfice imposable.** C'est le taux général, ramené à 26 % pour certaines activités.

Une loi de finances peut modifier ces taux : vérifiez-les avant toute décision.$t$,
       updated_at = now()
 where id = '0949e475-bb86-4a38-84a7-53bf2c9cd575'
   and content = $t$Au Niger, les règles fiscales sont réunies dans un nouveau Code général des impôts, en vigueur depuis le 1er janvier 2026.

1. **L'impôt sur les traitements et salaires (ITS) est retenu à la source.** Son barème est progressif : chaque tranche du salaire imposable du mois a son propre taux, de 1 % à 35 %.
2. **Le taux normal de TVA est de 19 %.** Elle est payée par le consommateur et collectée par les entreprises.
3. **Les sociétés paient 30 % sur leur bénéfice imposable.** C'est le taux général, ramené à 26 % pour certaines activités.

Une loi de finances peut modifier ces taux : vérifiez-les avant toute décision.$t$;

-- D19 : « milliards de FCFA », comme ailleurs sur le site.
update public.education_lessons
   set quiz = $j$[{"bonne": 0, "choix": ["80 %", "125 %", "20 %"], "explication": "Le taux de couverture divise les exportations par les importations : 80 sur 100 donne 80 %. Les ventes paient 80 % des achats, et le reste se finance autrement.", "question": "Un pays exporte pour 80 milliards de FCFA et importe pour 100 milliards. Quel est son taux de couverture ?"}]$j$::jsonb,
       updated_at = now()
 where id = '3a0fdff2-406d-429d-b424-150b3bf20a19'
   and quiz = $j$[{"bonne": 0, "choix": ["80 %", "125 %", "20 %"], "explication": "Le taux de couverture divise les exportations par les importations : 80 sur 100 donne 80 %. Les ventes paient 80 % des achats, et le reste se finance autrement.", "question": "Un pays exporte pour 80 milliards FCFA et importe pour 100 milliards. Quel est son taux de couverture ?"}]$j$::jsonb;

-- D19 : « milliards de FCFA », comme ailleurs sur le site.
update public.education_lessons
   set quiz = $j$[{"bonne": 1, "choix": ["10 % du PIB", "2,5 % du PIB", "22,5 % du PIB"], "explication": "L'écart entre dépenses et recettes est de 100 milliards de FCFA. Rapporté aux 4 000 milliards de PIB, il représente 2,5 %, le niveau du Niger en 2025.", "question": "Un État perçoit 900 milliards de FCFA, dons compris, et dépense 1 000 milliards. Son PIB est de 4 000 milliards de FCFA. Quel est son déficit ?"}]$j$::jsonb,
       updated_at = now()
 where id = '4714d127-5e52-4f0f-a706-5247fe1b99a4'
   and quiz = $j$[{"bonne": 1, "choix": ["10 % du PIB", "2,5 % du PIB", "22,5 % du PIB"], "explication": "L'écart entre dépenses et recettes est de 100 milliards FCFA. Rapporté aux 4 000 milliards de PIB, il représente 2,5 %, le niveau du Niger en 2025.", "question": "Un État perçoit 900 milliards FCFA, dons compris, et dépense 1 000 milliards. Son PIB est de 4 000 milliards FCFA. Quel est son déficit ?"}]$j$::jsonb;

-- Règle du 26/11/2026 : le recul de 2024 quitte l'encadré « Le chiffre », qui garde la hausse de 2025 et sa source (INS).
update public.education_lessons
   set content = $t$Investir dans l'immobilier, c'est acheter un terrain ou un bâtiment pour en tirer un loyer, une plus-value à la revente, ou les deux.

### Ce que l'immobilier peut rapporter

- **Des loyers**, versés chaque mois par les locataires.
- **Une plus-value**, si le bien prend de la valeur avec le temps.
- **Un effet de levier** : un crédit permet d'acheter un bien plus cher que votre seule épargne.
- **Une protection contre l'inflation**, car les loyers et les prix des biens suivent souvent la hausse des prix.

### Les différents types de biens

- **Le logement** : des maisons ou des appartements, loués à des particuliers.
- **Le commerce et les bureaux** : des boutiques et des locaux loués à des entreprises.
- **Le terrain** : une parcelle achetée pour bâtir ou pour revendre plus tard.
- **La location meublée** : des loyers souvent plus élevés, mais une gestion plus exigeante.

### Calculer le rendement brut

Le rendement brut compare les loyers d'une année au prix d'achat :

**Rendement brut = loyers annuels ÷ prix d'achat × 100**

Par exemple, un bien acheté 50 millions de FCFA et loué 400 000 FCFA par mois rapporte 4 800 000 FCFA de loyers par an. Son rendement brut est de 4 800 000 ÷ 50 000 000 × 100, soit 9,6 %.

Le rendement net retire ensuite les frais : entretien, impôts, assurance et mois sans locataire. Il est toujours plus bas que le rendement brut.

<figure data-type="chiffre" data-titre="Le chiffre au Niger" data-legende="L’activité de la construction a progressé de 9,9 % en 2025." data-source="Comptes économiques rapides 2025, Institut national de la statistique (INS).">
<data value="2025">+9,9 %</data>
</figure>

### Les étapes d'un achat

1. **Fixez votre budget**, avec votre épargne et, si besoin, un crédit.
2. **Choisissez l'emplacement** : c'est lui qui fait le loyer et la revente.
3. **Vérifiez la situation juridique du bien** : au Niger, le titre foncier est le document qui protège le mieux le propriétaire.
4. **Calculez le rendement** attendu, brut puis net.
5. **Financez l'achat** en prévoyant les droits et les frais.
6. **Gérez le bien** vous-même ou confiez-le à un gestionnaire.

Les prix et les loyers varient fortement d'un quartier à l'autre : faites estimer le bien et vérifier ses papiers par un notaire avant d'acheter.

Cette leçon donne une information générale et ne constitue pas un conseil personnalisé.

### À retenir

1. **L'immobilier rapporte des loyers et une plus-value**, et un crédit peut aider à acheter.
2. **Le rendement brut se calcule simplement** : les loyers d'une année divisés par le prix d'achat.
3. **Vérifiez toujours le titre foncier** avant d'acheter un bien au Niger.
$t$,
       updated_at = now()
 where id = '1fc01698-36df-41d5-886c-bf31b539b668'
   and content = $t$Investir dans l'immobilier, c'est acheter un terrain ou un bâtiment pour en tirer un loyer, une plus-value à la revente, ou les deux.

### Ce que l'immobilier peut rapporter

- **Des loyers**, versés chaque mois par les locataires.
- **Une plus-value**, si le bien prend de la valeur avec le temps.
- **Un effet de levier** : un crédit permet d'acheter un bien plus cher que votre seule épargne.
- **Une protection contre l'inflation**, car les loyers et les prix des biens suivent souvent la hausse des prix.

### Les différents types de biens

- **Le logement** : des maisons ou des appartements, loués à des particuliers.
- **Le commerce et les bureaux** : des boutiques et des locaux loués à des entreprises.
- **Le terrain** : une parcelle achetée pour bâtir ou pour revendre plus tard.
- **La location meublée** : des loyers souvent plus élevés, mais une gestion plus exigeante.

### Calculer le rendement brut

Le rendement brut compare les loyers d'une année au prix d'achat :

**Rendement brut = loyers annuels ÷ prix d'achat × 100**

Par exemple, un bien acheté 50 millions de FCFA et loué 400 000 FCFA par mois rapporte 4 800 000 FCFA de loyers par an. Son rendement brut est de 4 800 000 ÷ 50 000 000 × 100, soit 9,6 %.

Le rendement net retire ensuite les frais : entretien, impôts, assurance et mois sans locataire. Il est toujours plus bas que le rendement brut.

<figure data-type="chiffre" data-titre="Le chiffre au Niger" data-legende="L'activité de la construction a reculé de 4,9 % en 2024, puis progressé de 9,9 % en 2025." data-source="Comptes économiques rapides 2025, Institut national de la statistique (INS).">
<data value="2024">−4,9 %</data>
<data value="2025">+9,9 %</data>
</figure>

### Les étapes d'un achat

1. **Fixez votre budget**, avec votre épargne et, si besoin, un crédit.
2. **Choisissez l'emplacement** : c'est lui qui fait le loyer et la revente.
3. **Vérifiez la situation juridique du bien** : au Niger, le titre foncier est le document qui protège le mieux le propriétaire.
4. **Calculez le rendement** attendu, brut puis net.
5. **Financez l'achat** en prévoyant les droits et les frais.
6. **Gérez le bien** vous-même ou confiez-le à un gestionnaire.

Les prix et les loyers varient fortement d'un quartier à l'autre : faites estimer le bien et vérifier ses papiers par un notaire avant d'acheter.

Cette leçon donne une information générale et ne constitue pas un conseil personnalisé.

### À retenir

1. **L'immobilier rapporte des loyers et une plus-value**, et un crédit peut aider à acheter.
2. **Le rendement brut se calcule simplement** : les loyers d'une année divisés par le prix d'achat.
3. **Vérifiez toujours le titre foncier** avant d'acheter un bien au Niger.
$t$;

-- Règle du 26/11/2026 : le tableau du paysage (nombre d'IMF, clients, encours, sans date ni source) et les montants, durées, taux et tailles de groupe types sont retirés.
update public.education_lessons
   set content = $t$## La microfinance au Niger

La microfinance joue un rôle crucial dans l'inclusion financière au Niger, touchant des populations exclues du système bancaire classique.

### Qu'est-ce que la microfinance ?

La microfinance offre des services financiers adaptés aux personnes à faibles revenus :
- **Microcrédit** : petits prêts pour activités génératrices de revenus
- **Micro-épargne** : produits d'épargne accessibles
- **Micro-assurance** : couverture des risques basiques
- **Transferts** : envoi et réception d'argent

### Le paysage de la microfinance au Niger

**Principales IMF** :
- **ASUSU SA** : la plus grande, spécialisée en milieu rural
- **Yarda** : crédit aux femmes entrepreneures
- **MCPEC** : mutuelle d'épargne et de crédit

### Produits de microcrédit

#### Crédit individuel
- Garantie : caution solidaire ou nantissement

#### Crédit de groupe (solidarité)
- Garantie mutuelle entre les membres
- Montants croissants si bon remboursement
- Très utilisé par les femmes commerçantes

#### Crédit agricole
- Adapté au calendrier des récoltes
- Remboursement après la vente des récoltes
- Crucial pour les paysans nigériens

### Un régime fiscal favorable (LF 2026)

Les institutions de microfinance et leurs clients bénéficient au Niger d'un cadre fiscal privilégié, confirmé par la Loi de Finances 2026 :

**Pour l'épargnant.** Les intérêts perçus sur les **comptes ouverts dans un Système Financier Décentralisé (SFD)**, appellation officielle des IMF dans la zone UEMOA, sont **exonérés** de l'Impôt sur le Revenu des Capitaux Mobiliers (IRCM). Concrètement, quand une institution de microfinance vous verse des intérêts sur votre compte d'épargne, aucune retenue fiscale n'est effectuée (article 180).

**Pour l'institution.** Les **institutions mutualistes ou coopératives d'épargne et de crédit** sont exonérées de l'Impôt sur les Sociétés (Article 6). Cette exonération soutient leur mission d'inclusion financière et explique en partie leur capacité à pratiquer des conditions adaptées aux populations à faibles revenus.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 6 et 180.)

### Défis du secteur

- Taux d'intérêt encore élevés
- Couverture géographique insuffisante
- Surendettement de certains emprunteurs
- Besoin de digitalisation

### Avertissement

Les produits mentionnés dans cette leçon sont présentés tels qu'ils existaient à la date de rédaction (avril 2026). Ils dépendent de la politique commerciale de chaque institution et des orientations réglementaires de la BCEAO. Les règles fiscales peuvent être modifiées par une future loi de finances. Avant de souscrire un produit d'épargne ou un microcrédit, vérifiez les conditions en vigueur auprès de l'institution concernée et assurez-vous qu'elle dispose d'un agrément officiel. Cette leçon fournit une information générale et ne constitue pas un conseil financier personnalisé.$t$,
       updated_at = now()
 where id = '7676c412-f385-42d7-bb06-278e099949bd'
   and content = $t$## La microfinance au Niger

La microfinance joue un rôle crucial dans l'inclusion financière au Niger, touchant des populations exclues du système bancaire classique.

### Qu'est-ce que la microfinance ?

La microfinance offre des services financiers adaptés aux personnes à faibles revenus :
- **Microcrédit** : petits prêts pour activités génératrices de revenus
- **Micro-épargne** : produits d'épargne accessibles
- **Micro-assurance** : couverture des risques basiques
- **Transferts** : envoi et réception d'argent

### Le paysage de la microfinance au Niger

<table>
<thead>
<tr>
<th>Indicateur</th>
<th>Valeur</th>
</tr>
</thead>
<tbody>
<tr>
<td>Nombre d'IMF agréées</td>
<td>~50</td>
</tr>
<tr>
<td>Clients desservis</td>
<td>~1,5 million</td>
</tr>
<tr>
<td>Encours de crédit</td>
<td>~80 milliards FCFA</td>
</tr>
<tr>
<td>Encours d'épargne</td>
<td>~60 milliards FCFA</td>
</tr>
</tbody>
</table>

**Principales IMF** :
- **ASUSU SA** : la plus grande, spécialisée en milieu rural
- **Yarda** : crédit aux femmes entrepreneures
- **MCPEC** : mutuelle d'épargne et de crédit

### Produits de microcrédit

#### Crédit individuel
- 50 000 à 5 000 000 FCFA
- Durée : 3-24 mois
- Taux : 15-24% par an
- Garantie : caution solidaire ou nantissement

#### Crédit de groupe (solidarité)
- Groupes de 5-10 personnes
- Garantie mutuelle entre les membres
- Montants croissants si bon remboursement
- Très utilisé par les femmes commerçantes

#### Crédit agricole
- Adapté au calendrier des récoltes
- Remboursement après la vente des récoltes
- Crucial pour les paysans nigériens

### Un régime fiscal favorable (LF 2026)

Les institutions de microfinance et leurs clients bénéficient au Niger d'un cadre fiscal privilégié, confirmé par la Loi de Finances 2026 :

**Pour l'épargnant.** Les intérêts perçus sur les **comptes ouverts dans un Système Financier Décentralisé (SFD)**, appellation officielle des IMF dans la zone UEMOA, sont **exonérés** de l'Impôt sur le Revenu des Capitaux Mobiliers (IRCM). Concrètement, quand une institution de microfinance vous verse des intérêts sur votre compte d'épargne, aucune retenue fiscale n'est effectuée (article 180).

**Pour l'institution.** Les **institutions mutualistes ou coopératives d'épargne et de crédit** sont exonérées de l'Impôt sur les Sociétés (Article 6). Cette exonération soutient leur mission d'inclusion financière et explique en partie leur capacité à pratiquer des conditions adaptées aux populations à faibles revenus.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 6 et 180.)

### Défis du secteur

- Taux d'intérêt encore élevés
- Couverture géographique insuffisante
- Surendettement de certains emprunteurs
- Besoin de digitalisation

### Avertissement

Les données chiffrées, les taux pratiqués par les IMF et les produits mentionnés dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils évoluent selon la politique commerciale de chaque institution et les orientations réglementaires de la BCEAO. Les règles fiscales peuvent être modifiées par une future loi de finances. Avant de souscrire un produit d'épargne ou un microcrédit, vérifiez les conditions en vigueur auprès de l'institution concernée et assurez-vous qu'elle dispose d'un agrément officiel. Cette leçon fournit une information générale et ne constitue pas un conseil financier personnalisé.$t$;

-- Règle du 26/11/2026 : la certification datée de mai 2024, le tarif de Wave (non vérifié au Niger) et la section des frais typiques (montants sans date ni source, avec sa note) sont retirés.
update public.education_lessons
   set content = $t$## Le mobile money : la révolution financière

Le mobile money a transformé l'accès aux services financiers en Afrique. Au Niger, c'est devenu un outil incontournable du quotidien.

### Qu'est-ce que le mobile money ?

Le mobile money permet d'effectuer des transactions financières via un téléphone portable, sans avoir besoin d'un compte bancaire. Il suffit d'un numéro de téléphone et d'une pièce d'identité.

### Les opérateurs au Niger

<table>
<thead>
<tr>
<th>Opérateur</th>
<th>Service / wallet</th>
<th>Particularité</th>
</tr>
</thead>
<tbody>
<tr>
<td>Moov Africa</td>
<td>Moov Money</td>
<td>Intégré à l'écosystème Moov</td>
</tr>
<tr>
<td>Airtel</td>
<td>Airtel Money</td>
<td>Réseau d'agents important</td>
</tr>
<tr>
<td>Zamani</td>
<td>Zamani Cash</td>
<td>Opérateur local, en développement</td>
</tr>
<tr>
<td>NITA</td>
<td>MyNITA</td>
<td>Fintech nigérienne (NITA S.A., créée en 2017). Disponible iOS, Android, USSD.</td>
</tr>
<tr>
<td>Amana</td>
<td>AmanaTa</td>
<td>Fintech nigérienne. Propose un mode hors-ligne (premier au Niger), une carte VISA virtuelle, et le service Bank2Wallet en partenariat avec BOA-Niger.</td>
</tr>
<tr>
<td>Wave</td>
<td>Wave</td>
<td>Fintech panafricaine (siège opérationnel à Dakar), présente au Niger en partenariat avec Ecobank Niger.</td>
</tr>
</tbody>
</table>

### Services disponibles

1. **Dépôt et retrait** : via les agents de proximité
2. **Transfert d'argent** : personne à personne, instantané
3. **Paiement de factures** : eau, électricité, TV
4. **Achat de crédit** : recharge téléphonique
5. **Paiement commerçant** : achats dans les boutiques partenaires
6. **Épargne** : certains opérateurs proposent des produits d'épargne
7. **Micro-crédit** : prêts instantanés basés sur l'historique d'utilisation

### Impact socio-économique

Le mobile money a permis :
- **Inclusion financière** : des millions de non-bancarisés accèdent aux services financiers
- **Sécurité** : plus besoin de transporter du cash
- **Commerce** : facilitation des paiements à distance
- **Aide humanitaire** : distributions d'aide monétaire via mobile money
- **Épargne** : incitation à épargner de petites sommes

### Nouvelle fiscalité 2026 : la TDTA

Depuis le 1er janvier 2026, la Loi de Finances 2026 introduit la **Taxe sur les Dépôts et Transferts d'Argent (TDTA)** au Niger. Elle s'applique à toutes les opérations de dépôt et transfert d'argent effectuées via :
- Les services de mobile money (Moov, Airtel, Zamani)
- Les wallets et fintechs (MyNITA, AmanaTa, Wave)
- Les agences de transfert d'argent classiques et sociétés de transfert rapide

**Taux applicables :**
- **0,5%** du montant brut déposé ou transféré (régime général)
- **5%** pour les montants supérieurs à 2 000 000 FCFA

**Exonérations prévues :**
- Transferts internes au sein du réseau des personnes assujetties à la taxe
- Paiements destinés aux impôts, taxes et receveurs publics

**Exemples chiffrés :**
- Transfert de 100 000 FCFA : TDTA = 100 000 × 0,5% = **500 FCFA**
- Transfert de 3 000 000 FCFA : TDTA = 3 000 000 × 5% = **150 000 FCFA**

**À retenir :** cette taxe **s'ajoute** aux frais de service facturés par l'opérateur. Vérifiez toujours le montant total prélevé sur votre opération avant de la valider.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 394 bis à 394 nonies.)

### Sécurité et bonnes pratiques

- Ne jamais communiquer son code PIN
- Vérifier le numéro du destinataire avant un transfert
- Conserver les SMS de confirmation
- Signaler immédiatement toute transaction suspecte
- Changer régulièrement son code PIN

### Avertissement

Les opérateurs, frais de service et tarifs indiqués dans cette leçon sont indicatifs à la date de rédaction (avril 2026) et peuvent évoluer. La TDTA et les autres taxes peuvent être modifiées par une future loi de finances. Vérifiez les conditions à jour auprès de l'opérateur concerné avant toute opération importante. Cette leçon fournit une information générale et ne constitue pas un conseil fiscal personnalisé.$t$,
       updated_at = now()
 where id = '1f479105-d831-46d5-a61c-edec782200fb'
   and content = $t$## Le mobile money : la révolution financière

Le mobile money a transformé l'accès aux services financiers en Afrique. Au Niger, c'est devenu un outil incontournable du quotidien.

### Qu'est-ce que le mobile money ?

Le mobile money permet d'effectuer des transactions financières via un téléphone portable, sans avoir besoin d'un compte bancaire. Il suffit d'un numéro de téléphone et d'une pièce d'identité.

### Les opérateurs au Niger

<table>
<thead>
<tr>
<th>Opérateur</th>
<th>Service / wallet</th>
<th>Particularité</th>
</tr>
</thead>
<tbody>
<tr>
<td>Moov Africa</td>
<td>Moov Money</td>
<td>Intégré à l'écosystème Moov</td>
</tr>
<tr>
<td>Airtel</td>
<td>Airtel Money</td>
<td>Réseau d'agents important</td>
</tr>
<tr>
<td>Zamani</td>
<td>Zamani Cash</td>
<td>Opérateur local, en développement</td>
</tr>
<tr>
<td>NITA</td>
<td>MyNITA</td>
<td>Fintech nigérienne (NITA S.A., créée en 2017). Première application mobile du Niger certifiée BCEAO (mai 2024), conforme PCI DSS et ISO 27001. Disponible iOS, Android, USSD.</td>
</tr>
<tr>
<td>Amana</td>
<td>AmanaTa</td>
<td>Fintech nigérienne. Propose un mode hors-ligne (premier au Niger), une carte VISA virtuelle, et le service Bank2Wallet en partenariat avec BOA-Niger.</td>
</tr>
<tr>
<td>Wave</td>
<td>Wave</td>
<td>Fintech panafricaine (siège opérationnel à Dakar), présente au Niger en partenariat avec Ecobank Niger. Transferts à 1% du montant, dépôts et retraits gratuits.</td>
</tr>
</tbody>
</table>

### Services disponibles

1. **Dépôt et retrait** : via les agents de proximité
2. **Transfert d'argent** : personne à personne, instantané
3. **Paiement de factures** : eau, électricité, TV
4. **Achat de crédit** : recharge téléphonique
5. **Paiement commerçant** : achats dans les boutiques partenaires
6. **Épargne** : certains opérateurs proposent des produits d'épargne
7. **Micro-crédit** : prêts instantanés basés sur l'historique d'utilisation

### Frais typiques

<table>
<thead>
<tr>
<th>Opération</th>
<th>Frais</th>
</tr>
</thead>
<tbody>
<tr>
<td>Dépôt</td>
<td>Gratuit</td>
</tr>
<tr>
<td>Retrait (100 000 FCFA)</td>
<td>~1 500 FCFA</td>
</tr>
<tr>
<td>Transfert (50 000 FCFA)</td>
<td>~500 FCFA</td>
</tr>
<tr>
<td>Paiement marchand</td>
<td>Gratuit ou très faible</td>
</tr>
</tbody>
</table>

**Note.** Les tarifs ci-dessus correspondent aux barèmes classiques des opérateurs télécom (Moov, Airtel, Zamani). **Wave applique une tarification différente** : dépôts et retraits gratuits, transferts facturés 1% du montant. **NITA et AmanaTa** pratiquent leurs propres barèmes, à consulter directement dans leurs applications respectives.

### Impact socio-économique

Le mobile money a permis :
- **Inclusion financière** : des millions de non-bancarisés accèdent aux services financiers
- **Sécurité** : plus besoin de transporter du cash
- **Commerce** : facilitation des paiements à distance
- **Aide humanitaire** : distributions d'aide monétaire via mobile money
- **Épargne** : incitation à épargner de petites sommes

### Nouvelle fiscalité 2026 : la TDTA

Depuis le 1er janvier 2026, la Loi de Finances 2026 introduit la **Taxe sur les Dépôts et Transferts d'Argent (TDTA)** au Niger. Elle s'applique à toutes les opérations de dépôt et transfert d'argent effectuées via :
- Les services de mobile money (Moov, Airtel, Zamani)
- Les wallets et fintechs (MyNITA, AmanaTa, Wave)
- Les agences de transfert d'argent classiques et sociétés de transfert rapide

**Taux applicables :**
- **0,5%** du montant brut déposé ou transféré (régime général)
- **5%** pour les montants supérieurs à 2 000 000 FCFA

**Exonérations prévues :**
- Transferts internes au sein du réseau des personnes assujetties à la taxe
- Paiements destinés aux impôts, taxes et receveurs publics

**Exemples chiffrés :**
- Transfert de 100 000 FCFA : TDTA = 100 000 × 0,5% = **500 FCFA**
- Transfert de 3 000 000 FCFA : TDTA = 3 000 000 × 5% = **150 000 FCFA**

**À retenir :** cette taxe **s'ajoute** aux frais de service facturés par l'opérateur. Vérifiez toujours le montant total prélevé sur votre opération avant de la valider.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 394 bis à 394 nonies.)

### Sécurité et bonnes pratiques

- Ne jamais communiquer son code PIN
- Vérifier le numéro du destinataire avant un transfert
- Conserver les SMS de confirmation
- Signaler immédiatement toute transaction suspecte
- Changer régulièrement son code PIN

### Avertissement

Les opérateurs, frais de service et tarifs indiqués dans cette leçon sont indicatifs à la date de rédaction (avril 2026) et peuvent évoluer. La TDTA et les autres taxes peuvent être modifiées par une future loi de finances. Vérifiez les conditions à jour auprès de l'opérateur concerné avant toute opération importante. Cette leçon fournit une information générale et ne constitue pas un conseil fiscal personnalisé.$t$;

-- Règle du 26/11/2026 : les coûts bancaires moyens et la part des adultes ayant un compte (sans date ni source) sont retirés. Les 3,5 % de l'épargne ne sont pas un « taux plancher BCEAO » : la décision n° CM/UMOA/016/09/2014 du Conseil des ministres de l'UMOA (en vigueur le 1er janvier 2015, cb-umoa.org) rémunère les comptes et livrets d'épargne à un taux fixe de 3,5 % jusqu'à 10 millions de FCFA.
update public.education_lessons
   set content = $t$## Le système bancaire au Niger

Le secteur bancaire nigérien est en pleine mutation, entre modernisation et défis d'inclusion financière. Comprendre son fonctionnement est essentiel pour gérer efficacement ses finances.

### Structure du système

Le système bancaire nigérien est supervisé par la **BCEAO** (Banque Centrale des États de l'Afrique de l'Ouest) qui gère la politique monétaire de toute la zone UEMOA.

### Les principales banques au Niger

<table>
<thead>
<tr>
<th>Banque</th>
<th>Type</th>
<th>Particularité</th>
</tr>
</thead>
<tbody>
<tr>
<td>BOA Niger</td>
<td>Commerciale</td>
<td>Réseau le plus étendu</td>
</tr>
<tr>
<td>Ecobank Niger</td>
<td>Commerciale</td>
<td>Groupe panafricain</td>
</tr>
<tr>
<td>BIA Niger</td>
<td>Commerciale</td>
<td>Filiale du groupe BIA</td>
</tr>
<tr>
<td>Sonibank</td>
<td>Commerciale</td>
<td>Capital mixte public/privé</td>
</tr>
<tr>
<td>Coris Bank</td>
<td>Commerciale</td>
<td>Groupe burkinabè</td>
</tr>
<tr>
<td>BAGRI</td>
<td>Développement</td>
<td>Agriculture</td>
</tr>
<tr>
<td>BRS</td>
<td>Régionale</td>
<td>BCEAO</td>
</tr>
</tbody>
</table>

### Types de comptes bancaires

#### Compte courant
- Opérations quotidiennes (retraits, virements, paiements)
- Pas de rémunération
- Carte bancaire et chéquier

#### Compte d'épargne
- Rémunération : taux fixe de 3,5 % décidé par le Conseil des ministres de l’UMOA, dans la limite de 10 millions de FCFA
- Épargne sur livret : retraits possibles
- Dépôt à terme (DAT) : fonds bloqués, taux plus élevé

#### Compte professionnel
- Pour les entreprises et commerçants
- Facilités de caisse et découvert
- Gestion de trésorerie

### L'inclusion financière

Les alternatives au compte bancaire se développent :
- **Mobile money** : Airtel Money, Moov Money, Zamani Cash
- **Microfinance** : ASUSU et les autres institutions de microfinance
- **Banque digitale** : services bancaires via smartphone

### Conseils pratiques

- Comparez les frais avant d'ouvrir un compte
- Privilégiez les banques avec un bon réseau DAB
- Négociez les frais si vous êtes un bon client
- Gardez toujours vos relevés de compte$t$,
       updated_at = now()
 where id = '4632454d-c553-4661-af26-a757973a42ef'
   and content = $t$## Le système bancaire au Niger

Le secteur bancaire nigérien est en pleine mutation, entre modernisation et défis d'inclusion financière. Comprendre son fonctionnement est essentiel pour gérer efficacement ses finances.

### Structure du système

Le système bancaire nigérien est supervisé par la **BCEAO** (Banque Centrale des États de l'Afrique de l'Ouest) qui gère la politique monétaire de toute la zone UEMOA.

### Les principales banques au Niger

<table>
<thead>
<tr>
<th>Banque</th>
<th>Type</th>
<th>Particularité</th>
</tr>
</thead>
<tbody>
<tr>
<td>BOA Niger</td>
<td>Commerciale</td>
<td>Réseau le plus étendu</td>
</tr>
<tr>
<td>Ecobank Niger</td>
<td>Commerciale</td>
<td>Groupe panafricain</td>
</tr>
<tr>
<td>BIA Niger</td>
<td>Commerciale</td>
<td>Filiale du groupe BIA</td>
</tr>
<tr>
<td>Sonibank</td>
<td>Commerciale</td>
<td>Capital mixte public/privé</td>
</tr>
<tr>
<td>Coris Bank</td>
<td>Commerciale</td>
<td>Groupe burkinabè</td>
</tr>
<tr>
<td>BAGRI</td>
<td>Développement</td>
<td>Agriculture</td>
</tr>
<tr>
<td>BRS</td>
<td>Régionale</td>
<td>BCEAO</td>
</tr>
</tbody>
</table>

### Types de comptes bancaires

#### Compte courant
- Opérations quotidiennes (retraits, virements, paiements)
- Pas de rémunération
- Carte bancaire et chéquier

#### Compte d'épargne
- Rémunération : 3,5% (taux plancher BCEAO)
- Épargne sur livret : retraits possibles
- Dépôt à terme (DAT) : fonds bloqués, taux plus élevé

#### Compte professionnel
- Pour les entreprises et commerçants
- Facilités de caisse et découvert
- Gestion de trésorerie

### Coûts bancaires

<table>
<thead>
<tr>
<th>Service</th>
<th>Coût moyen</th>
</tr>
</thead>
<tbody>
<tr>
<td>Tenue de compte</td>
<td>2 000-5 000 FCFA/mois</td>
</tr>
<tr>
<td>Carte bancaire</td>
<td>10 000-25 000 FCFA/an</td>
</tr>
<tr>
<td>Virement local</td>
<td>1 000-3 000 FCFA</td>
</tr>
<tr>
<td>Retrait DAB</td>
<td>Gratuit (même banque)</td>
</tr>
</tbody>
</table>

### L'inclusion financière

Seulement **16% des adultes nigériens** possèdent un compte bancaire. Les alternatives se développent :
- **Mobile money** : Airtel Money, Moov Money, Zamani Cash
- **Microfinance** : ASUSU et les autres institutions de microfinance
- **Banque digitale** : services bancaires via smartphone

### Conseils pratiques

- Comparez les frais avant d'ouvrir un compte
- Privilégiez les banques avec un bon réseau DAB
- Négociez les frais si vous êtes un bon client
- Gardez toujours vos relevés de compte$t$;

-- Règle du 26/11/2026 : montants, durées et taux types sans source sont retirés. Le taux d'usure n'est pas fixé par la BCEAO : la décision n° 19 du 29/12/2025 du Conseil des ministres de l'UMOA (bceao.int), en vigueur le 1er juin 2026, le porte à 14 % l'an pour les banques et à 24 % l'an pour les établissements financiers de crédit, les institutions de microfinance et les autres agents économiques ; les 15 % cités pour les banques ne sont plus en vigueur.
update public.education_lessons
   set content = $t$## Comprendre le crédit bancaire

Le crédit bancaire est un outil financier puissant qui permet de financer des projets sans attendre d'avoir la totalité de l'argent. Mais il faut bien le comprendre pour l'utiliser à bon escient.

### Qu'est-ce qu'un crédit ?

Un crédit est une somme d'argent prêtée par une banque que vous vous engagez à rembourser selon un calendrier défini, majorée d'**intérêts** qui constituent la rémunération de la banque.

### Types de crédit

#### Crédit à la consommation
- Achat de biens durables (véhicule, électroménager)

#### Crédit immobilier
- Achat ou construction de logement
- Garantie : hypothèque

#### Crédit professionnel
- Investissement ou fonds de roulement
- Montant : variable
- Garantie : nantissement, caution

### Comment est calculé le coût d'un crédit ?

Le **TEG** (Taux Effectif Global) inclut tous les coûts :
- Taux d'intérêt nominal
- Frais de dossier
- Assurance emprunteur
- Frais de garantie

**Exemple** : Emprunt de 10 000 000 FCFA sur 5 ans à 10%
- Mensualité : ~212 500 FCFA
- Total remboursé : 12 750 000 FCFA
- Coût du crédit : **2 750 000 FCFA**

### Taux d'usure

Le **taux d’usure** est le taux maximum légal d’un prêt. Depuis le 1er juin 2026, il est fixé par le Conseil des ministres de l’UMOA à 14 % l’an pour les banques. Pour les établissements financiers de crédit, les institutions de microfinance ainsi que les autres agents économiques, il est de 24 % l’an. Tout prêt au-delà de ce taux est illégal.

### Comment obtenir un crédit ?

1. **Préparer son dossier** : fiches de paie, relevés bancaires, business plan
2. **Calculer sa capacité** : pas plus de 33% des revenus en remboursement
3. **Comparer les offres** : taux, durée, frais, assurance
4. **Négocier** : les conditions sont souvent négociables
5. **Lire le contrat** : attentivement avant de signer

### Pièges à éviter

- Ne pas emprunter au-delà de sa capacité de remboursement
- Éviter les crédits revolving (renouvelables) à taux élevés
- Se méfier des offres « trop belles pour être vraies »
- Ne jamais emprunter pour rembourser un autre emprunt$t$,
       updated_at = now()
 where id = '071df146-368a-4a9b-906b-210b7d2f39b9'
   and content = $t$## Comprendre le crédit bancaire

Le crédit bancaire est un outil financier puissant qui permet de financer des projets sans attendre d'avoir la totalité de l'argent. Mais il faut bien le comprendre pour l'utiliser à bon escient.

### Qu'est-ce qu'un crédit ?

Un crédit est une somme d'argent prêtée par une banque que vous vous engagez à rembourser selon un calendrier défini, majorée d'**intérêts** qui constituent la rémunération de la banque.

### Types de crédit

#### Crédit à la consommation
- Achat de biens durables (véhicule, électroménager)
- Montant : jusqu'à 10 millions FCFA
- Durée : 6 mois à 5 ans
- Taux : 10-18% par an

#### Crédit immobilier
- Achat ou construction de logement
- Montant : 5-100+ millions FCFA
- Durée : 5-20 ans
- Taux : 8-12% par an
- Garantie : hypothèque

#### Crédit professionnel
- Investissement ou fonds de roulement
- Montant : variable
- Durée : 1-7 ans
- Taux : 8-14%
- Garantie : nantissement, caution

### Comment est calculé le coût d'un crédit ?

Le **TEG** (Taux Effectif Global) inclut tous les coûts :
- Taux d'intérêt nominal
- Frais de dossier
- Assurance emprunteur
- Frais de garantie

**Exemple** : Emprunt de 10 000 000 FCFA sur 5 ans à 10%
- Mensualité : ~212 500 FCFA
- Total remboursé : 12 750 000 FCFA
- Coût du crédit : **2 750 000 FCFA**

### Taux d'usure

La BCEAO fixe un **taux d'usure** (taux maximum légal) à 15% pour les banques et 24% pour les IMF. Tout prêt au-delà de ce taux est illégal.

### Comment obtenir un crédit ?

1. **Préparer son dossier** : fiches de paie, relevés bancaires, business plan
2. **Calculer sa capacité** : pas plus de 33% des revenus en remboursement
3. **Comparer les offres** : taux, durée, frais, assurance
4. **Négocier** : les conditions sont souvent négociables
5. **Lire le contrat** : attentivement avant de signer

### Pièges à éviter

- Ne pas emprunter au-delà de sa capacité de remboursement
- Éviter les crédits revolving (renouvelables) à taux élevés
- Se méfier des offres « trop belles pour être vraies »
- Ne jamais emprunter pour rembourser un autre emprunt$t$;

-- Règle du 26/11/2026 : les taux de cotisation de la CNSS (non confirmés) et la part de la population active couverte (sans source) sont retirés.
update public.education_lessons
   set content = $t$## La prévoyance : se protéger et protéger sa famille

La prévoyance regroupe les solutions de protection contre les aléas de la vie : maladie, accident, invalidité, décès. C'est un pilier essentiel de la gestion financière personnelle.

### Les risques couverts

#### Maladie
- Frais d'hospitalisation
- Consultations et médicaments
- Soins dentaires et optiques
- Maternité

#### Accident / Invalidité
- Perte de revenus temporaire ou permanente
- Rente d'invalidité
- Capital invalidité

#### Décès
- Capital décès versé aux proches
- Rente éducation pour les enfants
- Frais d'obsèques

### La CNSS au Niger

La Caisse Nationale de Sécurité Sociale couvre les travailleurs salariés.

**Limites** : couverture modeste, réservée aux salariés du formel.

### Les complémentaires santé

Pour compléter la couverture de base :

- **Mutuelles de santé** : cotisations abordables, réseau de soins
- **Assurance santé privée** : couverture plus étendue, plus chère
- **Micro-assurance** : solutions adaptées aux revenus modestes

### Le Régime d'Assurance Maladie Universelle (RAMU)

Le Niger a lancé le RAMU pour étendre la couverture santé à toute la population :
- Prise en charge des soins de base
- Financement par cotisations et subventions
- Mise en œuvre progressive

### Constituer son filet de sécurité

1. **Fonds d'urgence** : 3-6 mois de dépenses en épargne liquide
2. **Assurance santé** : au minimum pour les risques majeurs
3. **Assurance vie** : si vous avez des personnes à charge
4. **Épargne retraite** : compléter la pension CNSS

### Conseil pratique

Ne pas attendre d'être malade ou âgé pour s'assurer. Les primes sont moins chères quand on est jeune et en bonne santé. Commencez tôt, même avec de petites cotisations.

### Avertissement

Les concepts, produits et pratiques d'assurance présentés dans cette leçon sont pédagogiques et à jour à la date de rédaction (avril 2026). Les garanties, exclusions, tarifs et réglementations varient selon les compagnies d'assurance et peuvent évoluer. Avant de souscrire un contrat d'assurance ou de prévoyance, comparez plusieurs offres et consultez un conseiller en assurance ou un courtier indépendant. Cette leçon fournit une information générale et ne constitue pas un conseil d'assurance personnalisé.$t$,
       updated_at = now()
 where id = '582bee2e-5240-484c-b616-5d22a6f493fa'
   and content = $t$## La prévoyance : se protéger et protéger sa famille

La prévoyance regroupe les solutions de protection contre les aléas de la vie : maladie, accident, invalidité, décès. C'est un pilier essentiel de la gestion financière personnelle.

### Les risques couverts

#### Maladie
- Frais d'hospitalisation
- Consultations et médicaments
- Soins dentaires et optiques
- Maternité

#### Accident / Invalidité
- Perte de revenus temporaire ou permanente
- Rente d'invalidité
- Capital invalidité

#### Décès
- Capital décès versé aux proches
- Rente éducation pour les enfants
- Frais d'obsèques

### La CNSS au Niger

La Caisse Nationale de Sécurité Sociale couvre les travailleurs salariés :

<table>
<thead>
<tr>
<th>Branche</th>
<th>Cotisation employeur</th>
<th>Cotisation salarié</th>
</tr>
</thead>
<tbody>
<tr>
<td>Prestations familiales</td>
<td>11%</td>
<td>0%</td>
</tr>
<tr>
<td>Accidents du travail</td>
<td>1,75%</td>
<td>0%</td>
</tr>
<tr>
<td>Retraite</td>
<td>5,25%</td>
<td>1,75%</td>
</tr>
</tbody>
</table>

**Limites** : couverture modeste, réservée aux salariés du formel (< 10% de la population active)

### Les complémentaires santé

Pour compléter la couverture de base :

- **Mutuelles de santé** : cotisations abordables, réseau de soins
- **Assurance santé privée** : couverture plus étendue, plus chère
- **Micro-assurance** : solutions adaptées aux revenus modestes

### Le Régime d'Assurance Maladie Universelle (RAMU)

Le Niger a lancé le RAMU pour étendre la couverture santé à toute la population :
- Prise en charge des soins de base
- Financement par cotisations et subventions
- Mise en œuvre progressive

### Constituer son filet de sécurité

1. **Fonds d'urgence** : 3-6 mois de dépenses en épargne liquide
2. **Assurance santé** : au minimum pour les risques majeurs
3. **Assurance vie** : si vous avez des personnes à charge
4. **Épargne retraite** : compléter la pension CNSS

### Conseil pratique

Ne pas attendre d'être malade ou âgé pour s'assurer. Les primes sont moins chères quand on est jeune et en bonne santé. Commencez tôt, même avec de petites cotisations.

### Avertissement

Les concepts, produits et pratiques d'assurance présentés dans cette leçon sont pédagogiques et à jour à la date de rédaction (avril 2026). Les garanties, exclusions, tarifs et réglementations varient selon les compagnies d'assurance et peuvent évoluer. Avant de souscrire un contrat d'assurance ou de prévoyance, comparez plusieurs offres et consultez un conseiller en assurance ou un courtier indépendant. Cette leçon fournit une information générale et ne constitue pas un conseil d'assurance personnalisé.$t$;

-- Règle du 26/11/2026 : l'écart de prix « 2 à 5 fois », sans source, est retiré.
update public.education_lessons
   set content = $t$## Réduire ses dépenses sans sacrifier son confort

Réduire ses dépenses ne signifie pas se priver. Il s'agit d'optimiser l'utilisation de votre argent pour éliminer le gaspillage tout en maintenant votre qualité de vie. Avec quelques ajustements intelligents, vous pouvez dégager des économies significatives chaque mois.

### Auditer ses dépenses

La première étape est de passer en revue vos dépenses des 2 à 3 derniers mois. Classez chaque dépense en trois catégories :
- **Essentielle et optimisée** : vous en avez besoin et le prix est juste.
- **Essentielle mais optimisable** : vous en avez besoin mais vous pourriez payer moins.
- **Non essentielle** : vous pourriez vous en passer sans impact réel sur votre vie.

Concentrez-vous sur les deux dernières catégories.

### Les postes à fort potentiel d'économie

**Le logement** : c'est souvent le poste le plus lourd. Négociez votre loyer (surtout au renouvellement), envisagez la colocation ou un quartier légèrement excentré. Au Niger, les loyers peuvent varier significativement d'un quartier à l'autre de Niamey.

**Le transport** : le carburant et l'entretien d'un véhicule coûtent cher. Évaluez si les transports en commun ou le covoiturage sont des alternatives viables pour certains trajets. Regroupez vos déplacements pour économiser du carburant.

**L'alimentation** : c'est le poste le plus facile à optimiser sans se priver. Achetez au marché local plutôt qu'en supermarché pour les produits frais. Planifiez vos repas de la semaine pour éviter le gaspillage. Cuisinez à la maison plutôt que de manger à l’extérieur.

**Les abonnements** : téléphone, internet, streaming. Faites le point sur vos abonnements et supprimez ceux que vous n'utilisez pas ou peu. Comparez les forfaits téléphoniques : vous payez peut-être trop cher par rapport à votre consommation réelle.

**L'énergie** : adoptez des gestes simples, éteindre les lumières inutiles, utiliser des ampoules LED, limiter la climatisation. Ces petits gestes réduisent la facture d'électricité.

### Les achats malins

**Comparez avant d'acheter** : ne vous précipitez pas sur le premier prix. Pour les achats importants (électroménager, électronique), prenez le temps de comparer.

**Évitez les achats impulsifs** : appliquez la règle des 48h, si vous voulez acheter quelque chose de non essentiel, attendez 48 heures. Si l'envie persiste, achetez-le. Sinon, vous venez d'économiser.

**Achetez en gros** pour les produits non périssables que vous consommez régulièrement, le prix unitaire est souvent inférieur.

### Les obligations sociales

Au Niger, les cérémonies (mariages, baptêmes, décès) représentent un poste de dépenses souvent sous-estimé. Prévoyez un budget mensuel dédié (par exemple 10 000 à 20 000 FCFA) pour ne pas être pris au dépourvu. Participez selon vos moyens réels, pas selon la pression sociale.

### L'état d'esprit

Réduire ses dépenses n'est pas une punition, c'est un choix stratégique. Chaque franc CFA économisé est un franc CFA qui peut être investi pour votre avenir. Voyez l'optimisation comme un jeu : comment vivre aussi bien en dépensant moins ?

### 3 points clés à retenir

1. **Auditez vos dépenses** pour identifier les postes optimisables, logement, transport et alimentation offrent le plus de potentiel.
2. **Les petites économies s'additionnent** : 5 000 FCFA par-ci, 10 000 par-là, c'est 100 000+ FCFA par mois.
3. **Optimiser n'est pas se priver**, c'est rediriger votre argent vers ce qui compte vraiment pour vous.$t$,
       updated_at = now()
 where id = '9b7b9a73-968b-4ea4-85c3-2e1891cb629d'
   and content = $t$## Réduire ses dépenses sans sacrifier son confort

Réduire ses dépenses ne signifie pas se priver. Il s'agit d'optimiser l'utilisation de votre argent pour éliminer le gaspillage tout en maintenant votre qualité de vie. Avec quelques ajustements intelligents, vous pouvez dégager des économies significatives chaque mois.

### Auditer ses dépenses

La première étape est de passer en revue vos dépenses des 2 à 3 derniers mois. Classez chaque dépense en trois catégories :
- **Essentielle et optimisée** : vous en avez besoin et le prix est juste.
- **Essentielle mais optimisable** : vous en avez besoin mais vous pourriez payer moins.
- **Non essentielle** : vous pourriez vous en passer sans impact réel sur votre vie.

Concentrez-vous sur les deux dernières catégories.

### Les postes à fort potentiel d'économie

**Le logement** : c'est souvent le poste le plus lourd. Négociez votre loyer (surtout au renouvellement), envisagez la colocation ou un quartier légèrement excentré. Au Niger, les loyers peuvent varier significativement d'un quartier à l'autre de Niamey.

**Le transport** : le carburant et l'entretien d'un véhicule coûtent cher. Évaluez si les transports en commun ou le covoiturage sont des alternatives viables pour certains trajets. Regroupez vos déplacements pour économiser du carburant.

**L'alimentation** : c'est le poste le plus facile à optimiser sans se priver. Achetez au marché local plutôt qu'en supermarché pour les produits frais. Planifiez vos repas de la semaine pour éviter le gaspillage. Cuisinez à la maison plutôt que de manger à l'extérieur, un plat préparé chez soi coûte 2 à 5 fois moins cher qu'au restaurant.

**Les abonnements** : téléphone, internet, streaming. Faites le point sur vos abonnements et supprimez ceux que vous n'utilisez pas ou peu. Comparez les forfaits téléphoniques : vous payez peut-être trop cher par rapport à votre consommation réelle.

**L'énergie** : adoptez des gestes simples, éteindre les lumières inutiles, utiliser des ampoules LED, limiter la climatisation. Ces petits gestes réduisent la facture d'électricité.

### Les achats malins

**Comparez avant d'acheter** : ne vous précipitez pas sur le premier prix. Pour les achats importants (électroménager, électronique), prenez le temps de comparer.

**Évitez les achats impulsifs** : appliquez la règle des 48h, si vous voulez acheter quelque chose de non essentiel, attendez 48 heures. Si l'envie persiste, achetez-le. Sinon, vous venez d'économiser.

**Achetez en gros** pour les produits non périssables que vous consommez régulièrement, le prix unitaire est souvent inférieur.

### Les obligations sociales

Au Niger, les cérémonies (mariages, baptêmes, décès) représentent un poste de dépenses souvent sous-estimé. Prévoyez un budget mensuel dédié (par exemple 10 000 à 20 000 FCFA) pour ne pas être pris au dépourvu. Participez selon vos moyens réels, pas selon la pression sociale.

### L'état d'esprit

Réduire ses dépenses n'est pas une punition, c'est un choix stratégique. Chaque franc CFA économisé est un franc CFA qui peut être investi pour votre avenir. Voyez l'optimisation comme un jeu : comment vivre aussi bien en dépensant moins ?

### 3 points clés à retenir

1. **Auditez vos dépenses** pour identifier les postes optimisables, logement, transport et alimentation offrent le plus de potentiel.
2. **Les petites économies s'additionnent** : 5 000 FCFA par-ci, 10 000 par-là, c'est 100 000+ FCFA par mois.
3. **Optimiser n'est pas se priver**, c'est rediriger votre argent vers ce qui compte vraiment pour vous.$t$;

-- Règle du 26/11/2026 : le nombre de sociétés cotées et l'ancienne liste des secteurs, la période 2012 à 2015, les rendements et PER moyens sans source sont retirés. « Ecobank TG » et « Total CI » prennent leur nom de la cote officielle (Ecobank Transnational Incorporated, TotalEnergies Marketing Côte d'Ivoire, brvm.org). Les horaires suivent la page « Horaires de cotation » de brvm.org (heure GMT) : pré-ouverture de 9 h à 9 h 45, fixing d'ouverture à 9 h 45, négociation en continu jusqu'à 14 h, fixing de clôture à 14 h 30, négociation au dernier cours jusqu'à 15 h. La limite de 7,5 % se mesure au cours de référence, en général le dernier cours coté, et non au cours de clôture de la veille (règles de négociation de la BRVM, instruction I-A relative aux écarts maximaux, articles 1 et 2, brvm.org).
update public.education_lessons
   set content = $t$## Comprendre la BRVM

La Bourse Régionale des Valeurs Mobilières (BRVM) est la place boursière commune aux huit pays de l'Union Économique et Monétaire Ouest-Africaine (UEMOA). Unique en son genre en Afrique, elle offre aux investisseurs de la région, y compris les Nigériens, un accès direct aux marchés financiers. Comprendre son fonctionnement est la première étape pour investir en bourse dans notre zone.

### Histoire et création

La BRVM a été créée en 1998 à Abidjan (Côte d'Ivoire) pour remplacer la Bourse des Valeurs d'Abidjan. Son originalité : c'est une bourse **régionale** qui dessert huit pays partageant la même monnaie (le franc CFA), Bénin, Burkina Faso, Côte d'Ivoire, Guinée-Bissau, Mali, Niger, Sénégal et Togo.

Cette mutualisation permet de créer un marché plus large et plus liquide que si chaque pays avait sa propre bourse, tout en réduisant les coûts d'infrastructure.

### Organisation et acteurs

**La BRVM** gère la cotation des titres, la diffusion de l'information et la surveillance du marché.

**Le Dépositaire Central / Banque de Règlement (DC/BR)** assure la conservation des titres et le règlement des transactions. C'est le garant de la sécurité des opérations.

**Le CREPMF** (Conseil Régional de l'Épargne Publique et des Marchés Financiers) est l'autorité de régulation. Il agrée les intermédiaires, contrôle les émissions de titres et protège les investisseurs.

**Les SGI** (Sociétés de Gestion et d'Intermédiation) sont les intermédiaires agréés par lesquels vous devez obligatoirement passer pour acheter ou vendre des titres. Plusieurs SGI sont accessibles depuis le Niger.

### Ce qui est coté à la BRVM

La BRVM cote deux types de titres :

**Les actions** : les entreprises les plus connues incluent Sonatel, Orange CI, Société Générale CI, Ecobank Transnational Incorporated, TotalEnergies Marketing Côte d’Ivoire et Nestlé CI.

**Les obligations** : de nombreuses obligations d'État et d'entreprises sont cotées, offrant des rendements attractifs avec un risque modéré.

### Les horaires et le fonctionnement

La BRVM fonctionne du lundi au vendredi. À l’heure d’Abidjan (GMT), une pré-ouverture de 9 h à 9 h 45 précède le fixing d’ouverture, qui lance la négociation en continu jusqu’à 14 h. Un fixing de clôture a lieu à 14 h 30, puis les échanges se poursuivent au dernier cours jusqu’à 15 h. Les transactions sont électroniques.

Sur une séance, le cours d’une action ne peut s’écarter de plus de **7,5 %**, à la hausse ou à la baisse, de son cours de référence, en général le dernier cours coté. Ce mécanisme protège contre les mouvements excessifs.

### Performance et perspectives

La BRVM a connu des périodes de forte croissance et des phases de correction. Le marché reste attractif grâce à des rendements en dividendes parmi les plus élevés d’Afrique et des valorisations raisonnables.

Les perspectives sont positives : la croissance économique de la zone UEMOA, le développement du secteur privé et les réformes du marché financier devraient soutenir la bourse à long terme.

### 3 points clés à retenir

1. **La BRVM est la bourse régionale de 8 pays** de l'UEMOA, elle offre un marché plus large et diversifié qu'une bourse nationale.
2. **Pour investir, passez par une SGI agréée**, c'est l'intermédiaire obligatoire pour accéder au marché.
3. **Les rendements en dividendes sont attractifs**, faisant de la BRVM un marché intéressant pour les investisseurs de long terme.$t$,
       updated_at = now()
 where id = 'a09eb2b9-e7de-445d-9a19-f756b0e23133'
   and content = $t$## Comprendre la BRVM

La Bourse Régionale des Valeurs Mobilières (BRVM) est la place boursière commune aux huit pays de l'Union Économique et Monétaire Ouest-Africaine (UEMOA). Unique en son genre en Afrique, elle offre aux investisseurs de la région, y compris les Nigériens, un accès direct aux marchés financiers. Comprendre son fonctionnement est la première étape pour investir en bourse dans notre zone.

### Histoire et création

La BRVM a été créée en 1998 à Abidjan (Côte d'Ivoire) pour remplacer la Bourse des Valeurs d'Abidjan. Son originalité : c'est une bourse **régionale** qui dessert huit pays partageant la même monnaie (le franc CFA), Bénin, Burkina Faso, Côte d'Ivoire, Guinée-Bissau, Mali, Niger, Sénégal et Togo.

Cette mutualisation permet de créer un marché plus large et plus liquide que si chaque pays avait sa propre bourse, tout en réduisant les coûts d'infrastructure.

### Organisation et acteurs

**La BRVM** gère la cotation des titres, la diffusion de l'information et la surveillance du marché.

**Le Dépositaire Central / Banque de Règlement (DC/BR)** assure la conservation des titres et le règlement des transactions. C'est le garant de la sécurité des opérations.

**Le CREPMF** (Conseil Régional de l'Épargne Publique et des Marchés Financiers) est l'autorité de régulation. Il agrée les intermédiaires, contrôle les émissions de titres et protège les investisseurs.

**Les SGI** (Sociétés de Gestion et d'Intermédiation) sont les intermédiaires agréés par lesquels vous devez obligatoirement passer pour acheter ou vendre des titres. Plusieurs SGI sont accessibles depuis le Niger.

### Ce qui est coté à la BRVM

La BRVM cote deux types de titres :

**Les actions** : plus de 45 entreprises sont cotées, réparties en 7 secteurs, agriculture, distribution, finances, industrie, services publics, transport et autres. Les entreprises les plus connues incluent Sonatel, Orange CI, Société Générale CI, Ecobank TG, Total CI et Nestlé CI.

**Les obligations** : de nombreuses obligations d'État et d'entreprises sont cotées, offrant des rendements attractifs avec un risque modéré.

### Les horaires et le fonctionnement

La BRVM fonctionne du lundi au vendredi. La séance de cotation se déroule de 9h45 à 15h00 (heure de Abidjan / GMT). Les transactions sont électroniques et les cotations se font en continu avec un fixing d'ouverture.

Les variations de cours sont limitées à **±7,5 %** par rapport au cours de clôture de la veille, un mécanisme de protection contre les mouvements excessifs.

### Performance et perspectives

La BRVM a connu des périodes de forte croissance, notamment entre 2012 et 2015, et des phases de correction. Le marché reste attractif grâce à des rendements en dividendes parmi les plus élevés d'Afrique (5 à 8 % en moyenne) et des valorisations raisonnables (PER moyen de 8 à 12).

Les perspectives sont positives : la croissance économique de la zone UEMOA, le développement du secteur privé et les réformes du marché financier devraient soutenir la bourse à long terme.

### 3 points clés à retenir

1. **La BRVM est la bourse régionale de 8 pays** de l'UEMOA, elle offre un marché plus large et diversifié qu'une bourse nationale.
2. **Pour investir, passez par une SGI agréée**, c'est l'intermédiaire obligatoire pour accéder au marché.
3. **Les rendements en dividendes sont attractifs** (5-8 % en moyenne), faisant de la BRVM un marché intéressant pour les investisseurs de long terme.$t$;

-- Règle du 26/11/2026 : le nombre de sociétés cotées, les 33 pays d'Ecobank et l'objectif de 100 cotations, sans date ni source, sont retirés ; « la seule banque panafricaine cotée » est contredit par la cotation d'Oragroup en 2019 (brvm.org). Les secteurs suivent la classification officielle de la BRVM (sept secteurs : page des indices de brvm.org et bulletin officiel de la cote du 11/11/2026, où les services financiers comptent 17 des 48 sociétés) ; SICOR est la Société Ivoirienne de Coco Râpé, pas une valeur du café-cacao ; Total CI, Ecobank Transnational et Coris Bank prennent leur nom de la cote (TotalEnergies Marketing Côte d'Ivoire, Ecobank Transnational Incorporated, Coris Bank International).
update public.education_lessons
   set content = $t$## Les entreprises cotées à la BRVM

Les entreprises cotées à la BRVM comptent parmi les plus grandes sociétés de la zone UEMOA. Connaître les principales valeurs, leurs secteurs d'activité et leurs caractéristiques est essentiel pour construire un portefeuille d'investissement éclairé.

### Les secteurs représentés

La BRVM classe les sociétés cotées en sept secteurs : services financiers, télécommunications, consommation de base, consommation discrétionnaire, énergie, industriels et services publics.

**Les services financiers** forment le secteur le plus représenté, avec des banques comme la Société Générale Côte d’Ivoire, Ecobank Transnational Incorporated, NSIA Banque, BOA (Bank of Africa) et Coris Bank International. Ce secteur bénéficie de la croissance économique de la région et de la progression du taux de bancarisation.

**Les télécommunications** sont dominées par Sonatel (filiale d'Orange, opérant au Sénégal, Mali, Guinée, Guinée-Bissau et Sierra Leone) et Orange Côte d'Ivoire. Ce sont parmi les valeurs les plus liquides et les meilleures distributrices de dividendes de la BRVM.

**La consommation de base** réunit des sociétés comme Solibra (brasserie), Nestlé CI (agroalimentaire) et Unilever CI, qui bénéficient de la croissance de la consommation locale. Ce secteur compte aussi des valeurs agricoles comme Palm CI (huile de palme), SAPH (hévéa), SOGB (caoutchouc) et SICOR (coco râpé), sensibles aux cours mondiaux des matières premières.

**L’énergie** réunit des distributeurs de carburant comme TotalEnergies Marketing Côte d’Ivoire et Vivo Energy CI.

**La consommation discrétionnaire** inclut des sociétés comme CFAO Motors CI.

**Le secteur industriel** compte des sociétés comme Filtisac (emballage).

### Les valeurs phares (Blue Chips)

Certaines entreprises sont considérées comme les « blue chips » de la BRVM, des valeurs de référence, liquides et fiables :

**Sonatel** : capitalisation boursière la plus importante de la BRVM. Leader des télécoms en Afrique de l'Ouest, elle verse des dividendes généreux et réguliers. C'est souvent la première action recommandée aux débutants.

**Orange CI** : deuxième opérateur télécom de la BRVM, avec une forte croissance portée par le mobile money et la data.

**Société Générale CI** : l'une des banques les plus rentables de la zone, avec un ROE élevé et des dividendes réguliers.

**Ecobank Transnational Incorporated (ETI)** : un groupe bancaire panafricain. Son cours est plus volatile mais offre une diversification géographique unique.

**TotalEnergies Marketing Côte d’Ivoire** : valeur défensive par excellence, bénéficiant de la consommation stable de carburant.

### Comment analyser une valeur BRVM

Pour évaluer une entreprise cotée, examinez :
- **Les résultats financiers** : chiffre d'affaires, bénéfice net, marge (publiés sur le site de la BRVM).
- **Le dividende** : montant, régularité et taux de distribution.
- **Le PER** : comparez-le avec les concurrents du même secteur.
- **La liquidité du titre** : volume moyen échangé quotidiennement. Les titres peu liquides sont plus difficiles à acheter/vendre.

### Les nouvelles cotations et l'avenir

La BRVM cherche activement à attirer de nouvelles entreprises, notamment des PME et des start-ups via un compartiment dédié.

### 3 points clés à retenir

1. **Le secteur financier et les télécoms dominent la BRVM**, ils offrent les titres les plus liquides et les meilleurs dividendes.
2. **Sonatel, Orange CI et Société Générale CI sont les blue chips** de référence pour constituer un portefeuille de base.
3. **Vérifiez la liquidité avant d'investir**, sur les titres peu échangés, il peut être difficile de vendre au prix souhaité.$t$,
       updated_at = now()
 where id = 'a5eac087-13e9-4230-9a98-c2e6d6a97129'
   and content = $t$## Les entreprises cotées à la BRVM

La BRVM compte plus de 45 entreprises cotées, représentant les plus grandes sociétés de la zone UEMOA. Connaître les principales valeurs, leurs secteurs d'activité et leurs caractéristiques est essentiel pour construire un portefeuille d'investissement éclairé.

### Les secteurs représentés

**Le secteur financier** est le plus représenté avec des banques comme la Société Générale Côte d'Ivoire, Ecobank Transnational, NSIA Banque, BOA (Bank of Africa) et Coris Bank. Ce secteur bénéficie de la croissance économique de la région et de la progression du taux de bancarisation.

**Les télécommunications** sont dominées par Sonatel (filiale d'Orange, opérant au Sénégal, Mali, Guinée, Guinée-Bissau et Sierra Leone) et Orange Côte d'Ivoire. Ce sont parmi les valeurs les plus liquides et les meilleures distributrices de dividendes de la BRVM.

**L'industrie** comprend des entreprises comme Solibra (brasserie), Nestlé CI (agroalimentaire), SOGB (caoutchouc), Unilever CI et Filtisac (emballage). Ces entreprises bénéficient de la croissance de la consommation locale.

**L'agriculture** est représentée par Palm CI (huile de palme), SAPH (hévéa) et SICOR (café-cacao). Ces valeurs sont sensibles aux cours mondiaux des matières premières.

**La distribution** comprend des sociétés comme Total CI (distribution de carburant), Vivo Energy CI et CFAO Motors.

### Les valeurs phares (Blue Chips)

Certaines entreprises sont considérées comme les « blue chips » de la BRVM, des valeurs de référence, liquides et fiables :

**Sonatel** : capitalisation boursière la plus importante de la BRVM. Leader des télécoms en Afrique de l'Ouest, elle verse des dividendes généreux et réguliers. C'est souvent la première action recommandée aux débutants.

**Orange CI** : deuxième opérateur télécom de la BRVM, avec une forte croissance portée par le mobile money et la data.

**Société Générale CI** : l'une des banques les plus rentables de la zone, avec un ROE élevé et des dividendes réguliers.

**Ecobank Transnational (ETI)** : la seule banque panafricaine cotée, présente dans 33 pays. Son cours est plus volatile mais offre une diversification géographique unique.

**Total CI** : valeur défensive par excellence, bénéficiant de la consommation stable de carburant.

### Comment analyser une valeur BRVM

Pour évaluer une entreprise cotée, examinez :
- **Les résultats financiers** : chiffre d'affaires, bénéfice net, marge (publiés sur le site de la BRVM).
- **Le dividende** : montant, régularité et taux de distribution.
- **Le PER** : comparez-le avec les concurrents du même secteur.
- **La liquidité du titre** : volume moyen échangé quotidiennement. Les titres peu liquides sont plus difficiles à acheter/vendre.

### Les nouvelles cotations et l'avenir

La BRVM cherche activement à attirer de nouvelles entreprises, notamment des PME et des start-ups via un compartiment dédié. L'objectif est de porter le nombre de cotations à plus de 100 entreprises dans les prochaines années, ce qui renforcerait la profondeur et l'attractivité du marché.

### 3 points clés à retenir

1. **Le secteur financier et les télécoms dominent la BRVM**, ils offrent les titres les plus liquides et les meilleurs dividendes.
2. **Sonatel, Orange CI et Société Générale CI sont les blue chips** de référence pour constituer un portefeuille de base.
3. **Vérifiez la liquidité avant d'investir**, sur les titres peu échangés, il peut être difficile de vendre au prix souhaité.$t$;

-- Règle du 26/11/2026 : les fourchettes de courtage et de garde, sans source, sont retirées ; les droits de la BRVM (0,3 %), conformes à la grille de SGI-Niger d'avril 2026, restent. Le BRVM 10 n'existe plus : le BRVM 30 le remplace (communiqué de la BRVM du 2 janvier 2023, page des indices de brvm.org).
update public.education_lessons
   set content = $t$## Investir à la BRVM : guide pratique

Investir à la BRVM est accessible à tout résident de la zone UEMOA, y compris depuis le Niger. Ce guide pratique vous accompagne étape par étape, de l'ouverture de votre compte-titres à la passation de votre premier ordre de bourse.

### Étape 1 : Choisir une SGI

Pour accéder à la BRVM, vous devez ouvrir un compte-titres auprès d'une **Société de Gestion et d'Intermédiation (SGI)** agréée par le CREPMF. Plusieurs SGI opèrent dans la zone UEMOA et acceptent les clients nigériens :

Critères de choix :
- **Accessibilité** : la SGI a-t-elle un bureau ou un correspondant au Niger ?
- **Plateforme en ligne** : propose-t-elle un accès digital pour passer des ordres ?
- **Frais** : comparez les commissions de courtage et les frais de garde annuels.
- **Service client** : la qualité du conseil et de l'accompagnement.

**Pour les résidents au Niger.** Une SGI de référence locale existe : SGI-Niger, basée à Niamey. Sa grille tarifaire exacte (frais d'ouverture, commissions, tenue de compte) et la liste des documents requis sont détaillées dans la leçon **"Ouvrir un compte-titres chez SGI-Niger"** de ce même cours.

### Étape 2 : Ouvrir un compte-titres

L'ouverture d'un compte-titres nécessite généralement :
- Une pièce d'identité valide (carte d'identité, passeport)
- Un justificatif de domicile
- Un RIB (Relevé d'Identité Bancaire)
- Le formulaire d'ouverture de compte de la SGI

Le processus prend quelques jours. Une fois le compte ouvert, vous recevez un numéro de compte et pouvez commencer à investir.

### Étape 3 : Approvisionner votre compte

Transférez des fonds de votre compte bancaire vers votre compte-titres auprès de la SGI. Le montant minimum d'investissement dépend de la SGI et du prix des actions visées, certaines actions BRVM se négocient à partir de quelques milliers de FCFA.

### Étape 4 : Passer un ordre de bourse

Il existe deux types d'ordres principaux :

**L'ordre au marché** : votre ordre sera exécuté au meilleur prix disponible. Avantage : exécution rapide. Inconvénient : vous ne maîtrisez pas le prix exact.

**L'ordre à cours limité** : vous fixez le prix maximum (achat) ou minimum (vente). L'ordre ne sera exécuté que si le marché atteint votre prix. C'est l'option recommandée pour maîtriser vos coûts.

Pour chaque ordre, précisez : le titre (code ISIN ou mnémonique), le sens (achat/vente), la quantité, le type d'ordre et sa validité.

### Étape 5 : Suivre et gérer son portefeuille

Une fois vos actions achetées :
- **Suivez les cours** sur le site de la BRVM ou via votre SGI.
- **Consultez les publications financières** des entreprises (résultats semestriels et annuels).
- **Participez aux dividendes** : les dividendes sont versés automatiquement sur votre compte, généralement une fois par an après l'assemblée générale.
- **Rééquilibrez** si nécessaire en vendant les positions trop concentrées.

### Les frais à connaître

<table>
<thead>
<tr>
<th>Type de frais</th>
<th>Montant indicatif</th>
</tr>
</thead>
<tbody>
<tr>
<td>Commission de courtage</td>
<td>Variable d’une SGI à l’autre</td>
</tr>
<tr>
<td>Frais de garde annuels</td>
<td>Variable d’une SGI à l’autre</td>
</tr>
<tr>
<td>Droits de marché (BRVM)</td>
<td>0,3 % par transaction</td>
</tr>
<tr>
<td>Taxe sur les transactions</td>
<td>Variable selon le pays</td>
</tr>
</tbody>
</table>

### Fiscalité à connaître (LF 2026)

Deux principes pour un investisseur BRVM résidant au Niger :

**Sur vos dividendes d'actions.** Les dividendes versés par une société cotée BRVM sont soumis à l'Impôt sur le Revenu des Valeurs Mobilières (IRVM), avec un prélèvement à la source. La retenue est généralement libératoire.

**Via les OPCVM, SICAV et SICAF.** Si vous investissez par un véhicule collectif géré par une SGI (un OPCVM ou une SICAV), les revenus distribués et les plus-values de cession de parts sont **exonérés d'IRCM** au Niger depuis la Loi de Finances 2026 (Article 178). C'est un avantage fiscal à considérer pour un portefeuille long terme.

Pour le détail des taux et des règles applicables à votre situation, voyez la leçon **"Fiscalité des placements"** du cours Entreprise et impôts.

### Conseils pour débuter

- Commencez avec un montant que vous pouvez vous permettre de perdre.
- Privilégiez les valeurs liquides du BRVM 30 pour vos premiers investissements.
- Diversifiez dès que possible entre secteurs et pays.
- Investissez régulièrement plutôt qu'en une seule fois (stratégie DCA).
- Pensez long terme : la BRVM récompense la patience.

### 3 points clés à retenir

1. **Ouvrez un compte-titres auprès d'une SGI agréée**, c'est la porte d'entrée obligatoire pour investir à la BRVM.
2. **Privilégiez les ordres à cours limité** pour maîtriser le prix de vos transactions.
3. **Commencez petit, diversifiez et pensez long terme**, la discipline et la patience sont les clés du succès en bourse.

### Avertissement

Les frais, taux et règles fiscales cités dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils varient selon la SGI choisie et peuvent évoluer. Les règles fiscales peuvent être modifiées par une future loi de finances. Avant de passer un ordre de bourse ou de choisir un véhicule d'investissement, consultez votre SGI pour les conditions en vigueur et, pour un conseil personnalisé sur votre portefeuille, un conseiller financier qualifié. Cette leçon fournit une information générale et ne constitue pas un conseil en investissement personnalisé.$t$,
       updated_at = now()
 where id = 'f9ccd454-4300-43dc-b8c7-d471b8724f20'
   and content = $t$## Investir à la BRVM : guide pratique

Investir à la BRVM est accessible à tout résident de la zone UEMOA, y compris depuis le Niger. Ce guide pratique vous accompagne étape par étape, de l'ouverture de votre compte-titres à la passation de votre premier ordre de bourse.

### Étape 1 : Choisir une SGI

Pour accéder à la BRVM, vous devez ouvrir un compte-titres auprès d'une **Société de Gestion et d'Intermédiation (SGI)** agréée par le CREPMF. Plusieurs SGI opèrent dans la zone UEMOA et acceptent les clients nigériens :

Critères de choix :
- **Accessibilité** : la SGI a-t-elle un bureau ou un correspondant au Niger ?
- **Plateforme en ligne** : propose-t-elle un accès digital pour passer des ordres ?
- **Frais** : comparez les commissions de courtage (généralement 1 à 2 % du montant de la transaction) et les frais de garde annuels.
- **Service client** : la qualité du conseil et de l'accompagnement.

**Pour les résidents au Niger.** Une SGI de référence locale existe : SGI-Niger, basée à Niamey. Sa grille tarifaire exacte (frais d'ouverture, commissions, tenue de compte) et la liste des documents requis sont détaillées dans la leçon **"Ouvrir un compte-titres chez SGI-Niger"** (catégorie Économie du Niger).

### Étape 2 : Ouvrir un compte-titres

L'ouverture d'un compte-titres nécessite généralement :
- Une pièce d'identité valide (carte d'identité, passeport)
- Un justificatif de domicile
- Un RIB (Relevé d'Identité Bancaire)
- Le formulaire d'ouverture de compte de la SGI

Le processus prend quelques jours. Une fois le compte ouvert, vous recevez un numéro de compte et pouvez commencer à investir.

### Étape 3 : Approvisionner votre compte

Transférez des fonds de votre compte bancaire vers votre compte-titres auprès de la SGI. Le montant minimum d'investissement dépend de la SGI et du prix des actions visées, certaines actions BRVM se négocient à partir de quelques milliers de FCFA.

### Étape 4 : Passer un ordre de bourse

Il existe deux types d'ordres principaux :

**L'ordre au marché** : votre ordre sera exécuté au meilleur prix disponible. Avantage : exécution rapide. Inconvénient : vous ne maîtrisez pas le prix exact.

**L'ordre à cours limité** : vous fixez le prix maximum (achat) ou minimum (vente). L'ordre ne sera exécuté que si le marché atteint votre prix. C'est l'option recommandée pour maîtriser vos coûts.

Pour chaque ordre, précisez : le titre (code ISIN ou mnémonique), le sens (achat/vente), la quantité, le type d'ordre et sa validité.

### Étape 5 : Suivre et gérer son portefeuille

Une fois vos actions achetées :
- **Suivez les cours** sur le site de la BRVM ou via votre SGI.
- **Consultez les publications financières** des entreprises (résultats semestriels et annuels).
- **Participez aux dividendes** : les dividendes sont versés automatiquement sur votre compte, généralement une fois par an après l'assemblée générale.
- **Rééquilibrez** si nécessaire en vendant les positions trop concentrées.

### Les frais à connaître

<table>
<thead>
<tr>
<th>Type de frais</th>
<th>Montant indicatif</th>
</tr>
</thead>
<tbody>
<tr>
<td>Commission de courtage</td>
<td>1 à 2 % par transaction</td>
</tr>
<tr>
<td>Frais de garde annuels</td>
<td>0,2 à 0,5 % de la valeur du portefeuille</td>
</tr>
<tr>
<td>Droits de marché (BRVM)</td>
<td>0,3 % par transaction</td>
</tr>
<tr>
<td>Taxe sur les transactions</td>
<td>Variable selon le pays</td>
</tr>
</tbody>
</table>

### Fiscalité à connaître (LF 2026)

Deux principes pour un investisseur BRVM résidant au Niger :

**Sur vos dividendes d'actions.** Les dividendes versés par une société cotée BRVM sont soumis à l'Impôt sur le Revenu des Valeurs Mobilières (IRVM), avec un prélèvement à la source. La retenue est généralement libératoire.

**Via les OPCVM, SICAV et SICAF.** Si vous investissez par un véhicule collectif géré par une SGI (un OPCVM ou une SICAV), les revenus distribués et les plus-values de cession de parts sont **exonérés d'IRCM** au Niger depuis la Loi de Finances 2026 (Article 178). C'est un avantage fiscal à considérer pour un portefeuille long terme.

Pour le détail des taux et des règles applicables à votre situation, voyez la leçon **"Fiscalité des revenus d'investissement"** (catégorie Fiscalité & Droit).

### Conseils pour débuter

- Commencez avec un montant que vous pouvez vous permettre de perdre.
- Privilégiez les valeurs liquides du BRVM 10 pour vos premiers investissements.
- Diversifiez dès que possible entre secteurs et pays.
- Investissez régulièrement plutôt qu'en une seule fois (stratégie DCA).
- Pensez long terme : la BRVM récompense la patience.

### 3 points clés à retenir

1. **Ouvrez un compte-titres auprès d'une SGI agréée**, c'est la porte d'entrée obligatoire pour investir à la BRVM.
2. **Privilégiez les ordres à cours limité** pour maîtriser le prix de vos transactions.
3. **Commencez petit, diversifiez et pensez long terme**, la discipline et la patience sont les clés du succès en bourse.

### Avertissement

Les frais, taux et règles fiscales cités dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils varient selon la SGI choisie et peuvent évoluer. Les règles fiscales peuvent être modifiées par une future loi de finances. Avant de passer un ordre de bourse ou de choisir un véhicule d'investissement, consultez votre SGI pour les conditions en vigueur et, pour un conseil personnalisé sur votre portefeuille, un conseiller financier qualifié. Cette leçon fournit une information générale et ne constitue pas un conseil en investissement personnalisé.$t$;

-- Règle du 26/11/2026 : la part des crédits bancaires de la zone, sans date ni source, est retirée.
update public.education_lessons
   set content = $t$## L'intégration financière en zone UEMOA

L'intégration financière est le processus par lequel les marchés financiers des pays d'une zone économique deviennent interconnectés et fonctionnent comme un marché unique. Dans l'UEMOA, cette intégration est l'un des objectifs fondamentaux de l'union, avec des avancées significatives mais aussi des défis persistants.

### Les fondements de l'intégration

L'UEMOA dispose de plusieurs atouts majeurs pour l'intégration financière :

**Une monnaie commune** : le franc CFA (XOF) élimine le risque de change entre les huit pays membres, facilitant les échanges commerciaux et financiers.

**Une banque centrale unique** : la BCEAO gère la politique monétaire commune, assure la stabilité des prix et supervise le système bancaire régional.

**Un cadre réglementaire harmonisé** : les règles bancaires, les normes comptables (SYSCOHADA) et la réglementation des marchés financiers (CREPMF) sont communes à tous les pays.

**Une bourse régionale** : la BRVM est l'incarnation même de l'intégration financière, un marché unique pour huit pays.

### Les réalisations

**Le système bancaire régional** : les banques opèrent librement dans toute la zone avec une licence unique. Un agrément accordé dans un pays permet d'exercer dans les sept autres. Des groupes comme Ecobank, BOA ou Coris Bank sont présents dans plusieurs pays de l'UEMOA.

**Le système de paiement** : la BCEAO a mis en place le **STAR-UEMOA** (système de règlement brut en temps réel) et le **SICA-UEMOA** (système de compensation) qui permettent des transferts interbancaires rapides entre les pays de la zone.

**Le marché des titres publics** : les États de l'UEMOA émettent des bons et obligations du Trésor sur un marché régional unifié, ce qui leur permet de se financer auprès d'investisseurs de toute la zone.

**Le mobile money** : les services de transfert d'argent mobile comme Orange Money, Moov Money ou Wave facilitent les transactions transfrontalières au sein de la zone à des coûts réduits.

### Les défis persistants

**Le faible taux de bancarisation** : malgré les progrès, une grande partie de la population reste exclue du système financier formel. Au Niger, le taux de bancarisation est parmi les plus faibles de la zone.

**Les disparités entre pays** : la Côte d’Ivoire et le Sénégal concentrent l’essentiel de l’activité financière, tandis que des pays comme le Niger ou la Guinée-Bissau restent en retard.

**L'accès au crédit** : les PME et les entrepreneurs ont souvent du mal à obtenir des financements bancaires, les banques préférant les grandes entreprises et les crédits à court terme.

**L'interopérabilité du mobile money** : malgré les progrès, les transferts entre opérateurs et entre pays ne sont pas encore totalement fluides.

### Les perspectives

La BCEAO et les institutions régionales travaillent sur plusieurs chantiers : le développement de la finance numérique, l'inclusion financière des populations rurales, le renforcement du marché des capitaux et la promotion de l'investissement intra-régional.

Pour les investisseurs nigériens, l'intégration financière ouvre des opportunités : accéder à des produits financiers de toute la zone, diversifier ses placements entre les huit pays et bénéficier de la dynamique économique régionale.

### 3 points clés à retenir

1. **L'UEMOA est un modèle d'intégration financière** en Afrique grâce à la monnaie commune, la BCEAO et la BRVM.
2. **Des défis persistent** : faible bancarisation, disparités entre pays et accès limité au crédit pour les PME.
3. **L'intégration offre des opportunités aux investisseurs** : un marché élargi à 8 pays, des produits diversifiés et des coûts de transaction réduits.$t$,
       updated_at = now()
 where id = 'b2320b5f-501d-4168-85cc-dbd64963ec23'
   and content = $t$## L'intégration financière en zone UEMOA

L'intégration financière est le processus par lequel les marchés financiers des pays d'une zone économique deviennent interconnectés et fonctionnent comme un marché unique. Dans l'UEMOA, cette intégration est l'un des objectifs fondamentaux de l'union, avec des avancées significatives mais aussi des défis persistants.

### Les fondements de l'intégration

L'UEMOA dispose de plusieurs atouts majeurs pour l'intégration financière :

**Une monnaie commune** : le franc CFA (XOF) élimine le risque de change entre les huit pays membres, facilitant les échanges commerciaux et financiers.

**Une banque centrale unique** : la BCEAO gère la politique monétaire commune, assure la stabilité des prix et supervise le système bancaire régional.

**Un cadre réglementaire harmonisé** : les règles bancaires, les normes comptables (SYSCOHADA) et la réglementation des marchés financiers (CREPMF) sont communes à tous les pays.

**Une bourse régionale** : la BRVM est l'incarnation même de l'intégration financière, un marché unique pour huit pays.

### Les réalisations

**Le système bancaire régional** : les banques opèrent librement dans toute la zone avec une licence unique. Un agrément accordé dans un pays permet d'exercer dans les sept autres. Des groupes comme Ecobank, BOA ou Coris Bank sont présents dans plusieurs pays de l'UEMOA.

**Le système de paiement** : la BCEAO a mis en place le **STAR-UEMOA** (système de règlement brut en temps réel) et le **SICA-UEMOA** (système de compensation) qui permettent des transferts interbancaires rapides entre les pays de la zone.

**Le marché des titres publics** : les États de l'UEMOA émettent des bons et obligations du Trésor sur un marché régional unifié, ce qui leur permet de se financer auprès d'investisseurs de toute la zone.

**Le mobile money** : les services de transfert d'argent mobile comme Orange Money, Moov Money ou Wave facilitent les transactions transfrontalières au sein de la zone à des coûts réduits.

### Les défis persistants

**Le faible taux de bancarisation** : malgré les progrès, une grande partie de la population reste exclue du système financier formel. Au Niger, le taux de bancarisation est parmi les plus faibles de la zone.

**Les disparités entre pays** : la Côte d'Ivoire et le Sénégal concentrent l'essentiel de l'activité financière (plus de 60 % des crédits bancaires de la zone), tandis que des pays comme le Niger ou la Guinée-Bissau restent en retard.

**L'accès au crédit** : les PME et les entrepreneurs ont souvent du mal à obtenir des financements bancaires, les banques préférant les grandes entreprises et les crédits à court terme.

**L'interopérabilité du mobile money** : malgré les progrès, les transferts entre opérateurs et entre pays ne sont pas encore totalement fluides.

### Les perspectives

La BCEAO et les institutions régionales travaillent sur plusieurs chantiers : le développement de la finance numérique, l'inclusion financière des populations rurales, le renforcement du marché des capitaux et la promotion de l'investissement intra-régional.

Pour les investisseurs nigériens, l'intégration financière ouvre des opportunités : accéder à des produits financiers de toute la zone, diversifier ses placements entre les huit pays et bénéficier de la dynamique économique régionale.

### 3 points clés à retenir

1. **L'UEMOA est un modèle d'intégration financière** en Afrique grâce à la monnaie commune, la BCEAO et la BRVM.
2. **Des défis persistent** : faible bancarisation, disparités entre pays et accès limité au crédit pour les PME.
3. **L'intégration offre des opportunités aux investisseurs** : un marché élargi à 8 pays, des produits diversifiés et des coûts de transaction réduits.$t$;

-- Règle du 26/11/2026 : la production annuelle mondiale, sans date ni source, est retirée.
update public.education_lessons
   set content = $t$## L'or : valeur refuge et ressource stratégique

L'or est le métal précieux par excellence. Depuis des millénaires, il fascine les civilisations et reste aujourd'hui un pilier du système financier mondial.

### Pourquoi l'or est-il une valeur refuge ?

En période d'incertitude, les investisseurs se tournent vers l'or car :
- Il conserve sa valeur sur le long terme
- Il est indépendant de tout gouvernement ou banque centrale
- Son offre est limitée
- Il est universellement reconnu et échangeable

### Comment est coté l'or ?

L'or est coté en **dollars par once troy** (31,1 grammes) sur les marchés internationaux :
- **London Bullion Market** : fixing biquotidien de référence
- **COMEX (New York)** : contrats à terme les plus liquides
- **Shanghai Gold Exchange** : marché physique chinois majeur

### Facteurs de prix

<table>
<thead>
<tr>
<th>Facteur</th>
<th>Impact sur l'or</th>
</tr>
</thead>
<tbody>
<tr>
<td>Inflation élevée</td>
<td>Hausse (protection du pouvoir d'achat)</td>
</tr>
<tr>
<td>Taux d'intérêt bas</td>
<td>Hausse (coût d'opportunité faible)</td>
</tr>
<tr>
<td>Dollar faible</td>
<td>Hausse (relation inverse)</td>
</tr>
<tr>
<td>Crise géopolitique</td>
<td>Hausse (refuge)</td>
</tr>
<tr>
<td>Croissance forte</td>
<td>Baisse (appétit pour le risque)</td>
</tr>
</tbody>
</table>

### L'or au Niger

Le Niger possède d'importants gisements aurifères :
- **Région de Tillabéri** : zones de Samira et Libiri
- **Exploitation artisanale** : des milliers d'orpailleurs dans le Liptako-Gourma
- **Enjeux** : formalisation du secteur, fiscalité, impact environnemental

### Investir dans l'or

Plusieurs façons d'investir dans l'or :
1. **Or physique** : lingots, pièces, bijoux
2. **ETF or** : fonds cotés adossés à l'or physique
3. **Actions minières** : sociétés d'extraction
4. **Contrats à terme** : marchés dérivés (pour investisseurs avertis)$t$,
       updated_at = now()
 where id = '04e47b2a-75c2-4f31-a0f8-8cab74583485'
   and content = $t$## L'or : valeur refuge et ressource stratégique

L'or est le métal précieux par excellence. Depuis des millénaires, il fascine les civilisations et reste aujourd'hui un pilier du système financier mondial.

### Pourquoi l'or est-il une valeur refuge ?

En période d'incertitude, les investisseurs se tournent vers l'or car :
- Il conserve sa valeur sur le long terme
- Il est indépendant de tout gouvernement ou banque centrale
- Son offre est limitée (environ 3 500 tonnes extraites par an)
- Il est universellement reconnu et échangeable

### Comment est coté l'or ?

L'or est coté en **dollars par once troy** (31,1 grammes) sur les marchés internationaux :
- **London Bullion Market** : fixing biquotidien de référence
- **COMEX (New York)** : contrats à terme les plus liquides
- **Shanghai Gold Exchange** : marché physique chinois majeur

### Facteurs de prix

<table>
<thead>
<tr>
<th>Facteur</th>
<th>Impact sur l'or</th>
</tr>
</thead>
<tbody>
<tr>
<td>Inflation élevée</td>
<td>Hausse (protection du pouvoir d'achat)</td>
</tr>
<tr>
<td>Taux d'intérêt bas</td>
<td>Hausse (coût d'opportunité faible)</td>
</tr>
<tr>
<td>Dollar faible</td>
<td>Hausse (relation inverse)</td>
</tr>
<tr>
<td>Crise géopolitique</td>
<td>Hausse (refuge)</td>
</tr>
<tr>
<td>Croissance forte</td>
<td>Baisse (appétit pour le risque)</td>
</tr>
</tbody>
</table>

### L'or au Niger

Le Niger possède d'importants gisements aurifères :
- **Région de Tillabéri** : zones de Samira et Libiri
- **Exploitation artisanale** : des milliers d'orpailleurs dans le Liptako-Gourma
- **Enjeux** : formalisation du secteur, fiscalité, impact environnemental

### Investir dans l'or

Plusieurs façons d'investir dans l'or :
1. **Or physique** : lingots, pièces, bijoux
2. **ETF or** : fonds cotés adossés à l'or physique
3. **Actions minières** : sociétés d'extraction
4. **Contrats à terme** : marchés dérivés (pour investisseurs avertis)$t$;

-- Règle du 26/11/2026 : le classement des producteurs de 2023, la part des contrats à long terme, la part du PIB et le nombre d'emplois, sans date ni source, sont retirés ; les dates d'événements restent. Imouraren n'est plus « en développement » : le permis d'exploitation a été retiré à Orano le 19 juin 2024 (World Nuclear News, AFP) et aucune source sûre ne dit son état actuel, la mention de son état part ; « l'un des plus grands gisements d'uranium au monde » (AFP, World Nuclear News) reste. À Arlit, la société publique TSUMCO SA remplace la SOMAÏR depuis 2026 (Financial Afrik, 21/05/2026 ; World Nuclear News, 26/08/2026 ; Sikafinance, 24/08/2026).
update public.education_lessons
   set content = $t$## L'uranium : enjeu stratégique du Niger

L'uranium est un élément radioactif utilisé principalement comme combustible dans les centrales nucléaires. Le Niger est historiquement l'un des plus grands producteurs mondiaux.

### Le marché mondial de l'uranium

L'uranium est coté en **dollars par livre** (lb) sous la forme d'U₃O₈ (yellowcake) :
- **Marché spot** : livraison immédiate
- **Contrats long terme** : négociés directement entre producteurs et électriciens

### L'uranium au Niger

#### Historique
- **1968** : Découverte des gisements d'Arlit
- **1971** : Début de l'exploitation par la SOMAIR (Société des Mines de l'Aïr)
- **1978** : Ouverture de la COMINAK (Compagnie Minière d'Akouta)
- **2024** : Renégociation des contrats miniers

#### Sites majeurs
- **Arlit** : mines à ciel ouvert (SOMAIR, remplacée en 2026 par la société publique TSUMCO SA)
- **Akouta** : mine souterraine (COMINAK, fermée en 2021)
- **Imouraren** : l’un des plus grands gisements d’uranium au monde

### Enjeux économiques

L’uranium représente historiquement une part significative des recettes d’exportation :

- **Fiscalité** : redevances et taxes sur l'extraction
- **Développement local** : financement d'infrastructures dans la région d'Agadez

### La renaissance nucléaire

La transition énergétique mondiale relance la demande d'uranium :
- L'énergie nucléaire est considérée comme « bas carbone »
- De nouveaux réacteurs sont construits en Chine, Inde, Europe
- Les SMR (petits réacteurs modulaires) ouvrent de nouvelles perspectives

Cela positionne le Niger comme un fournisseur stratégique pour les décennies à venir.$t$,
       updated_at = now()
 where id = 'bd6d5db1-d416-412d-896d-05443e13eb4d'
   and content = $t$## L'uranium : enjeu stratégique du Niger

L'uranium est un élément radioactif utilisé principalement comme combustible dans les centrales nucléaires. Le Niger est historiquement l'un des plus grands producteurs mondiaux.

### Le marché mondial de l'uranium

L'uranium est coté en **dollars par livre** (lb) sous la forme d'U₃O₈ (yellowcake) :
- **Marché spot** : livraison immédiate
- **Contrats long terme** : 80% des échanges, négociés directement entre producteurs et électriciens

### Les principaux producteurs (2023)

<table>
<thead>
<tr>
<th>Pays</th>
<th>Part mondiale</th>
</tr>
</thead>
<tbody>
<tr>
<td>Kazakhstan</td>
<td>~43%</td>
</tr>
<tr>
<td>Canada</td>
<td>~15%</td>
</tr>
<tr>
<td>Namibie</td>
<td>~11%</td>
</tr>
<tr>
<td>Australie</td>
<td>~8%</td>
</tr>
<tr>
<td>Niger</td>
<td>~5%</td>
</tr>
<tr>
<td>Russie</td>
<td>~5%</td>
</tr>
</tbody>
</table>

### L'uranium au Niger

#### Historique
- **1968** : Découverte des gisements d'Arlit
- **1971** : Début de l'exploitation par la SOMAIR (Société des Mines de l'Aïr)
- **1978** : Ouverture de la COMINAK (Compagnie Minière d'Akouta)
- **2024** : Renégociation des contrats miniers

#### Sites majeurs
- **Arlit** : mines à ciel ouvert (SOMAIR)
- **Akouta** : mine souterraine (COMINAK, fermée en 2021)
- **Imouraren** : méga-projet en développement (l'un des plus grands gisements mondiaux)

### Enjeux économiques

L'uranium représente historiquement 5-10% du PIB nigérien et une part significative des recettes d'exportation :

- **Emplois** : environ 4 000 emplois directs
- **Fiscalité** : redevances et taxes sur l'extraction
- **Développement local** : financement d'infrastructures dans la région d'Agadez

### La renaissance nucléaire

La transition énergétique mondiale relance la demande d'uranium :
- L'énergie nucléaire est considérée comme « bas carbone »
- De nouveaux réacteurs sont construits en Chine, Inde, Europe
- Les SMR (petits réacteurs modulaires) ouvrent de nouvelles perspectives

Cela positionne le Niger comme un fournisseur stratégique pour les décennies à venir.$t$;

-- Règle du 26/11/2026 : le volume quotidien de 2023 et la colonne des parts de marché (sans date ni source) sont retirés.
update public.education_lessons
   set content = $t$## Le marché des changes (Forex)

Le Forex (Foreign Exchange Market) est le plus grand marché financier au monde. Il fonctionne 24h/24, 5 jours par semaine.

### Fonctionnement du Forex

Le Forex est un marché **de gré à gré** (OTC), c'est-à-dire qu'il n'y a pas de bourse centralisée. Les transactions se font directement entre participants :

- **Banques centrales** : interviennent pour stabiliser leur monnaie
- **Banques commerciales** : principales opératrices du marché interbancaire
- **Entreprises** : couvrent leur risque de change sur les opérations internationales
- **Fonds d'investissement** : spéculent sur les mouvements de devises
- **Traders particuliers** : via des courtiers en ligne

### Les paires majeures

Les paires les plus échangées au monde :

<table>
<thead>
<tr>
<th>Paire</th>
<th>Surnom</th>
</tr>
</thead>
<tbody>
<tr>
<td>EUR/USD</td>
<td>« Fiber »</td>
</tr>
<tr>
<td>USD/JPY</td>
<td>« Gopher »</td>
</tr>
<tr>
<td>GBP/USD</td>
<td>« Cable »</td>
</tr>
<tr>
<td>USD/CHF</td>
<td>« Swissy »</td>
</tr>
</tbody>
</table>

### Spread et cotation

Le **spread** est l'écart entre le prix d'achat (ask) et le prix de vente (bid). C'est la rémunération du courtier. Plus une paire est liquide, plus le spread est faible.

### Impact sur l'Afrique de l'Ouest

Pour les économies de l'UEMOA, les variations EUR/USD ont un impact direct :
- **Dollar fort** → importations plus chères (pétrole, équipements)
- **Dollar faible** → exportations moins compétitives vers la zone dollar

### Risque de change pour les entreprises

Les entreprises nigériennes importatrices ou exportatrices doivent gérer le risque de change. Les outils disponibles incluent les contrats à terme, les options de change et la facturation en monnaie locale.$t$,
       updated_at = now()
 where id = '2672ebf3-2f85-4af6-a631-931c73700635'
   and content = $t$## Le marché des changes (Forex)

Le Forex (Foreign Exchange Market) est le plus grand marché financier au monde, avec un volume quotidien dépassant **7 500 milliards de dollars** (2023). Il fonctionne 24h/24, 5 jours par semaine.

### Fonctionnement du Forex

Le Forex est un marché **de gré à gré** (OTC), c'est-à-dire qu'il n'y a pas de bourse centralisée. Les transactions se font directement entre participants :

- **Banques centrales** : interviennent pour stabiliser leur monnaie
- **Banques commerciales** : principales opératrices du marché interbancaire
- **Entreprises** : couvrent leur risque de change sur les opérations internationales
- **Fonds d'investissement** : spéculent sur les mouvements de devises
- **Traders particuliers** : via des courtiers en ligne

### Les paires majeures

Les paires les plus échangées au monde :

<table>
<thead>
<tr>
<th>Paire</th>
<th>Surnom</th>
<th>Part du marché</th>
</tr>
</thead>
<tbody>
<tr>
<td>EUR/USD</td>
<td>« Fiber »</td>
<td>~24%</td>
</tr>
<tr>
<td>USD/JPY</td>
<td>« Gopher »</td>
<td>~13%</td>
</tr>
<tr>
<td>GBP/USD</td>
<td>« Cable »</td>
<td>~10%</td>
</tr>
<tr>
<td>USD/CHF</td>
<td>« Swissy »</td>
<td>~5%</td>
</tr>
</tbody>
</table>

### Spread et cotation

Le **spread** est l'écart entre le prix d'achat (ask) et le prix de vente (bid). C'est la rémunération du courtier. Plus une paire est liquide, plus le spread est faible.

### Impact sur l'Afrique de l'Ouest

Pour les économies de l'UEMOA, les variations EUR/USD ont un impact direct :
- **Dollar fort** → importations plus chères (pétrole, équipements)
- **Dollar faible** → exportations moins compétitives vers la zone dollar

### Risque de change pour les entreprises

Les entreprises nigériennes importatrices ou exportatrices doivent gérer le risque de change. Les outils disponibles incluent les contrats à terme, les options de change et la facturation en monnaie locale.$t$;

-- Règle du 26/11/2026 : le montant reçu en 2023 et les frais moyens par canal (sans date ni source) sont retirés, avec le tableau de comparaison des frais.
update public.education_lessons
   set content = $t$## Les transferts d'argent en Afrique de l'Ouest

Les transferts de fonds (remittances) constituent un flux financier majeur pour l'Afrique de l'Ouest, dépassant souvent l'aide publique au développement.

### L'importance des remittances

Pour le Niger, les transferts de la diaspora représentent une source vitale de devises et de revenus pour les ménages.

### Les canaux de transfert

#### Canaux formels
- **Western Union / MoneyGram** : réseau mondial, frais élevés
- **Banques** : virements SWIFT, lents et coûteux
- **Mobile money et wallets** : Orange Money, Moov Money, Airtel Money, Zamani Cash, MyNITA, AmanaTa, Wave. Transferts rapides, frais réduits, variables selon l'opérateur.
- **Fintechs internationales** : WorldRemit, Sendwave, Wise, frais réduits

#### Canal informel
- **Hawala / système informel** : réseau de confiance, pas de traçabilité, risques réglementaires

### Le rôle du mobile money

Le mobile money a révolutionné les transferts en Afrique de l'Ouest. Au Niger, l'adoption croissante permet :
- Des transferts instantanés entre particuliers
- Le paiement de factures et de commerçants
- L'accès à des services financiers de base sans compte bancaire

### Nouvelle fiscalité 2026 : la TDTA sur les transferts

Depuis le 1er janvier 2026, la Loi de Finances 2026 introduit la **Taxe sur les Dépôts et Transferts d'Argent (TDTA)** au Niger. Elle s'applique à toute opération de dépôt ou de transfert effectuée via les services de mobile money, les wallets (MyNITA, AmanaTa, Wave), les agences de transfert d'argent et les plateformes financières.

**Taux applicables :**
- **0,5%** du montant brut déposé ou transféré (régime général)
- **5%** pour les montants supérieurs à 2 000 000 FCFA

**Exonérations prévues :**
- Transferts internes au sein du réseau des personnes assujetties
- Paiements destinés aux impôts et taxes

**Exemple chiffré.** Un transfert de 200 000 FCFA entraîne 1 000 FCFA de TDTA, **qui s'ajoute aux frais de l'opérateur**. Pour les transferts supérieurs à 2 millions de FCFA (typiquement des transferts professionnels ou diaspora), la taxe passe à 5% : un transfert de 5 millions de FCFA = 250 000 FCFA de TDTA.

**À retenir :** pour les transferts internationaux via Western Union, MoneyGram ou équivalents, les frais affichés incluent généralement les frais de l'opérateur, mais la TDTA s'y ajoute si le retrait ou le dépôt se fait par un canal assujetti au Niger.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 394 bis à 394 nonies.)

### Réglementation

La BCEAO encadre les transferts internationaux pour lutter contre le blanchiment d'argent et le financement du terrorisme, tout en cherchant à réduire les coûts pour favoriser l'inclusion financière.

### Avertissement

Les canaux, frais et délais indiqués dans cette leçon sont indicatifs à la date de rédaction (avril 2026) et varient selon les opérateurs, les montants et les pays d'envoi et de réception. La TDTA et les réglementations peuvent évoluer. Vérifiez les conditions à jour auprès de l'opérateur ou du fournisseur de service avant tout transfert important. Cette leçon fournit une information générale et ne constitue pas un conseil financier personnalisé.$t$,
       updated_at = now()
 where id = 'f8f2e846-a0b4-4a0e-b436-1b883192847c'
   and content = $t$## Les transferts d'argent en Afrique de l'Ouest

Les transferts de fonds (remittances) constituent un flux financier majeur pour l'Afrique de l'Ouest, dépassant souvent l'aide publique au développement.

### L'importance des remittances

En 2023, l'Afrique subsaharienne a reçu environ **53 milliards de dollars** de transferts de la diaspora. Pour le Niger, ces transferts représentent une source vitale de devises et de revenus pour les ménages.

### Les canaux de transfert

#### Canaux formels
- **Western Union / MoneyGram** : réseau mondial, frais élevés (5-10%)
- **Banques** : virements SWIFT, lents et coûteux
- **Mobile money et wallets** : Orange Money, Moov Money, Airtel Money, Zamani Cash, MyNITA, AmanaTa, Wave. Transferts rapides, frais réduits, variables selon l'opérateur.
- **Fintechs internationales** : WorldRemit, Sendwave, Wise, frais réduits (1-3%)

#### Canal informel
- **Hawala / système informel** : réseau de confiance, pas de traçabilité, risques réglementaires

### Comparaison des frais

<table>
<thead>
<tr>
<th>Canal</th>
<th>Frais moyens</th>
<th>Délai</th>
<th>Accessibilité</th>
</tr>
</thead>
<tbody>
<tr>
<td>Western Union</td>
<td>5-10%</td>
<td>Immédiat</td>
<td>Très large</td>
</tr>
<tr>
<td>Virement bancaire</td>
<td>3-7%</td>
<td>2-5 jours</td>
<td>Limitée</td>
</tr>
<tr>
<td>Mobile money et wallets (Orange, Moov, Airtel, Zamani, MyNITA, AmanaTa, Wave)</td>
<td>0-3% (selon opérateur)</td>
<td>Immédiat</td>
<td>Large</td>
</tr>
<tr>
<td>Fintechs internationales</td>
<td>1-3%</td>
<td>Quelques heures</td>
<td>Smartphone requis</td>
</tr>
</tbody>
</table>

### Le rôle du mobile money

Le mobile money a révolutionné les transferts en Afrique de l'Ouest. Au Niger, l'adoption croissante permet :
- Des transferts instantanés entre particuliers
- Le paiement de factures et de commerçants
- L'accès à des services financiers de base sans compte bancaire

### Nouvelle fiscalité 2026 : la TDTA sur les transferts

Depuis le 1er janvier 2026, la Loi de Finances 2026 introduit la **Taxe sur les Dépôts et Transferts d'Argent (TDTA)** au Niger. Elle s'applique à toute opération de dépôt ou de transfert effectuée via les services de mobile money, les wallets (MyNITA, AmanaTa, Wave), les agences de transfert d'argent et les plateformes financières.

**Taux applicables :**
- **0,5%** du montant brut déposé ou transféré (régime général)
- **5%** pour les montants supérieurs à 2 000 000 FCFA

**Exonérations prévues :**
- Transferts internes au sein du réseau des personnes assujetties
- Paiements destinés aux impôts et taxes

**Exemple chiffré.** Un transfert de 200 000 FCFA entraîne 1 000 FCFA de TDTA, **qui s'ajoute aux frais de l'opérateur**. Pour les transferts supérieurs à 2 millions de FCFA (typiquement des transferts professionnels ou diaspora), la taxe passe à 5% : un transfert de 5 millions de FCFA = 250 000 FCFA de TDTA.

**À retenir :** pour les transferts internationaux via Western Union, MoneyGram ou équivalents, les frais affichés incluent généralement les frais de l'opérateur, mais la TDTA s'y ajoute si le retrait ou le dépôt se fait par un canal assujetti au Niger.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 394 bis à 394 nonies.)

### Réglementation

La BCEAO encadre les transferts internationaux pour lutter contre le blanchiment d'argent et le financement du terrorisme, tout en cherchant à réduire les coûts pour favoriser l'inclusion financière.

### Avertissement

Les canaux, frais et délais indiqués dans cette leçon sont indicatifs à la date de rédaction (avril 2026) et varient selon les opérateurs, les montants et les pays d'envoi et de réception. La TDTA et les réglementations peuvent évoluer. Vérifiez les conditions à jour auprès de l'opérateur ou du fournisseur de service avant tout transfert important. Cette leçon fournit une information générale et ne constitue pas un conseil financier personnalisé.$t$;

-- Règle du 26/11/2026 : les besoins par phase, les montants de prêt, les taux et les montants des prix, sans source, sont retirés.
update public.education_lessons
   set content = $t$## Financer sa startup au Niger

Le financement est le défi majeur des entrepreneurs nigériens. Voici un panorama complet des sources de financement disponibles.

### Les étapes de financement

<table>
<thead>
<tr>
<th>Phase</th>
<th>Sources typiques</th>
</tr>
</thead>
<tbody>
<tr>
<td>Idéation</td>
<td>Épargne, famille</td>
</tr>
<tr>
<td>Amorçage</td>
<td>Tontines, microfinance, concours</td>
</tr>
<tr>
<td>Lancement</td>
<td>Banques, investisseurs, subventions</td>
</tr>
<tr>
<td>Croissance</td>
<td>Fonds d'investissement, partenaires</td>
</tr>
</tbody>
</table>

### Sources de financement

#### 1. Autofinancement et love money
- Épargne personnelle
- Prêts familiaux et amicaux
- Tontines (épargne rotative)
- Avantage : pas de dilution ni d'intérêts

#### 2. Microfinance
- **ASUSU**, **Taanadi**, **Yarda**, **MCPEC**
- Avantage : accès plus facile que les banques

#### 3. Banques commerciales
- BOA, Ecobank, BIA Niger, Sonibank, Coris Bank
- Crédit d'investissement ou de fonds de roulement
- Nécessite un dossier solide et des garanties

#### 4. Structures d'accompagnement
- **Maison de l'Entreprise** : accompagnement à la création
- **CIPMEN** : incubateur pour startups innovantes
- **ANPE** : programmes de soutien à l'emploi indépendant
- **Hub CTIC** : incubation de startups tech

#### 5. Subventions et programmes
- **PEJIP** : Programme Emploi Jeunes et Immigration
- **Fonds d'appui aux PME** du Ministère du Commerce
- **Banque Mondiale / BAD** : programmes de développement du secteur privé
- **Coopération bilatérale** : GIZ, AFD, USAID

#### 6. Concours et compétitions
- Seedstars, Orange Ventures, Google for Startups
- Prix et accompagnement
- Excellente visibilité et réseau

### Incitations fiscales pour démarrer (LF 2026)

Avant même de chercher un financement, ces allègements fiscaux peuvent **réduire significativement le besoin de trésorerie** de votre première année :

**Taxe professionnelle (TP).**
- **1ère année d'imposition** : exonération **totale** de la taxe professionnelle pour toute entreprise individuelle ou société nouvellement créée
- **2e année d'exercice** : exonération de **50%** de la taxe professionnelle pour les entreprises créées par un **jeune entrepreneur âgé de 40 ans au plus**

**Déductibilité des charges (Art. 23).**
Pour qu'une charge de 2 000 000 FCFA ou plus soit **déductible fiscalement** (c'est-à-dire réduise votre bénéfice imposable), elle doit être **payée par procédé bancaire** : virement, chèque, mobile money ou carte. Les paiements en espèces sur ces montants ne sont plus déductibles. Concrètement, payez par voie bancaire ou électronique dès le démarrage.

**TVA récupérable (Art. 339).**
Même règle pour la TVA déductible : les achats de 2 000 000 FCFA ou plus payés en espèces n'ouvrent plus droit à récupération de TVA.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 23, 279 et 339.)

### Ce que les nouvelles taxes changent à votre trésorerie

La Loi de Finances 2026 introduit deux nouvelles taxes qui peuvent peser sur les flux financiers de votre jeune entreprise :

- **TDTA** (Taxe sur les Dépôts et Transferts d'Argent) : **0,5%** sur les transferts, **5%** au-delà de 2M FCFA. Concerne mobile money, wallets (MyNITA, AmanaTa, Wave), agences de transfert.
- **TPN** (Taxe sur les Paiements en Numéraire) : **1%** HT sur les paiements en espèces par les entreprises (exonéré si le paiement est inférieur ou égal à 100 000 FCFA).

**Conséquence pratique.** Privilégier les paiements bancaires et mobile money permet de rester déductible (Art. 23) et de réduire l'exposition à la TPN sur les espèces.

### Préparer un pitch investisseur

Structure en 10 slides :
1. Problème → 2. Solution → 3. Marché → 4. Modèle économique → 5. Traction
6. Équipe → 7. Concurrence → 8. Finances → 9. Demande → 10. Vision

### Avertissement

Les sources de financement, taux, conditions et incitations fiscales cités dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils peuvent évoluer selon les politiques publiques, les établissements financiers et les lois de finances annuelles. Avant de monter un dossier de financement ou d'engager des décisions fiscales significatives, consultez un conseiller en gestion, un expert-comptable ou la structure d'accompagnement concernée. Cette leçon fournit une information générale et ne constitue pas un conseil financier ni fiscal personnalisé.$t$,
       updated_at = now()
 where id = '499457cd-4790-4588-b81c-85c1f609b397'
   and content = $t$## Financer sa startup au Niger

Le financement est le défi majeur des entrepreneurs nigériens. Voici un panorama complet des sources de financement disponibles.

### Les étapes de financement

<table>
<thead>
<tr>
<th>Phase</th>
<th>Besoin</th>
<th>Sources typiques</th>
</tr>
</thead>
<tbody>
<tr>
<td>Idéation</td>
<td>0-2M FCFA</td>
<td>Épargne, famille</td>
</tr>
<tr>
<td>Amorçage</td>
<td>2-20M FCFA</td>
<td>Tontines, microfinance, concours</td>
</tr>
<tr>
<td>Lancement</td>
<td>20-100M FCFA</td>
<td>Banques, investisseurs, subventions</td>
</tr>
<tr>
<td>Croissance</td>
<td>100M+ FCFA</td>
<td>Fonds d'investissement, partenaires</td>
</tr>
</tbody>
</table>

### Sources de financement

#### 1. Autofinancement et love money
- Épargne personnelle
- Prêts familiaux et amicaux
- Tontines (épargne rotative)
- Avantage : pas de dilution ni d'intérêts

#### 2. Microfinance
- **ASUSU**, **Taanadi**, **Yarda**, **MCPEC**
- Prêts de 100 000 à 10 000 000 FCFA
- Taux : 12-24% par an
- Avantage : accès plus facile que les banques

#### 3. Banques commerciales
- BOA, Ecobank, BIA Niger, Sonibank, Coris Bank
- Crédit d'investissement ou de fonds de roulement
- Nécessite un dossier solide et des garanties
- Taux : 8-14% par an

#### 4. Structures d'accompagnement
- **Maison de l'Entreprise** : accompagnement à la création
- **CIPMEN** : incubateur pour startups innovantes
- **ANPE** : programmes de soutien à l'emploi indépendant
- **Hub CTIC** : incubation de startups tech

#### 5. Subventions et programmes
- **PEJIP** : Programme Emploi Jeunes et Immigration
- **Fonds d'appui aux PME** du Ministère du Commerce
- **Banque Mondiale / BAD** : programmes de développement du secteur privé
- **Coopération bilatérale** : GIZ, AFD, USAID

#### 6. Concours et compétitions
- Seedstars, Orange Ventures, Google for Startups
- Prix : 1-50 millions FCFA + accompagnement
- Excellente visibilité et réseau

### Incitations fiscales pour démarrer (LF 2026)

Avant même de chercher un financement, ces allègements fiscaux peuvent **réduire significativement le besoin de trésorerie** de votre première année :

**Taxe professionnelle (TP).**
- **1ère année d'imposition** : exonération **totale** de la taxe professionnelle pour toute entreprise individuelle ou société nouvellement créée
- **2e année d'exercice** : exonération de **50%** de la taxe professionnelle pour les entreprises créées par un **jeune entrepreneur âgé de 40 ans au plus**

**Déductibilité des charges (Art. 23).**
Pour qu'une charge de 2 000 000 FCFA ou plus soit **déductible fiscalement** (c'est-à-dire réduise votre bénéfice imposable), elle doit être **payée par procédé bancaire** : virement, chèque, mobile money ou carte. Les paiements en espèces sur ces montants ne sont plus déductibles. Concrètement, payez par voie bancaire ou électronique dès le démarrage.

**TVA récupérable (Art. 339).**
Même règle pour la TVA déductible : les achats de 2 000 000 FCFA ou plus payés en espèces n'ouvrent plus droit à récupération de TVA.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 23, 279 et 339.)

### Ce que les nouvelles taxes changent à votre trésorerie

La Loi de Finances 2026 introduit deux nouvelles taxes qui peuvent peser sur les flux financiers de votre jeune entreprise :

- **TDTA** (Taxe sur les Dépôts et Transferts d'Argent) : **0,5%** sur les transferts, **5%** au-delà de 2M FCFA. Concerne mobile money, wallets (MyNITA, AmanaTa, Wave), agences de transfert.
- **TPN** (Taxe sur les Paiements en Numéraire) : **1%** HT sur les paiements en espèces par les entreprises (exonéré si le paiement est inférieur ou égal à 100 000 FCFA).

**Conséquence pratique.** Privilégier les paiements bancaires et mobile money permet de rester déductible (Art. 23) et de réduire l'exposition à la TPN sur les espèces.

### Préparer un pitch investisseur

Structure en 10 slides :
1. Problème → 2. Solution → 3. Marché → 4. Modèle économique → 5. Traction
6. Équipe → 7. Concurrence → 8. Finances → 9. Demande → 10. Vision

### Avertissement

Les sources de financement, taux, conditions et incitations fiscales cités dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils peuvent évoluer selon les politiques publiques, les établissements financiers et les lois de finances annuelles. Avant de monter un dossier de financement ou d'engager des décisions fiscales significatives, consultez un conseiller en gestion, un expert-comptable ou la structure d'accompagnement concernée. Cette leçon fournit une information générale et ne constitue pas un conseil financier ni fiscal personnalisé.$t$;

-- Règle du 26/11/2026 : le tableau des taux, durées et apports types, sans source, est retiré ; la garantie qu'il citait reste dans la phrase. Calcul exact de l'exemple : 166 000 FCFA par mois pendant 180 mois au taux mensuel de 10 %/12 remboursent un emprunt de 15 447 535 FCFA, soit environ 15,4 millions et non 16.
update public.education_lessons
   set content = $t$## Financer son projet immobilier

Le financement est souvent le principal obstacle à l'investissement immobilier. Voici les options disponibles au Niger et en zone UEMOA.

### Les sources de financement

#### 1. Épargne personnelle
- La méthode la plus courante au Niger
- Pas de frais d'intérêt
- Nécessite patience et discipline
- Conseil : épargner au moins 30% du prix avant de chercher un crédit

#### 2. Crédit immobilier bancaire
Les banques au Niger proposent des crédits immobiliers, garantis par une hypothèque et une assurance.

Banques proposant des crédits immobiliers : BOA, Ecobank, BIA Niger, Sonibank

#### 3. Tontines et épargne collective
- Système d'épargne rotative traditionnel
- Permet de mobiliser rapidement un capital
- Basé sur la confiance et la solidarité communautaire

#### 4. Institutions de microfinance
- ASUSU, Yarda, Taanadi
- Montants plus limités mais accès facilité
- Taux généralement plus élevés que les banques

### Calculer sa capacité d'emprunt

La règle des 33% : vos remboursements mensuels ne doivent pas dépasser 1/3 de vos revenus.

> Salaire net : 500 000 FCFA/mois
> Capacité de remboursement : 166 000 FCFA/mois
> Sur 15 ans à 10 % : emprunt d’environ 15,4 millions de FCFA

### L'effet de levier immobilier

L'emprunt permet d'investir plus que son épargne disponible :

- **Sans levier** : 10M FCFA d'épargne → achat d'un studio
- **Avec levier** : 10M d'apport + 30M de crédit → achat d'un appartement T3

Si le bien prend 5% de valeur par an :
- Sans levier : +500 000 FCFA de plus-value
- Avec levier : +2 000 000 FCFA de plus-value (rendement sur fonds propres = 20%)

### Règle importante sur les paiements

Depuis la Loi de Finances 2026 (Art. 23 et 339), toute **charge ou achat d'un montant supérieur ou égal à 2 000 000 FCFA doit être réglé par procédé bancaire** (virement, chèque, mobile money, carte) pour être fiscalement déductible. Sur une transaction immobilière, cela signifie que les paiements partiels en espèces pour des montants supérieurs à ce seuil posent problème tant en termes de déductibilité que de TVA récupérable (pour un professionnel). Privilégiez toujours le virement ou le chèque certifié.

### Points de vigilance

- Bien calculer le coût total du crédit (intérêts + assurance + frais)
- Prévoir une marge pour les imprévus (travaux, vacance locative)
- Ne pas surestimer les revenus locatifs
- Vérifier les conditions de remboursement anticipé

### Avertissement

Les taux d'intérêt, durées et apports minimums cités sont indicatifs à la date de rédaction (avril 2026) et varient selon la banque et le profil emprunteur. Les règles fiscales peuvent être modifiées par une future loi de finances. Avant de contracter un crédit immobilier, comparez plusieurs offres et faites vérifier les clauses par un notaire ou un conseiller indépendant. Cette leçon fournit une information générale et ne constitue pas un conseil financier personnalisé.$t$,
       updated_at = now()
 where id = '5e5cb15d-314d-4b03-a02a-f52ec9c4f6d7'
   and content = $t$## Financer son projet immobilier

Le financement est souvent le principal obstacle à l'investissement immobilier. Voici les options disponibles au Niger et en zone UEMOA.

### Les sources de financement

#### 1. Épargne personnelle
- La méthode la plus courante au Niger
- Pas de frais d'intérêt
- Nécessite patience et discipline
- Conseil : épargner au moins 30% du prix avant de chercher un crédit

#### 2. Crédit immobilier bancaire
Les banques au Niger proposent des crédits immobiliers :

<table>
<thead>
<tr>
<th>Paramètre</th>
<th>Fourchette</th>
</tr>
</thead>
<tbody>
<tr>
<td>Taux d'intérêt</td>
<td>8-12% par an</td>
</tr>
<tr>
<td>Durée</td>
<td>5-20 ans</td>
</tr>
<tr>
<td>Apport personnel</td>
<td>20-30% minimum</td>
</tr>
<tr>
<td>Garantie</td>
<td>Hypothèque + assurance</td>
</tr>
</tbody>
</table>

Banques proposant des crédits immobiliers : BOA, Ecobank, BIA Niger, Sonibank

#### 3. Tontines et épargne collective
- Système d'épargne rotative traditionnel
- Permet de mobiliser rapidement un capital
- Basé sur la confiance et la solidarité communautaire

#### 4. Institutions de microfinance
- ASUSU, Yarda, Taanadi
- Montants plus limités mais accès facilité
- Taux généralement plus élevés que les banques

### Calculer sa capacité d'emprunt

La règle des 33% : vos remboursements mensuels ne doivent pas dépasser 1/3 de vos revenus.

> Salaire net : 500 000 FCFA/mois
> Capacité de remboursement : 166 000 FCFA/mois
> Sur 15 ans à 10% : emprunt d'environ 16 millions FCFA

### L'effet de levier immobilier

L'emprunt permet d'investir plus que son épargne disponible :

- **Sans levier** : 10M FCFA d'épargne → achat d'un studio
- **Avec levier** : 10M d'apport + 30M de crédit → achat d'un appartement T3

Si le bien prend 5% de valeur par an :
- Sans levier : +500 000 FCFA de plus-value
- Avec levier : +2 000 000 FCFA de plus-value (rendement sur fonds propres = 20%)

### Règle importante sur les paiements

Depuis la Loi de Finances 2026 (Art. 23 et 339), toute **charge ou achat d'un montant supérieur ou égal à 2 000 000 FCFA doit être réglé par procédé bancaire** (virement, chèque, mobile money, carte) pour être fiscalement déductible. Sur une transaction immobilière, cela signifie que les paiements partiels en espèces pour des montants supérieurs à ce seuil posent problème tant en termes de déductibilité que de TVA récupérable (pour un professionnel). Privilégiez toujours le virement ou le chèque certifié.

### Points de vigilance

- Bien calculer le coût total du crédit (intérêts + assurance + frais)
- Prévoir une marge pour les imprévus (travaux, vacance locative)
- Ne pas surestimer les revenus locatifs
- Vérifier les conditions de remboursement anticipé

### Avertissement

Les taux d'intérêt, durées et apports minimums cités sont indicatifs à la date de rédaction (avril 2026) et varient selon la banque et le profil emprunteur. Les règles fiscales peuvent être modifiées par une future loi de finances. Avant de contracter un crédit immobilier, comparez plusieurs offres et faites vérifier les clauses par un notaire ou un conseiller indépendant. Cette leçon fournit une information générale et ne constitue pas un conseil financier personnalisé.$t$;

-- Règle du 26/11/2026 : les taux des agences et de l'impôt sur les loyers, sans source, sont retirés ; les droits de mutation à 7 % contredisent le Code général des impôts 2026 (article 451) et partent aussi.
update public.education_lessons
   set content = $t$## Gérer et optimiser son patrimoine immobilier

Une fois le bien acquis, la gestion efficace détermine la rentabilité réelle de votre investissement.

### Gestion locative

#### En direct
- Rédiger le bail et l'état des lieux
- Percevoir les loyers et émettre les quittances
- Gérer les réparations et l'entretien
- Avantage : pas de frais de gestion
- Inconvénient : chronophage

#### Via un gestionnaire
- Agences immobilières, rémunérées par un pourcentage du loyer
- Gèrent la recherche de locataires, les encaissements, les litiges
- Recommandé si vous avez plusieurs biens ou habitez loin

### Optimiser le rendement

1. **Minimiser la vacance locative**
   - Fixer un loyer au prix du marché
   - Entretenir le bien régulièrement
   - Réagir vite aux demandes des locataires

2. **Maîtriser les charges**
   - Négocier les contrats (gardiennage, entretien)
   - Faire jouer la concurrence pour les travaux
   - Anticiper les grosses réparations

3. **Valoriser le bien**
   - Petits travaux à fort impact (peinture, revêtement)
   - Aménagement d'espaces (terrasse, parking)
   - Mise aux normes (électricité, plomberie)

### Diversification immobilière

Ne pas mettre tous ses œufs dans le même panier :

<table>
<thead>
<tr>
<th>Stratégie</th>
<th>Avantage</th>
<th>Risque</th>
</tr>
</thead>
<tbody>
<tr>
<td>Plusieurs studios</td>
<td>Mutualisation du risque locatif</td>
<td>Gestion multiple</td>
</tr>
<tr>
<td>Résidentiel + commercial</td>
<td>Diversification des revenus</td>
<td>Complexité</td>
</tr>
<tr>
<td>Niamey + villes secondaires</td>
<td>Rendements variés</td>
<td>Gestion à distance</td>
</tr>
<tr>
<td>Construction neuve</td>
<td>Marge de construction</td>
<td>Délais et dépassements</td>
</tr>
</tbody>
</table>

### Fiscalité immobilière au Niger

- **Taxe foncière** : due annuellement par le propriétaire
- **Impôt sur les revenus locatifs** : son taux dépend du régime d’imposition
- **Plus-value de cession** : imposée en cas de revente
- **Droits de mutation** : à la charge de l’acquéreur

### Exonérations et règles fiscales actualisées (LF 2026)

La Loi de Finances 2026 précise plusieurs éléments favorables pour le propriétaire :

**Exonération de la taxe immobilière (Art. 257).** Sont exonérés de la taxe immobilière (TI) :
- L'**immeuble affecté à la résidence principale** du chef de ménage, à condition de communiquer les références cadastrales à l'administration fiscale **avant le 1er février** de chaque année
- Les immeubles en banco ordinaire ou amélioré non productifs de revenus
- Les immeubles appartenant à l'État et aux collectivités territoriales non productifs de revenus

**Exonération de TVA (Art. 322 6°).** Les **revenus tirés de la location d'immeubles nus** sont exonérés de TVA. Pour un bailleur particulier, cela signifie qu'aucune TVA ne s'applique sur les loyers d'une location nue (non meublée, non commerciale).

**Paiements bancaires obligatoires (Art. 23 et 339).** Pour tout investisseur immobilier professionnel, les charges et achats ≥ 2 000 000 FCFA doivent être payés par procédé bancaire pour rester fiscalement déductibles.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 23, 257, 322 et 339.)

### Quand revendre ?

Signaux indiquant qu'il est temps de revendre :
- Le rendement locatif a fortement baissé
- Des travaux majeurs sont nécessaires
- Le quartier se dégrade
- Une plus-value significative peut être réalisée
- L'argent peut être mieux investi ailleurs

### Avertissement

Les taux, règles et exonérations fiscales cités dans cette leçon sont à jour au 1er janvier 2026 (Loi de Finances 2026). Ils peuvent être modifiés par une future loi de finances. La fiscalité des revenus locatifs varie selon le régime d'imposition, la nature du bail et le statut du bailleur. Avant toute décision patrimoniale significative, consultez un expert-comptable, un notaire ou la Direction générale des impôts du Niger. Cette leçon fournit une information générale et ne constitue pas un conseil patrimonial personnalisé.$t$,
       updated_at = now()
 where id = 'fc0fa3e3-c2f3-443d-bad0-7f96629d13e2'
   and content = $t$## Gérer et optimiser son patrimoine immobilier

Une fois le bien acquis, la gestion efficace détermine la rentabilité réelle de votre investissement.

### Gestion locative

#### En direct
- Rédiger le bail et l'état des lieux
- Percevoir les loyers et émettre les quittances
- Gérer les réparations et l'entretien
- Avantage : pas de frais de gestion
- Inconvénient : chronophage

#### Via un gestionnaire
- Agences immobilières : 5-10% du loyer
- Gèrent la recherche de locataires, les encaissements, les litiges
- Recommandé si vous avez plusieurs biens ou habitez loin

### Optimiser le rendement

1. **Minimiser la vacance locative**
   - Fixer un loyer au prix du marché
   - Entretenir le bien régulièrement
   - Réagir vite aux demandes des locataires

2. **Maîtriser les charges**
   - Négocier les contrats (gardiennage, entretien)
   - Faire jouer la concurrence pour les travaux
   - Anticiper les grosses réparations

3. **Valoriser le bien**
   - Petits travaux à fort impact (peinture, revêtement)
   - Aménagement d'espaces (terrasse, parking)
   - Mise aux normes (électricité, plomberie)

### Diversification immobilière

Ne pas mettre tous ses œufs dans le même panier :

<table>
<thead>
<tr>
<th>Stratégie</th>
<th>Avantage</th>
<th>Risque</th>
</tr>
</thead>
<tbody>
<tr>
<td>Plusieurs studios</td>
<td>Mutualisation du risque locatif</td>
<td>Gestion multiple</td>
</tr>
<tr>
<td>Résidentiel + commercial</td>
<td>Diversification des revenus</td>
<td>Complexité</td>
</tr>
<tr>
<td>Niamey + villes secondaires</td>
<td>Rendements variés</td>
<td>Gestion à distance</td>
</tr>
<tr>
<td>Construction neuve</td>
<td>Marge de construction</td>
<td>Délais et dépassements</td>
</tr>
</tbody>
</table>

### Fiscalité immobilière au Niger

- **Taxe foncière** : due annuellement par le propriétaire
- **Impôt sur les revenus locatifs** : 15-20% selon le régime
- **Plus-value de cession** : imposée en cas de revente
- **Droits de mutation** : 7% pour l'acquéreur

### Exonérations et règles fiscales actualisées (LF 2026)

La Loi de Finances 2026 précise plusieurs éléments favorables pour le propriétaire :

**Exonération de la taxe immobilière (Art. 257).** Sont exonérés de la taxe immobilière (TI) :
- L'**immeuble affecté à la résidence principale** du chef de ménage, à condition de communiquer les références cadastrales à l'administration fiscale **avant le 1er février** de chaque année
- Les immeubles en banco ordinaire ou amélioré non productifs de revenus
- Les immeubles appartenant à l'État et aux collectivités territoriales non productifs de revenus

**Exonération de TVA (Art. 322 6°).** Les **revenus tirés de la location d'immeubles nus** sont exonérés de TVA. Pour un bailleur particulier, cela signifie qu'aucune TVA ne s'applique sur les loyers d'une location nue (non meublée, non commerciale).

**Paiements bancaires obligatoires (Art. 23 et 339).** Pour tout investisseur immobilier professionnel, les charges et achats ≥ 2 000 000 FCFA doivent être payés par procédé bancaire pour rester fiscalement déductibles.

(Référence : Ordonnance n° 2025-44 du 31 décembre 2025 portant Loi de Finances 2026, articles 23, 257, 322 et 339.)

### Quand revendre ?

Signaux indiquant qu'il est temps de revendre :
- Le rendement locatif a fortement baissé
- Des travaux majeurs sont nécessaires
- Le quartier se dégrade
- Une plus-value significative peut être réalisée
- L'argent peut être mieux investi ailleurs

### Avertissement

Les taux, règles et exonérations fiscales cités dans cette leçon sont à jour au 1er janvier 2026 (Loi de Finances 2026). Ils peuvent être modifiés par une future loi de finances. La fiscalité des revenus locatifs varie selon le régime d'imposition, la nature du bail et le statut du bailleur. Avant toute décision patrimoniale significative, consultez un expert-comptable, un notaire ou la Direction générale des impôts du Niger. Cette leçon fournit une information générale et ne constitue pas un conseil patrimonial personnalisé.$t$;

-- Règle du 26/11/2026 : le rang mondial de la JSE, sans date, est retiré, comme le rang de « plus grande économie d'Afrique » du Nigeria, qui dépend de l'année et de la mesure. Le BRVM 10 est remplacé par le BRVM 30, qui « regroupe les trente valeurs les plus échangées sur un trimestre » (communiqué de la BRVM du 2 janvier 2023) ; la BRVM publie des indices généraux et sectoriels (page des indices de brvm.org, 23/12/2026) ; aucune fréquence de révision n'est publiée, elle part. L'indice du Nigeria s'appelle NGX All-Share Index, calculé par le Nigerian Exchange (ngxgroup.com) ; « Les Bourses » prend un s. Le MASI est le Moroccan All Shares Index (glossaire de l'AMMC, autorité marocaine des marchés de capitaux, ammc.ma).
update public.education_lessons
   set content = $t$## Les indices boursiers africains

Un indice boursier est un indicateur qui mesure la performance d'un ensemble d'actions représentatives d'un marché. Il sert de baromètre pour évaluer la santé d'une place financière et de référence pour comparer les performances des investisseurs. L'Afrique compte plusieurs indices importants qu'il est utile de connaître.

### Le BRVM Composite et le BRVM 30

La BRVM publie plusieurs indices, généraux ou sectoriels. Le **BRVM Composite** mesure la performance de l’ensemble des actions cotées à la bourse régionale. C’est l’indicateur le plus large de la santé du marché ouest-africain.

Le **BRVM 30** regroupe les trente valeurs les plus échangées sur un trimestre. Il a remplacé le BRVM 10, qui n’en comptait que dix. Il permet de suivre les valeurs les plus actives du marché.

### La Bourse de Johannesburg (JSE)

La **JSE** est la plus grande bourse d’Afrique. Son indice phare, le **JSE All Share Index**, regroupe les plus grandes entreprises sud-africaines dans les secteurs minier, financier et de la consommation. La JSE est un indicateur de la santé économique de l'Afrique australe.

### La Bourse du Nigeria (NGX)

Le **NGX All-Share Index** est l’indice de référence du Nigerian Exchange, la Bourse du Nigeria. Le marché nigérian est dominé par les secteurs bancaire, pétrolier et des télécommunications. Sa performance est étroitement liée aux cours du pétrole et au taux de change du naira.

### La Bourse du Kenya (NSE)

Le **NSE 20 Share Index** et le **NASI** (Nairobi All Share Index) sont les indices de référence du marché kenyan, le plus dynamique d'Afrique de l'Est. Le secteur bancaire et les télécommunications (avec Safaricom, l'inventeur de M-Pesa) dominent cet indice.

### Les Bourses d’Égypte et du Maroc

L’**EGX 30** (Égypte) et le **MASI** (Moroccan All Shares Index) sont les indices de référence d’Afrique du Nord. Le marché marocain est particulièrement intéressant pour les investisseurs francophones, avec des entreprises dans les secteurs bancaire, immobilier et des télécommunications.

### Pourquoi suivre les indices africains ?

Les indices permettent de comparer la performance des différents marchés africains entre eux et avec le reste du monde. Ils aident à identifier les opportunités d'investissement et à diversifier géographiquement son portefeuille. Pour un investisseur nigérien, la BRVM reste le marché le plus accessible, mais connaître les autres places africaines ouvre des perspectives.

### 3 points clés à retenir

1. **Le BRVM Composite est l'indice de référence** pour les investisseurs de la zone UEMOA, il couvre l'ensemble du marché régional.
2. **L'Afrique compte plusieurs places boursières majeures** : JSE, NGX, NSE, EGX et la Bourse de Casablanca, chacune avec ses spécificités.
3. **Suivre les indices permet de repérer les tendances** du marché et de comparer les performances entre pays et secteurs.$t$,
       updated_at = now()
 where id = 'ac66f4af-94e9-4f8c-a2f7-371528ff5cdb'
   and content = $t$## Les indices boursiers africains

Un indice boursier est un indicateur qui mesure la performance d'un ensemble d'actions représentatives d'un marché. Il sert de baromètre pour évaluer la santé d'une place financière et de référence pour comparer les performances des investisseurs. L'Afrique compte plusieurs indices importants qu'il est utile de connaître.

### Le BRVM Composite et le BRVM 10

La BRVM dispose de deux indices principaux. Le **BRVM Composite** mesure la performance de l'ensemble des actions cotées à la bourse régionale. C'est l'indicateur le plus large de la santé du marché ouest-africain.

Le **BRVM 10** est un indice plus sélectif composé des 10 actions les plus actives et les plus liquides. Il est recalculé chaque trimestre. C'est l'indice de référence pour les investisseurs qui souhaitent suivre les « poids lourds » du marché.

### La Bourse de Johannesburg (JSE)

La **JSE** est la plus grande bourse d'Afrique et la 19e mondiale par capitalisation. Son indice phare, le **JSE All Share Index**, regroupe les plus grandes entreprises sud-africaines dans les secteurs minier, financier et de la consommation. La JSE est un indicateur de la santé économique de l'Afrique australe.

### La Bourse du Nigeria (NGX)

Le **Nigeria Stock Exchange All Share Index** est l'indice de référence de la plus grande économie d'Afrique. Le marché nigérian est dominé par les secteurs bancaire, pétrolier et des télécommunications. Sa performance est étroitement liée aux cours du pétrole et au taux de change du naira.

### La Bourse du Kenya (NSE)

Le **NSE 20 Share Index** et le **NASI** (Nairobi All Share Index) sont les indices de référence du marché kenyan, le plus dynamique d'Afrique de l'Est. Le secteur bancaire et les télécommunications (avec Safaricom, l'inventeur de M-Pesa) dominent cet indice.

### Les Bourse d'Égypte et du Maroc

L'**EGX 30** (Égypte) et le **MASI** (Morocco All Shares Index) sont les indices de référence d'Afrique du Nord. Le marché marocain est particulièrement intéressant pour les investisseurs francophones, avec des entreprises dans les secteurs bancaire, immobilier et des télécommunications.

### Pourquoi suivre les indices africains ?

Les indices permettent de comparer la performance des différents marchés africains entre eux et avec le reste du monde. Ils aident à identifier les opportunités d'investissement et à diversifier géographiquement son portefeuille. Pour un investisseur nigérien, la BRVM reste le marché le plus accessible, mais connaître les autres places africaines ouvre des perspectives.

### 3 points clés à retenir

1. **Le BRVM Composite est l'indice de référence** pour les investisseurs de la zone UEMOA, il couvre l'ensemble du marché régional.
2. **L'Afrique compte plusieurs places boursières majeures** : JSE, NGX, NSE, EGX et la Bourse de Casablanca, chacune avec ses spécificités.
3. **Suivre les indices permet de repérer les tendances** du marché et de comparer les performances entre pays et secteurs.$t$;

-- Règle du 26/11/2026 : le PER moyen et les rendements de la BRVM, sans date ni source, sont retirés.
update public.education_lessons
   set content = $t$## Les ratios financiers clés

Les ratios financiers sont des indicateurs calculés à partir des états financiers d'une entreprise. Ils permettent d'évaluer rapidement sa rentabilité, sa solvabilité, sa liquidité et sa valorisation boursière. Maîtriser les ratios essentiels, c'est pouvoir comparer les entreprises entre elles et prendre des décisions d'investissement éclairées.

### Les ratios de rentabilité

**La marge nette** = Bénéfice net / Chiffre d'affaires × 100. Elle indique le pourcentage du chiffre d'affaires qui reste en bénéfice après toutes les charges. Une marge nette de 15 % signifie que pour 100 FCFA de ventes, l'entreprise conserve 15 FCFA de bénéfice. Plus la marge est élevée, plus l'entreprise est rentable.

**Le ROE** (Return on Equity / Rentabilité des capitaux propres) = Bénéfice net / Capitaux propres × 100. Il mesure combien l'entreprise génère de bénéfice pour chaque franc investi par les actionnaires. Un ROE de 20 % est considéré comme excellent. C'est l'un des ratios préférés de Warren Buffett.

**Le ROA** (Return on Assets / Rentabilité des actifs) = Bénéfice net / Total des actifs × 100. Il mesure l'efficacité avec laquelle l'entreprise utilise l'ensemble de ses actifs pour générer du profit.

### Les ratios de solvabilité

**Le ratio d'endettement** = Dettes totales / Capitaux propres. Il mesure le levier financier de l'entreprise. Un ratio inférieur à 1 est généralement sain. Au-delà de 2, l'entreprise est fortement endettée et donc plus vulnérable en cas de ralentissement.

**Le ratio de couverture des intérêts** = Résultat d'exploitation / Charges d'intérêts. Il indique la capacité de l'entreprise à honorer ses charges d'intérêts. Un ratio supérieur à 3 est rassurant.

### Les ratios de liquidité

**Le ratio de liquidité générale** = Actifs courants / Passifs courants. S'il est supérieur à 1, l'entreprise peut faire face à ses obligations à court terme. En dessous de 1, elle risque des difficultés de trésorerie.

**Le ratio de liquidité immédiate** = Trésorerie / Passifs courants. Plus strict, il ne considère que les liquidités disponibles immédiatement.

### Les ratios de valorisation boursière

**Le PER** (Price Earnings Ratio) = Cours de l'action / Bénéfice par action. C'est le ratio le plus utilisé pour évaluer si une action est chère ou bon marché. Un PER de 10 signifie que vous payez 10 fois les bénéfices annuels.

**Le rendement du dividende** = Dividende par action / Cours de l'action × 100. Il mesure le revenu annuel que rapporte l'action par rapport à son prix. Certaines actions BRVM offrent des rendements bien supérieurs aux taux d’épargne bancaire.

**Le PBR** (Price to Book Ratio) = Cours de l'action / Valeur comptable par action. Un PBR inférieur à 1 signifie que l'action se négocie en dessous de la valeur comptable de l'entreprise, potentielle opportunité pour un investisseur value.

### 3 points clés à retenir

1. **Le ROE et la marge nette mesurent la rentabilité**, cherchez des entreprises avec un ROE supérieur à 15 % et une marge nette stable.
2. **Le PER permet de comparer les valorisations**, comparez-le toujours au sein du même secteur pour un jugement pertinent.
3. **Le rendement du dividende est crucial à la BRVM**, de nombreuses entreprises offrent des dividendes attractifs et réguliers.$t$,
       updated_at = now()
 where id = 'd6687d9d-3983-4aef-8981-17aeea5b28d2'
   and content = $t$## Les ratios financiers clés

Les ratios financiers sont des indicateurs calculés à partir des états financiers d'une entreprise. Ils permettent d'évaluer rapidement sa rentabilité, sa solvabilité, sa liquidité et sa valorisation boursière. Maîtriser les ratios essentiels, c'est pouvoir comparer les entreprises entre elles et prendre des décisions d'investissement éclairées.

### Les ratios de rentabilité

**La marge nette** = Bénéfice net / Chiffre d'affaires × 100. Elle indique le pourcentage du chiffre d'affaires qui reste en bénéfice après toutes les charges. Une marge nette de 15 % signifie que pour 100 FCFA de ventes, l'entreprise conserve 15 FCFA de bénéfice. Plus la marge est élevée, plus l'entreprise est rentable.

**Le ROE** (Return on Equity / Rentabilité des capitaux propres) = Bénéfice net / Capitaux propres × 100. Il mesure combien l'entreprise génère de bénéfice pour chaque franc investi par les actionnaires. Un ROE de 20 % est considéré comme excellent. C'est l'un des ratios préférés de Warren Buffett.

**Le ROA** (Return on Assets / Rentabilité des actifs) = Bénéfice net / Total des actifs × 100. Il mesure l'efficacité avec laquelle l'entreprise utilise l'ensemble de ses actifs pour générer du profit.

### Les ratios de solvabilité

**Le ratio d'endettement** = Dettes totales / Capitaux propres. Il mesure le levier financier de l'entreprise. Un ratio inférieur à 1 est généralement sain. Au-delà de 2, l'entreprise est fortement endettée et donc plus vulnérable en cas de ralentissement.

**Le ratio de couverture des intérêts** = Résultat d'exploitation / Charges d'intérêts. Il indique la capacité de l'entreprise à honorer ses charges d'intérêts. Un ratio supérieur à 3 est rassurant.

### Les ratios de liquidité

**Le ratio de liquidité générale** = Actifs courants / Passifs courants. S'il est supérieur à 1, l'entreprise peut faire face à ses obligations à court terme. En dessous de 1, elle risque des difficultés de trésorerie.

**Le ratio de liquidité immédiate** = Trésorerie / Passifs courants. Plus strict, il ne considère que les liquidités disponibles immédiatement.

### Les ratios de valorisation boursière

**Le PER** (Price Earnings Ratio) = Cours de l'action / Bénéfice par action. C'est le ratio le plus utilisé pour évaluer si une action est chère ou bon marché. Un PER de 10 signifie que vous payez 10 fois les bénéfices annuels. Sur la BRVM, le PER moyen se situe autour de 8 à 12.

**Le rendement du dividende** = Dividende par action / Cours de l'action × 100. Il mesure le revenu annuel que rapporte l'action par rapport à son prix. Certaines actions BRVM offrent des rendements de 5 à 8 %, bien supérieurs aux taux d'épargne bancaire.

**Le PBR** (Price to Book Ratio) = Cours de l'action / Valeur comptable par action. Un PBR inférieur à 1 signifie que l'action se négocie en dessous de la valeur comptable de l'entreprise, potentielle opportunité pour un investisseur value.

### 3 points clés à retenir

1. **Le ROE et la marge nette mesurent la rentabilité**, cherchez des entreprises avec un ROE supérieur à 15 % et une marge nette stable.
2. **Le PER permet de comparer les valorisations**, comparez-le toujours au sein du même secteur pour un jugement pertinent.
3. **Le rendement du dividende est crucial à la BRVM**, de nombreuses entreprises offrent des dividendes attractifs et réguliers.$t$;

-- Règle du 26/11/2026 : la statistique des traders perdants, sans source, est retirée.
update public.education_lessons
   set content = $t$## Les biais cognitifs de l'investisseur

Notre cerveau est programmé pour survivre, pas pour investir. Les biais cognitifs sont des erreurs systématiques de raisonnement qui affectent nos décisions financières.

### Les biais les plus courants

#### 1. Biais de confirmation
Nous cherchons des informations qui confirment nos croyances et ignorons celles qui les contredisent.

**Exemple** : Vous achetez une action et ne lisez que les analyses positives, en ignorant les signaux d'alerte.

**Antidote** : Cherchez activement les arguments contraires à votre position.

#### 2. Biais d'ancrage
Nous nous fixons sur une information initiale (l'ancre) pour prendre nos décisions.

**Exemple** : « J'ai acheté à 10 000 FCFA, je ne vends pas en dessous. » Le prix d'achat ne devrait pas influencer la décision de vente.

**Antidote** : Évaluez chaque investissement sur ses perspectives futures, pas sur son prix passé.

#### 3. Aversion à la perte
La douleur d'une perte est environ 2 fois plus intense que le plaisir d'un gain équivalent.

**Conséquences** :
- Garder trop longtemps des positions perdantes (espoir de rebond)
- Vendre trop vite les positions gagnantes (peur de perdre les gains)

#### 4. Effet de troupeau
Nous suivons la foule plutôt que notre propre analyse.

**Exemple** : Acheter parce que « tout le monde achète » → bulle spéculative.

#### 5. Excès de confiance
Nous surévaluons notre capacité à prévoir les marchés.

### Comment se protéger ?

1. **Tenir un journal d'investissement** : notez vos décisions et leurs raisons
2. **Suivre une stratégie écrite** : ne déviez pas sous l'émotion
3. **Automatiser** : ordres programmés, investissement régulier
4. **Prendre du recul** : ne pas vérifier son portefeuille tous les jours
5. **Se former continuellement** : la connaissance réduit l'émotivité$t$,
       updated_at = now()
 where id = 'af0afbf7-3a0e-471c-ba7c-8eb35f643ffa'
   and content = $t$## Les biais cognitifs de l'investisseur

Notre cerveau est programmé pour survivre, pas pour investir. Les biais cognitifs sont des erreurs systématiques de raisonnement qui affectent nos décisions financières.

### Les biais les plus courants

#### 1. Biais de confirmation
Nous cherchons des informations qui confirment nos croyances et ignorons celles qui les contredisent.

**Exemple** : Vous achetez une action et ne lisez que les analyses positives, en ignorant les signaux d'alerte.

**Antidote** : Cherchez activement les arguments contraires à votre position.

#### 2. Biais d'ancrage
Nous nous fixons sur une information initiale (l'ancre) pour prendre nos décisions.

**Exemple** : « J'ai acheté à 10 000 FCFA, je ne vends pas en dessous. » Le prix d'achat ne devrait pas influencer la décision de vente.

**Antidote** : Évaluez chaque investissement sur ses perspectives futures, pas sur son prix passé.

#### 3. Aversion à la perte
La douleur d'une perte est environ 2 fois plus intense que le plaisir d'un gain équivalent.

**Conséquences** :
- Garder trop longtemps des positions perdantes (espoir de rebond)
- Vendre trop vite les positions gagnantes (peur de perdre les gains)

#### 4. Effet de troupeau
Nous suivons la foule plutôt que notre propre analyse.

**Exemple** : Acheter parce que « tout le monde achète » → bulle spéculative.

#### 5. Excès de confiance
Nous surévaluons notre capacité à prévoir les marchés.

**Statistique** : 80% des traders particuliers perdent de l'argent, pourtant la majorité pense faire partie des 20% gagnants.

### Comment se protéger ?

1. **Tenir un journal d'investissement** : notez vos décisions et leurs raisons
2. **Suivre une stratégie écrite** : ne déviez pas sous l'émotion
3. **Automatiser** : ordres programmés, investissement régulier
4. **Prendre du recul** : ne pas vérifier son portefeuille tous les jours
5. **Se former continuellement** : la connaissance réduit l'émotivité$t$;

-- Règle du 26/11/2026 : la projection de 2050 et le rang mondial du Niger pour l'uranium, sans source, sont retirés.
update public.education_lessons
   set content = $t$## Investir sur les marchés émergents

Les marchés émergents sont des économies en développement rapide qui offrent des opportunités d'investissement attractives mais comportent aussi des risques spécifiques. L'Afrique, et en particulier l'Afrique de l'Ouest, fait partie de cette catégorie. Comprendre les dynamiques de ces marchés est essentiel pour tout investisseur qui souhaite diversifier son portefeuille.

### Qu'est-ce qu'un marché émergent ?

Un marché émergent désigne un pays dont l'économie est en transition entre le statut de pays en développement et celui de pays développé. Ces marchés se caractérisent par une croissance économique supérieure à la moyenne mondiale, une classe moyenne en expansion et un processus d'industrialisation en cours.

En Afrique, des pays comme le Nigeria, le Kenya, le Ghana, la Côte d'Ivoire et le Sénégal sont considérés comme des marchés émergents ou « frontières » (frontier markets). Le Niger, avec son potentiel pétrolier et minier, attire également l'attention des investisseurs internationaux.

### Les opportunités

**La croissance démographique** est le premier atout de l'Afrique. Avec une population jeune en forte croissance, le continent représente un marché de consommation en pleine expansion.

**Les ressources naturelles** sont abondantes : pétrole, gaz, uranium, or, cobalt, terres arables. Le Niger est un producteur d’uranium et développe son secteur pétrolier.

**La transformation numérique** accélère le développement. Le mobile banking (comme M-Pesa ou les solutions de transfert d'argent au Niger) transforme l'accès aux services financiers et crée de nouvelles opportunités d'investissement.

**Les rendements potentiels** sont souvent supérieurs à ceux des marchés développés, précisément parce que ces marchés sont moins matures et offrent davantage de potentiel de croissance.

### Les risques spécifiques

**Le risque politique et réglementaire** est souvent plus élevé dans les marchés émergents. Les changements de gouvernement, les instabilités politiques ou les modifications réglementaires peuvent affecter rapidement les investissements.

**Le risque de liquidité** signifie qu'il peut être difficile d'acheter ou de vendre rapidement des titres, surtout sur les petites places boursières. À la BRVM, certaines actions sont peu échangées.

**Le risque de change** concerne les investissements en devises étrangères. Pour les investisseurs de la zone UEMOA, l'arrimage du FCFA à l'euro offre une protection partielle.

**Le manque de transparence** : la disponibilité et la qualité de l'information financière peuvent être inférieures à celles des marchés développés.

### Stratégie pour investir

Pour aborder les marchés émergents, privilégiez la **diversification** (ne concentrez pas tout sur un seul pays ou secteur), adoptez un **horizon long terme** (au moins 5 ans) et commencez par les titres les plus liquides et les mieux documentés.

### 3 points clés à retenir

1. **Les marchés émergents africains offrent un fort potentiel de croissance** porté par la démographie, les ressources naturelles et la transformation numérique.
2. **Les risques sont réels** : instabilité politique, liquidité limitée et manque de transparence exigent une approche prudente.
3. **La diversification et le long terme sont les clés** pour tirer profit des marchés émergents tout en maîtrisant les risques.$t$,
       updated_at = now()
 where id = 'cf2fdbe0-8170-4284-b07b-89d5c5e2df6f'
   and content = $t$## Investir sur les marchés émergents

Les marchés émergents sont des économies en développement rapide qui offrent des opportunités d'investissement attractives mais comportent aussi des risques spécifiques. L'Afrique, et en particulier l'Afrique de l'Ouest, fait partie de cette catégorie. Comprendre les dynamiques de ces marchés est essentiel pour tout investisseur qui souhaite diversifier son portefeuille.

### Qu'est-ce qu'un marché émergent ?

Un marché émergent désigne un pays dont l'économie est en transition entre le statut de pays en développement et celui de pays développé. Ces marchés se caractérisent par une croissance économique supérieure à la moyenne mondiale, une classe moyenne en expansion et un processus d'industrialisation en cours.

En Afrique, des pays comme le Nigeria, le Kenya, le Ghana, la Côte d'Ivoire et le Sénégal sont considérés comme des marchés émergents ou « frontières » (frontier markets). Le Niger, avec son potentiel pétrolier et minier, attire également l'attention des investisseurs internationaux.

### Les opportunités

**La croissance démographique** est le premier atout de l'Afrique. Avec une population jeune en forte croissance, le continent représente un marché de consommation en pleine expansion. D'ici 2050, un humain sur quatre sera africain.

**Les ressources naturelles** sont abondantes : pétrole, gaz, uranium, or, cobalt, terres arables. Le Niger est le quatrième producteur mondial d'uranium et développe son secteur pétrolier.

**La transformation numérique** accélère le développement. Le mobile banking (comme M-Pesa ou les solutions de transfert d'argent au Niger) transforme l'accès aux services financiers et crée de nouvelles opportunités d'investissement.

**Les rendements potentiels** sont souvent supérieurs à ceux des marchés développés, précisément parce que ces marchés sont moins matures et offrent davantage de potentiel de croissance.

### Les risques spécifiques

**Le risque politique et réglementaire** est souvent plus élevé dans les marchés émergents. Les changements de gouvernement, les instabilités politiques ou les modifications réglementaires peuvent affecter rapidement les investissements.

**Le risque de liquidité** signifie qu'il peut être difficile d'acheter ou de vendre rapidement des titres, surtout sur les petites places boursières. À la BRVM, certaines actions sont peu échangées.

**Le risque de change** concerne les investissements en devises étrangères. Pour les investisseurs de la zone UEMOA, l'arrimage du FCFA à l'euro offre une protection partielle.

**Le manque de transparence** : la disponibilité et la qualité de l'information financière peuvent être inférieures à celles des marchés développés.

### Stratégie pour investir

Pour aborder les marchés émergents, privilégiez la **diversification** (ne concentrez pas tout sur un seul pays ou secteur), adoptez un **horizon long terme** (au moins 5 ans) et commencez par les titres les plus liquides et les mieux documentés.

### 3 points clés à retenir

1. **Les marchés émergents africains offrent un fort potentiel de croissance** porté par la démographie, les ressources naturelles et la transformation numérique.
2. **Les risques sont réels** : instabilité politique, liquidité limitée et manque de transparence exigent une approche prudente.
3. **La diversification et le long terme sont les clés** pour tirer profit des marchés émergents tout en maîtrisant les risques.$t$;

-- Règle du 26/11/2026 : les montants de 2021 et 2023 sont retirés ; la définition de la TVL reste.
update public.education_lessons
   set content = $t$## La DeFi : finance décentralisée

La Finance Décentralisée (DeFi) est un écosystème de services financiers construits sur des blockchains publiques, fonctionnant sans intermédiaires traditionnels (banques, courtiers).

### Principe fondamental

Au lieu de faire confiance à une banque, vous faites confiance au **code informatique** (smart contracts) qui exécute automatiquement les opérations financières.

### Les piliers de la DeFi

#### 1. Échanges décentralisés (DEX)
- **Uniswap, PancakeSwap** : échangez des tokens sans intermédiaire
- Fonctionnent avec des « pools de liquidité » au lieu d'un carnet d'ordres
- Avantage : pas de KYC, pas de custody (vous gardez vos clés)

#### 2. Prêts et emprunts
- **Aave, Compound** : prêtez vos cryptos et gagnez des intérêts
- Empruntez en déposant un collatéral (sur-collatéralisé)
- Taux d'intérêt déterminés par l'offre et la demande

#### 3. Yield farming
- Déposez des liquidités dans un protocole
- Recevez des récompenses sous forme de tokens
- Rendements variables (parfois très élevés, mais risqués)

#### 4. Stablecoins décentralisés
- **DAI** : maintenu à 1 USD par un système de collatéral
- Alternative aux stablecoins centralisés (USDT, USDC)

### Les risques de la DeFi

<table>
<thead>
<tr>
<th>Risque</th>
<th>Description</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Smart contract</strong></td>
<td>Bug dans le code → perte de fonds</td>
</tr>
<tr>
<td><strong>Impermanent loss</strong></td>
<td>Perte en fournissant de la liquidité</td>
</tr>
<tr>
<td><strong>Rug pull</strong></td>
<td>Le créateur vide les fonds du protocole</td>
</tr>
<tr>
<td><strong>Oracle</strong></td>
<td>Données de prix manipulées</td>
</tr>
<tr>
<td><strong>Réglementaire</strong></td>
<td>Cadre juridique incertain</td>
</tr>
</tbody>
</table>

### Valeur totale verrouillée (TVL)

La TVL mesure le montant total déposé dans les protocoles DeFi.

### DeFi et inclusion financière en Afrique

La DeFi pourrait offrir :
- Des **services bancaires** aux non-bancarisés
- Des **taux d'épargne** supérieurs aux comptes bancaires traditionnels
- Des **transferts internationaux** instantanés et bon marché
- Des **micro-prêts** sans passer par une institution$t$,
       updated_at = now()
 where id = '2ee877bc-3072-4c77-af1f-b1dd53938d93'
   and content = $t$## La DeFi : finance décentralisée

La Finance Décentralisée (DeFi) est un écosystème de services financiers construits sur des blockchains publiques, fonctionnant sans intermédiaires traditionnels (banques, courtiers).

### Principe fondamental

Au lieu de faire confiance à une banque, vous faites confiance au **code informatique** (smart contracts) qui exécute automatiquement les opérations financières.

### Les piliers de la DeFi

#### 1. Échanges décentralisés (DEX)
- **Uniswap, PancakeSwap** : échangez des tokens sans intermédiaire
- Fonctionnent avec des « pools de liquidité » au lieu d'un carnet d'ordres
- Avantage : pas de KYC, pas de custody (vous gardez vos clés)

#### 2. Prêts et emprunts
- **Aave, Compound** : prêtez vos cryptos et gagnez des intérêts
- Empruntez en déposant un collatéral (sur-collatéralisé)
- Taux d'intérêt déterminés par l'offre et la demande

#### 3. Yield farming
- Déposez des liquidités dans un protocole
- Recevez des récompenses sous forme de tokens
- Rendements variables (parfois très élevés, mais risqués)

#### 4. Stablecoins décentralisés
- **DAI** : maintenu à 1 USD par un système de collatéral
- Alternative aux stablecoins centralisés (USDT, USDC)

### Les risques de la DeFi

<table>
<thead>
<tr>
<th>Risque</th>
<th>Description</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Smart contract</strong></td>
<td>Bug dans le code → perte de fonds</td>
</tr>
<tr>
<td><strong>Impermanent loss</strong></td>
<td>Perte en fournissant de la liquidité</td>
</tr>
<tr>
<td><strong>Rug pull</strong></td>
<td>Le créateur vide les fonds du protocole</td>
</tr>
<tr>
<td><strong>Oracle</strong></td>
<td>Données de prix manipulées</td>
</tr>
<tr>
<td><strong>Réglementaire</strong></td>
<td>Cadre juridique incertain</td>
</tr>
</tbody>
</table>

### Valeur totale verrouillée (TVL)

La TVL mesure le montant total déposé dans les protocoles DeFi. Elle a atteint 180 milliards USD fin 2021 avant de redescendre à environ 50 milliards en 2023.

### DeFi et inclusion financière en Afrique

La DeFi pourrait offrir :
- Des **services bancaires** aux non-bancarisés
- Des **taux d'épargne** supérieurs aux comptes bancaires traditionnels
- Des **transferts internationaux** instantanés et bon marché
- Des **micro-prêts** sans passer par une institution$t$;

-- Règle du 26/11/2026 : le chiffre de 2022 sur l'énergie est retiré, la baisse reste dite sans chiffre ; les dates d'événements restent.
update public.education_lessons
   set content = $t$## Ethereum et les smart contracts

Ethereum est une blockchain créée en 2015 par Vitalik Buterin. Contrairement au Bitcoin qui se concentre sur les paiements, Ethereum est une plateforme programmable permettant de créer des applications décentralisées (dApps).

### Bitcoin vs Ethereum

<table>
<thead>
<tr><th>Critère</th><th>Bitcoin</th><th>Ethereum</th></tr>
</thead>
<tbody>
<tr><td><strong>Objectif</strong></td><td>Monnaie numérique</td><td>Plateforme programmable</td></tr>
<tr><td><strong>Consensus</strong></td><td>Proof of Work</td><td>Proof of Stake (depuis 2022)</td></tr>
<tr><td><strong>Temps de bloc</strong></td><td>~10 minutes</td><td>~12 secondes</td></tr>
<tr><td><strong>Offre</strong></td><td>Limitée à 21M</td><td>Pas de limite fixe</td></tr>
<tr><td><strong>Smart contracts</strong></td><td>Limités</td><td>Complets (Turing-complete)</td></tr>
</tbody>
</table>

### Qu'est-ce qu'un smart contract ?

Un smart contract est un programme informatique qui s'exécute automatiquement sur la blockchain quand certaines conditions sont remplies.

**Exemple concret :**
> Si Alice envoie 1 ETH avant le 30 mars → transférer le NFT à Alice. Sinon → rembourser Alice.

Pas besoin de notaire, d'avocat ou de banque. Le code fait respecter l'accord.

### Comment fonctionne Ethereum ?

1. **L'Ether (ETH)** : la monnaie native qui paie les frais de transaction (« gas »)
2. **Gas** : unité mesurant le coût computationnel d'une opération
3. **EVM** (Ethereum Virtual Machine) : l'ordinateur mondial qui exécute les smart contracts
4. **Solidity** : le langage de programmation principal pour écrire des smart contracts

### Les applications d'Ethereum

- **DeFi** : prêts, échanges, épargne sans banque (Aave, Uniswap)
- **NFTs** : art numérique, certificats de propriété (OpenSea)
- **DAOs** : organisations gérées par le vote des membres
- **Gaming** : jeux avec économie décentralisée (Axie Infinity)
- **Identité** : systèmes d'identité numérique vérifiable

### The Merge : passage au Proof of Stake

En septembre 2022, Ethereum est passé du Proof of Work au Proof of Stake :
- **Forte réduction** de la consommation énergétique
- Les validateurs mettent en jeu (« stake ») 32 ETH minimum
- Récompenses pour les validateurs honnêtes, pénalités pour les malveillants

### Cas d'usage en Afrique de l'Ouest

Ethereum et ses smart contracts pourraient faciliter :
- **Le commerce** : contrats automatisés pour l'import/export
- **L'agriculture** : assurances paramétriques basées sur la météo
- **L'éducation** : diplômes vérifiables sur blockchain
- **Le foncier** : registres de propriété transparents et immuables$t$,
       updated_at = now()
 where id = 'fa0a812c-8ed4-4ade-9a19-5a29a00e1680'
   and content = $t$## Ethereum et les smart contracts

Ethereum est une blockchain créée en 2015 par Vitalik Buterin. Contrairement au Bitcoin qui se concentre sur les paiements, Ethereum est une plateforme programmable permettant de créer des applications décentralisées (dApps).

### Bitcoin vs Ethereum

<table>
<thead>
<tr><th>Critère</th><th>Bitcoin</th><th>Ethereum</th></tr>
</thead>
<tbody>
<tr><td><strong>Objectif</strong></td><td>Monnaie numérique</td><td>Plateforme programmable</td></tr>
<tr><td><strong>Consensus</strong></td><td>Proof of Work</td><td>Proof of Stake (depuis 2022)</td></tr>
<tr><td><strong>Temps de bloc</strong></td><td>~10 minutes</td><td>~12 secondes</td></tr>
<tr><td><strong>Offre</strong></td><td>Limitée à 21M</td><td>Pas de limite fixe</td></tr>
<tr><td><strong>Smart contracts</strong></td><td>Limités</td><td>Complets (Turing-complete)</td></tr>
</tbody>
</table>

### Qu'est-ce qu'un smart contract ?

Un smart contract est un programme informatique qui s'exécute automatiquement sur la blockchain quand certaines conditions sont remplies.

**Exemple concret :**
> Si Alice envoie 1 ETH avant le 30 mars → transférer le NFT à Alice. Sinon → rembourser Alice.

Pas besoin de notaire, d'avocat ou de banque. Le code fait respecter l'accord.

### Comment fonctionne Ethereum ?

1. **L'Ether (ETH)** : la monnaie native qui paie les frais de transaction (« gas »)
2. **Gas** : unité mesurant le coût computationnel d'une opération
3. **EVM** (Ethereum Virtual Machine) : l'ordinateur mondial qui exécute les smart contracts
4. **Solidity** : le langage de programmation principal pour écrire des smart contracts

### Les applications d'Ethereum

- **DeFi** : prêts, échanges, épargne sans banque (Aave, Uniswap)
- **NFTs** : art numérique, certificats de propriété (OpenSea)
- **DAOs** : organisations gérées par le vote des membres
- **Gaming** : jeux avec économie décentralisée (Axie Infinity)
- **Identité** : systèmes d'identité numérique vérifiable

### The Merge : passage au Proof of Stake

En septembre 2022, Ethereum est passé du Proof of Work au Proof of Stake :
- **Réduction de 99,95%** de la consommation énergétique
- Les validateurs mettent en jeu (« stake ») 32 ETH minimum
- Récompenses pour les validateurs honnêtes, pénalités pour les malveillants

### Cas d'usage en Afrique de l'Ouest

Ethereum et ses smart contracts pourraient faciliter :
- **Le commerce** : contrats automatisés pour l'import/export
- **L'agriculture** : assurances paramétriques basées sur la météo
- **L'éducation** : diplômes vérifiables sur blockchain
- **Le foncier** : registres de propriété transparents et immuables$t$;

-- Règle du 26/11/2026 : la baisse du Bitcoin en 2022 est retirée.
update public.education_lessons
   set content = $t$## Risques et régulation des cryptomonnaies

Les cryptomonnaies offrent des opportunités mais comportent des risques importants. Comprendre ces risques et le cadre réglementaire est essentiel avant d'investir.

### Les principaux risques

#### 1. Volatilité extrême
- Des altcoins peuvent perdre 90% ou plus en quelques jours
- **Conseil** : n'investissez que ce que vous pouvez perdre

#### 2. Arnaques et fraudes
Les arnaques les plus courantes :
- **Ponzi / pyramides** : promesses de rendements garantis (ex : OneCoin, BitConnect)
- **Rug pulls** : le créateur disparaît avec les fonds
- **Phishing** : faux sites ou emails imitant des plateformes légitimes
- **Faux airdrops** : liens malveillants demandant votre seed phrase

#### 3. Risques techniques
- Perte de clés privées (fonds irrécupérables)
- Bugs dans les smart contracts
- Attaques de type 51%

#### 4. Risques réglementaires
- Interdiction dans certains pays
- Changements de politique fiscale
- Gel de comptes sur les plateformes centralisées

### La régulation dans le monde

<table>
<thead>
<tr><th>Région</th><th>Approche</th><th>Statut</th></tr>
</thead>
<tbody>
<tr><td><strong>Union Européenne</strong></td><td>Régulation MiCA</td><td>Cadre complet depuis 2024</td></tr>
<tr><td><strong>États-Unis</strong></td><td>SEC + CFTC</td><td>En cours de clarification</td></tr>
<tr><td><strong>Chine</strong></td><td>Interdiction totale</td><td>Minage et trading interdits</td></tr>
<tr><td><strong>Nigéria</strong></td><td>Régulation progressive</td><td>Cadre en développement</td></tr>
<tr><td><strong>UEMOA / Niger</strong></td><td>Pas de cadre spécifique</td><td>Prudence de la BCEAO</td></tr>
</tbody>
</table>

### Position de la BCEAO

La Banque Centrale des États de l'Afrique de l'Ouest (BCEAO) :
- N'a pas interdit les cryptomonnaies mais **déconseille** leur utilisation
- Ne reconnaît pas les cryptos comme monnaie légale
- Travaille sur un cadre réglementaire adapté
- Étudie la possibilité d'une monnaie numérique de banque centrale (MNBC)

### Comment se protéger ?

1. **Éducation** : comprenez ce dans quoi vous investissez
2. **Recherche** : vérifiez l'équipe, le code source, la communauté d'un projet
3. **Diversification** : ne mettez pas tout dans une seule crypto
4. **Plateformes régulées** : préférez les échanges réglementés
5. **Fiscalité** : déclarez vos gains selon la législation locale
6. **Prudence** : si c'est trop beau pour être vrai, c'est probablement une arnaque

### Signaux d'alerte (red flags)

- Promesses de rendements garantis
- Pression pour investir rapidement
- Impossibilité de retirer ses fonds
- Anonymat total de l'équipe du projet
- Pas de livre blanc ou documentation technique$t$,
       updated_at = now()
 where id = 'bbc806a7-455f-4804-874a-77eeb0275e4d'
   and content = $t$## Risques et régulation des cryptomonnaies

Les cryptomonnaies offrent des opportunités mais comportent des risques importants. Comprendre ces risques et le cadre réglementaire est essentiel avant d'investir.

### Les principaux risques

#### 1. Volatilité extrême
- Le Bitcoin a perdu 65% de sa valeur en 2022
- Des altcoins peuvent perdre 90% ou plus en quelques jours
- **Conseil** : n'investissez que ce que vous pouvez perdre

#### 2. Arnaques et fraudes
Les arnaques les plus courantes :
- **Ponzi / pyramides** : promesses de rendements garantis (ex : OneCoin, BitConnect)
- **Rug pulls** : le créateur disparaît avec les fonds
- **Phishing** : faux sites ou emails imitant des plateformes légitimes
- **Faux airdrops** : liens malveillants demandant votre seed phrase

#### 3. Risques techniques
- Perte de clés privées (fonds irrécupérables)
- Bugs dans les smart contracts
- Attaques de type 51%

#### 4. Risques réglementaires
- Interdiction dans certains pays
- Changements de politique fiscale
- Gel de comptes sur les plateformes centralisées

### La régulation dans le monde

<table>
<thead>
<tr><th>Région</th><th>Approche</th><th>Statut</th></tr>
</thead>
<tbody>
<tr><td><strong>Union Européenne</strong></td><td>Régulation MiCA</td><td>Cadre complet depuis 2024</td></tr>
<tr><td><strong>États-Unis</strong></td><td>SEC + CFTC</td><td>En cours de clarification</td></tr>
<tr><td><strong>Chine</strong></td><td>Interdiction totale</td><td>Minage et trading interdits</td></tr>
<tr><td><strong>Nigéria</strong></td><td>Régulation progressive</td><td>Cadre en développement</td></tr>
<tr><td><strong>UEMOA / Niger</strong></td><td>Pas de cadre spécifique</td><td>Prudence de la BCEAO</td></tr>
</tbody>
</table>

### Position de la BCEAO

La Banque Centrale des États de l'Afrique de l'Ouest (BCEAO) :
- N'a pas interdit les cryptomonnaies mais **déconseille** leur utilisation
- Ne reconnaît pas les cryptos comme monnaie légale
- Travaille sur un cadre réglementaire adapté
- Étudie la possibilité d'une monnaie numérique de banque centrale (MNBC)

### Comment se protéger ?

1. **Éducation** : comprenez ce dans quoi vous investissez
2. **Recherche** : vérifiez l'équipe, le code source, la communauté d'un projet
3. **Diversification** : ne mettez pas tout dans une seule crypto
4. **Plateformes régulées** : préférez les échanges réglementés
5. **Fiscalité** : déclarez vos gains selon la législation locale
6. **Prudence** : si c'est trop beau pour être vrai, c'est probablement une arnaque

### Signaux d'alerte (red flags)

- Promesses de rendements garantis
- Pression pour investir rapidement
- Impossibilité de retirer ses fonds
- Anonymat total de l'équipe du projet
- Pas de livre blanc ou documentation technique$t$;

-- Règle du 26/11/2026 : le prix de 12 500 FCFA n'est pas un cours vérifié de Sonatel ; l'exemple ne nomme plus la société, les tarifs datés d'avril 2026 restent.
update public.education_lessons
   set content = $t$## Ouvrir un compte-titres chez SGI-Niger

La leçon “Investir à la BRVM : guide pratique” a posé le cadre général. Celle-ci entre dans le concret pour un résident nigérien : comment ouvrir un compte chez **SGI-Niger**, la société de gestion et d'intermédiation installée à Niamey, et à quels frais vous attendre.

### Pourquoi SGI-Niger pour un résident nigérien

SGI-Niger est une SGI agréée par le CREPMF, présente physiquement à Niamey. Ses avantages pour vous :
- Un interlocuteur local joignable
- Des démarches administratives en personne possibles
- Un service en franc CFA, sans frais de change
- Un compte-titres conservé localement

Vous pouvez aussi passer par d'autres SGI de la région (leur liste officielle est sur le site du CREPMF), mais SGI-Niger reste le choix le plus simple pour une première expérience de la Bourse sans vous déplacer.

### Les documents à fournir

Pour ouvrir un compte-titres chez SGI-Niger, préparez :
- Une photocopie de votre pièce d'identité (CNI ou passeport)
- Des photos d'identité récentes
- Un justificatif de domicile

Contactez directement SGI-Niger pour les conditions à jour (délai d'activation, documents complémentaires éventuels en fonction de votre profil).

### La grille tarifaire SGI-Niger

Voici les principaux tarifs publics de SGI-Niger (conditions générales, hors taxes) :

**À l'ouverture.**
- Personne physique : 10 000 FCFA
- Personne morale : 20 000 FCFA

**Sur chaque transaction d'achat ou de vente.**
- Commission de courtage SGI-Niger : 1% du montant
- Commission de courtage BRVM et DC/BR : 0,3% du montant

**Frais récurrents.**
- Tenue de compte : 1 500 FCFA par trimestre
- Commission de conservation : 0,25% par an de la valeur du portefeuille
- Commission de valorisation : 0,03% de la valeur du portefeuille

**Services optionnels.**
- Bourse en ligne : 2 000 FCFA par trimestre
- Transfert de titres : 5 000 FCFA par ligne
- Clôture de compte : 15 000 FCFA

### Exemple chiffré : achat de 50 actions

Prix par action : 12 500 FCFA. Montant de l'ordre : 625 000 FCFA.

| Ligne de frais | Calcul | Montant |
|---|---|---|
| Commission SGI-Niger (1%) | 625 000 × 0,01 | 6 250 FCFA |
| Commission BRVM et DC/BR (0,3%) | 625 000 × 0,003 | 1 875 FCFA |
| **Total frais de transaction** | | **8 125 FCFA** |

Si vous revendez un jour, vous paierez de nouveau ces commissions sur la vente. Sur l'année, ajoutez les 6 000 FCFA de tenue de compte (4 × 1 500) et 0,25% de la valeur moyenne du portefeuille en commission de conservation.

### Points à retenir

1. SGI-Niger est votre point d'entrée local pour la BRVM depuis le Niger.
2. Trois documents suffisent pour ouvrir : pièce d'identité, photos, justificatif de domicile.
3. Les frais de transaction cumulés sont de 1% SGI-Niger + 0,3% BRVM et DC/BR, plus les frais annuels de tenue de compte et de conservation.
4. Pour la fiscalité applicable aux plus-values et aux dividendes, consultez un conseiller fiscal ou votre SGI.

### Avertissement

Les tarifs et conditions cités dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils peuvent évoluer. Contactez directement SGI-Niger ou consultez le site officiel du CREPMF pour les conditions à jour avant toute démarche d'ouverture de compte ou de transaction. Cette leçon fournit une information générale et ne constitue pas un conseil en investissement personnalisé.
$t$,
       updated_at = now()
 where id = 'af27e4c9-b9bb-4751-8db5-135f6034cea9'
   and content = $t$## Ouvrir un compte-titres chez SGI-Niger

La leçon “Investir à la BRVM : guide pratique” a posé le cadre général. Celle-ci entre dans le concret pour un résident nigérien : comment ouvrir un compte chez **SGI-Niger**, la société de gestion et d'intermédiation installée à Niamey, et à quels frais vous attendre.

### Pourquoi SGI-Niger pour un résident nigérien

SGI-Niger est une SGI agréée par le CREPMF, présente physiquement à Niamey. Ses avantages pour vous :
- Un interlocuteur local joignable
- Des démarches administratives en personne possibles
- Un service en franc CFA, sans frais de change
- Un compte-titres conservé localement

Vous pouvez aussi passer par d'autres SGI de la région (leur liste officielle est sur le site du CREPMF), mais SGI-Niger reste le choix le plus simple pour une première expérience de la Bourse sans vous déplacer.

### Les documents à fournir

Pour ouvrir un compte-titres chez SGI-Niger, préparez :
- Une photocopie de votre pièce d'identité (CNI ou passeport)
- Des photos d'identité récentes
- Un justificatif de domicile

Contactez directement SGI-Niger pour les conditions à jour (délai d'activation, documents complémentaires éventuels en fonction de votre profil).

### La grille tarifaire SGI-Niger

Voici les principaux tarifs publics de SGI-Niger (conditions générales, hors taxes) :

**À l'ouverture.**
- Personne physique : 10 000 FCFA
- Personne morale : 20 000 FCFA

**Sur chaque transaction d'achat ou de vente.**
- Commission de courtage SGI-Niger : 1% du montant
- Commission de courtage BRVM et DC/BR : 0,3% du montant

**Frais récurrents.**
- Tenue de compte : 1 500 FCFA par trimestre
- Commission de conservation : 0,25% par an de la valeur du portefeuille
- Commission de valorisation : 0,03% de la valeur du portefeuille

**Services optionnels.**
- Bourse en ligne : 2 000 FCFA par trimestre
- Transfert de titres : 5 000 FCFA par ligne
- Clôture de compte : 15 000 FCFA

### Exemple chiffré : achat de 50 actions Sonatel

Prix par action : 12 500 FCFA. Montant de l'ordre : 625 000 FCFA.

| Ligne de frais | Calcul | Montant |
|---|---|---|
| Commission SGI-Niger (1%) | 625 000 × 0,01 | 6 250 FCFA |
| Commission BRVM et DC/BR (0,3%) | 625 000 × 0,003 | 1 875 FCFA |
| **Total frais de transaction** | | **8 125 FCFA** |

Si vous revendez un jour, vous paierez de nouveau ces commissions sur la vente. Sur l'année, ajoutez les 6 000 FCFA de tenue de compte (4 × 1 500) et 0,25% de la valeur moyenne du portefeuille en commission de conservation.

### Points à retenir

1. SGI-Niger est votre point d'entrée local pour la BRVM depuis le Niger.
2. Trois documents suffisent pour ouvrir : pièce d'identité, photos, justificatif de domicile.
3. Les frais de transaction cumulés sont de 1% SGI-Niger + 0,3% BRVM et DC/BR, plus les frais annuels de tenue de compte et de conservation.
4. Pour la fiscalité applicable aux plus-values et aux dividendes, consultez un conseiller fiscal ou votre SGI.

### Avertissement

Les tarifs et conditions cités dans cette leçon sont indicatifs à la date de rédaction (avril 2026). Ils peuvent évoluer. Contactez directement SGI-Niger ou consultez le site officiel du CREPMF pour les conditions à jour avant toute démarche d'ouverture de compte ou de transaction. Cette leçon fournit une information générale et ne constitue pas un conseil en investissement personnalisé.
$t$;

-- Le BRVM 10 n'existe plus : le BRVM 30, qui regroupe les trente valeurs les plus échangées sur un trimestre, le remplace (communiqué de la BRVM du 2 janvier 2023, page des indices de brvm.org).
update public.education_lessons
   set content = $t$## Le RSI et les indicateurs de momentum

Les indicateurs de momentum mesurent la vitesse et la force d'un mouvement de prix. Ils aident à déterminer si une tendance est en train de s'essouffler ou de s'accélérer. Le RSI (Relative Strength Index) est le plus populaire d'entre eux et un outil essentiel dans la boîte à outils de l'investisseur.

### Le RSI : définition et calcul

Le **RSI** (Indice de Force Relative) a été créé par J. Welles Wilder en 1978. Il mesure le rapport entre les hausses et les baisses récentes du prix sur une période donnée (généralement 14 jours) et produit une valeur entre 0 et 100.

- **RSI au-dessus de 70** : le titre est en zone de « surachat », il a trop monté trop vite et une correction est possible.
- **RSI en dessous de 30** : le titre est en zone de « survente », il a trop baissé et un rebond est possible.
- **RSI autour de 50** : zone neutre, pas de signal particulier.

### Interpréter le RSI

Le RSI ne doit pas être utilisé de manière mécanique. Un RSI au-dessus de 70 ne signifie pas qu'il faut vendre immédiatement, dans une tendance haussière forte, le RSI peut rester en surachat pendant des semaines. De même, un RSI sous 30 ne garantit pas un rebond immédiat.

L'utilisation la plus fiable est de chercher les **divergences** entre le RSI et le prix :
- **Divergence haussière** : le prix fait un nouveau plus bas, mais le RSI fait un plus bas plus haut. Cela signale un affaiblissement de la pression vendeuse et un possible retournement à la hausse.
- **Divergence baissière** : le prix fait un nouveau plus haut, mais le RSI fait un plus haut plus bas. La pression acheteuse faiblit et un retournement à la baisse est possible.

### Le MACD : un autre indicateur de momentum

Le **MACD** (Moving Average Convergence Divergence) compare deux moyennes mobiles exponentielles (généralement 12 et 26 périodes). Quand la ligne MACD croise sa ligne de signal à la hausse, c'est un signal d'achat. Le croisement inverse est un signal de vente.

Le MACD est complémentaire au RSI : le RSI mesure les excès (surachat/survente), tandis que le MACD identifie les changements de momentum.

### Le Stochastique

L'oscillateur **stochastique** compare le cours de clôture à la fourchette de prix sur une période donnée. Comme le RSI, il oscille entre 0 et 100, avec des zones de surachat (au-dessus de 80) et de survente (en dessous de 20). Il est particulièrement utile dans les marchés en range (sans tendance claire).

### Application à la BRVM

Sur la BRVM, où certaines actions sont peu liquides, les indicateurs de momentum doivent être utilisés avec prudence. Privilégiez les actions les plus échangées (BRVM 30) pour des signaux plus fiables, et confirmez toujours les signaux du RSI avec d’autres indicateurs ou l’analyse des supports/résistances.

### 3 points clés à retenir

1. **Le RSI mesure les excès du marché** : au-dessus de 70 (surachat) et en dessous de 30 (survente), mais ne vendez/achetez pas de manière automatique.
2. **Les divergences RSI/prix sont les signaux les plus fiables** pour anticiper les retournements de tendance.
3. **Combinez RSI, MACD et supports/résistances** pour des décisions plus robustes, surtout sur les marchés peu liquides.$t$,
       updated_at = now()
 where id = '5a0c9035-e39c-4a21-a7ea-5231da8ba008'
   and content = $t$## Le RSI et les indicateurs de momentum

Les indicateurs de momentum mesurent la vitesse et la force d'un mouvement de prix. Ils aident à déterminer si une tendance est en train de s'essouffler ou de s'accélérer. Le RSI (Relative Strength Index) est le plus populaire d'entre eux et un outil essentiel dans la boîte à outils de l'investisseur.

### Le RSI : définition et calcul

Le **RSI** (Indice de Force Relative) a été créé par J. Welles Wilder en 1978. Il mesure le rapport entre les hausses et les baisses récentes du prix sur une période donnée (généralement 14 jours) et produit une valeur entre 0 et 100.

- **RSI au-dessus de 70** : le titre est en zone de « surachat », il a trop monté trop vite et une correction est possible.
- **RSI en dessous de 30** : le titre est en zone de « survente », il a trop baissé et un rebond est possible.
- **RSI autour de 50** : zone neutre, pas de signal particulier.

### Interpréter le RSI

Le RSI ne doit pas être utilisé de manière mécanique. Un RSI au-dessus de 70 ne signifie pas qu'il faut vendre immédiatement, dans une tendance haussière forte, le RSI peut rester en surachat pendant des semaines. De même, un RSI sous 30 ne garantit pas un rebond immédiat.

L'utilisation la plus fiable est de chercher les **divergences** entre le RSI et le prix :
- **Divergence haussière** : le prix fait un nouveau plus bas, mais le RSI fait un plus bas plus haut. Cela signale un affaiblissement de la pression vendeuse et un possible retournement à la hausse.
- **Divergence baissière** : le prix fait un nouveau plus haut, mais le RSI fait un plus haut plus bas. La pression acheteuse faiblit et un retournement à la baisse est possible.

### Le MACD : un autre indicateur de momentum

Le **MACD** (Moving Average Convergence Divergence) compare deux moyennes mobiles exponentielles (généralement 12 et 26 périodes). Quand la ligne MACD croise sa ligne de signal à la hausse, c'est un signal d'achat. Le croisement inverse est un signal de vente.

Le MACD est complémentaire au RSI : le RSI mesure les excès (surachat/survente), tandis que le MACD identifie les changements de momentum.

### Le Stochastique

L'oscillateur **stochastique** compare le cours de clôture à la fourchette de prix sur une période donnée. Comme le RSI, il oscille entre 0 et 100, avec des zones de surachat (au-dessus de 80) et de survente (en dessous de 20). Il est particulièrement utile dans les marchés en range (sans tendance claire).

### Application à la BRVM

Sur la BRVM, où certaines actions sont peu liquides, les indicateurs de momentum doivent être utilisés avec prudence. Privilégiez les actions les plus échangées (BRVM 10) pour des signaux plus fiables, et confirmez toujours les signaux du RSI avec d'autres indicateurs ou l'analyse des supports/résistances.

### 3 points clés à retenir

1. **Le RSI mesure les excès du marché** : au-dessus de 70 (surachat) et en dessous de 30 (survente), mais ne vendez/achetez pas de manière automatique.
2. **Les divergences RSI/prix sont les signaux les plus fiables** pour anticiper les retournements de tendance.
3. **Combinez RSI, MACD et supports/résistances** pour des décisions plus robustes, surtout sur les marchés peu liquides.$t$;

-- Le BRVM 10 n'existe plus : le BRVM 30 le remplace (communiqué de la BRVM du 2 janvier 2023, page des indices de brvm.org).
update public.education_lessons
   set content = $t$## Les figures chartistes essentielles

Les figures chartistes (ou patterns graphiques) sont des configurations de prix récurrentes qui signalent une probable continuation ou un retournement de tendance. Reconnaître ces figures sur un graphique permet d'anticiper les mouvements futurs et de prendre des décisions d'investissement mieux informées.

### Les figures de retournement

**La figure « Tête et Épaules »** est la plus célèbre des figures de retournement. Elle se compose de trois sommets : le sommet central (la tête) est plus haut que les deux sommets latéraux (les épaules). La ligne reliant les creux entre les sommets s'appelle la « ligne de cou ». Quand le prix casse cette ligne à la baisse, c'est un signal de vente. L'objectif de baisse est estimé en reportant la hauteur entre la tête et la ligne de cou.

La figure inverse (« Tête et Épaules inversée ») est un signal haussier qui apparaît en fin de tendance baissière.

**Le double sommet (« M »)** se forme quand le prix atteint deux fois le même niveau de résistance sans parvenir à le franchir, puis casse le support intermédiaire. C'est un signal baissier.

**Le double creux (« W »)** est l'inverse : le prix touche deux fois le même niveau de support puis casse la résistance intermédiaire. C'est un signal haussier.

### Les figures de continuation

**Le triangle** se forme quand le prix oscille entre des lignes de support et de résistance convergentes. Il en existe trois types :
- **Triangle ascendant** : support montant et résistance horizontale, tendance haussière probable.
- **Triangle descendant** : résistance descendante et support horizontal, tendance baissière probable.
- **Triangle symétrique** : les deux lignes convergent, la cassure peut aller dans les deux sens, mais suit généralement la tendance précédente.

**Le drapeau (flag)** est une courte phase de consolidation après un mouvement fort. Le prix forme un petit canal incliné dans le sens contraire de la tendance principale. La cassure dans le sens de la tendance initiale est le signal d'entrée.

**Le rectangle** est une consolidation horizontale entre un support et une résistance parallèles. La cassure d'un des deux niveaux donne la direction du prochain mouvement.

### Règles d'utilisation

- **Attendez la cassure** : ne prenez pas position tant que la figure n'est pas confirmée par une cassure nette avec du volume.
- **Calculez l'objectif** : pour la plupart des figures, l'objectif de prix correspond à la hauteur de la figure reportée à partir du point de cassure.
- **Confirmez avec le volume** : une cassure avec un volume supérieur à la moyenne est plus fiable.

### Conseil pour la BRVM

Les figures chartistes sont plus fiables sur les actions liquides. Sur la BRVM, concentrez-vous sur les valeurs du BRVM 30 et utilisez des graphiques hebdomadaires plutôt que journaliers pour filtrer le bruit des faibles volumes quotidiens.

### 3 points clés à retenir

1. **Les figures de retournement** (tête et épaules, double sommet/creux) signalent un changement de tendance.
2. **Les figures de continuation** (triangles, drapeaux, rectangles) indiquent une pause avant la reprise de la tendance.
3. **Toujours attendre la confirmation** par une cassure avec du volume avant de prendre position.$t$,
       updated_at = now()
 where id = 'ad2f4ca3-46b6-4e59-959b-532c8898df11'
   and content = $t$## Les figures chartistes essentielles

Les figures chartistes (ou patterns graphiques) sont des configurations de prix récurrentes qui signalent une probable continuation ou un retournement de tendance. Reconnaître ces figures sur un graphique permet d'anticiper les mouvements futurs et de prendre des décisions d'investissement mieux informées.

### Les figures de retournement

**La figure « Tête et Épaules »** est la plus célèbre des figures de retournement. Elle se compose de trois sommets : le sommet central (la tête) est plus haut que les deux sommets latéraux (les épaules). La ligne reliant les creux entre les sommets s'appelle la « ligne de cou ». Quand le prix casse cette ligne à la baisse, c'est un signal de vente. L'objectif de baisse est estimé en reportant la hauteur entre la tête et la ligne de cou.

La figure inverse (« Tête et Épaules inversée ») est un signal haussier qui apparaît en fin de tendance baissière.

**Le double sommet (« M »)** se forme quand le prix atteint deux fois le même niveau de résistance sans parvenir à le franchir, puis casse le support intermédiaire. C'est un signal baissier.

**Le double creux (« W »)** est l'inverse : le prix touche deux fois le même niveau de support puis casse la résistance intermédiaire. C'est un signal haussier.

### Les figures de continuation

**Le triangle** se forme quand le prix oscille entre des lignes de support et de résistance convergentes. Il en existe trois types :
- **Triangle ascendant** : support montant et résistance horizontale, tendance haussière probable.
- **Triangle descendant** : résistance descendante et support horizontal, tendance baissière probable.
- **Triangle symétrique** : les deux lignes convergent, la cassure peut aller dans les deux sens, mais suit généralement la tendance précédente.

**Le drapeau (flag)** est une courte phase de consolidation après un mouvement fort. Le prix forme un petit canal incliné dans le sens contraire de la tendance principale. La cassure dans le sens de la tendance initiale est le signal d'entrée.

**Le rectangle** est une consolidation horizontale entre un support et une résistance parallèles. La cassure d'un des deux niveaux donne la direction du prochain mouvement.

### Règles d'utilisation

- **Attendez la cassure** : ne prenez pas position tant que la figure n'est pas confirmée par une cassure nette avec du volume.
- **Calculez l'objectif** : pour la plupart des figures, l'objectif de prix correspond à la hauteur de la figure reportée à partir du point de cassure.
- **Confirmez avec le volume** : une cassure avec un volume supérieur à la moyenne est plus fiable.

### Conseil pour la BRVM

Les figures chartistes sont plus fiables sur les actions liquides. Sur la BRVM, concentrez-vous sur les valeurs du BRVM 10 et utilisez des graphiques hebdomadaires plutôt que journaliers pour filtrer le bruit des faibles volumes quotidiens.

### 3 points clés à retenir

1. **Les figures de retournement** (tête et épaules, double sommet/creux) signalent un changement de tendance.
2. **Les figures de continuation** (triangles, drapeaux, rectangles) indiquent une pause avant la reprise de la tendance.
3. **Toujours attendre la confirmation** par une cassure avec du volume avant de prendre position.$t$;

-- Le droit d'alerte n'a pas de seuil de 5 % : dans une société anonyme, tout actionnaire peut, deux fois par exercice, interroger les dirigeants sur tout fait de nature à compromettre la continuité de l'exploitation, avec réponse écrite sous quinze jours et copie au commissaire aux comptes (Acte uniforme OHADA relatif au droit des sociétés commerciales et du GIE, révisé le 30 janvier 2014, articles 158 et 526). L'expertise de gestion suit l'article 159 : des associés détenant au moins le dixième du capital demandent au juge des experts chargés d'un rapport sur des opérations de gestion, pas seulement « suspectes ».
update public.education_lessons
   set content = $t$## Droits des actionnaires en zone OHADA

L'Organisation pour l'Harmonisation en Afrique du Droit des Affaires (OHADA) fournit le cadre juridique commun qui régit les sociétés commerciales dans 17 pays africains, dont les huit pays de l'UEMOA. L'Acte Uniforme relatif aux Sociétés Commerciales et au Groupement d'Intérêt Économique (AUSCGIE) définit les droits des actionnaires. Connaître ces droits est essentiel pour protéger votre investissement.

### Le droit à l'information

Tout actionnaire a le droit d'être informé sur la situation de l'entreprise. Ce droit comprend :

**L'accès aux documents sociaux** : avant chaque assemblée générale, l'entreprise doit mettre à disposition des actionnaires le rapport de gestion, les comptes annuels (bilan, compte de résultat), le rapport du commissaire aux comptes et les résolutions proposées.

**Le droit de poser des questions** : lors de l'assemblée générale, les actionnaires peuvent poser des questions écrites ou orales au conseil d'administration sur la gestion de l'entreprise. Les dirigeants sont tenus d'y répondre.

**La communication permanente** : en dehors des assemblées, les actionnaires peuvent consulter les procès-verbaux des assemblées précédentes, les statuts et la liste des actionnaires au siège social.

Pour les entreprises cotées à la BRVM, les obligations d'information sont renforcées : publication semestrielle des résultats, communication immédiate des événements significatifs et rapport annuel détaillé.

### Le droit de vote

Chaque action donne droit à une voix lors des assemblées générales. Les décisions sont prises à la majorité simple (assemblée ordinaire) ou aux deux tiers (assemblée extraordinaire).

Les assemblées générales **ordinaires** traitent de l'approbation des comptes, de l'affectation du résultat (dividendes), de la nomination des administrateurs et de la rémunération des dirigeants.

Les assemblées générales **extraordinaires** concernent les modifications des statuts : augmentation de capital, fusion, dissolution, changement d'objet social.

**Le vote à distance** : le droit OHADA permet le vote par correspondance ou par procuration, facilitant la participation des actionnaires éloignés.

### Le droit aux dividendes

Les actionnaires ont droit à une part des bénéfices distribués sous forme de dividendes. Le montant est décidé par l'assemblée générale ordinaire sur proposition du conseil d'administration.

L'AUSCGIE impose une **réserve légale** : 10 % du bénéfice net doit être affecté à la réserve légale jusqu'à ce qu'elle atteigne 20 % du capital social. Le solde peut être distribué en dividendes ou mis en réserve.

### Le droit de cession des actions

Tout actionnaire a le droit de vendre ses actions librement. Pour les actions cotées à la BRVM, cette liberté est totale, vous pouvez vendre à tout moment pendant les heures de cotation.

Pour les sociétés non cotées, les statuts peuvent prévoir des clauses d'agrément (l'accord des autres actionnaires est nécessaire) ou des droits de préemption.

### La protection des actionnaires minoritaires

L'OHADA accorde une protection spécifique aux actionnaires minoritaires :

- **Le droit d’alerte** : dans une société anonyme, tout actionnaire peut, deux fois par exercice, poser des questions écrites aux dirigeants sur tout fait de nature à compromettre la continuité de l’exploitation. Ils répondent par écrit dans un délai de quinze jours, avec copie au commissaire aux comptes.
- **L’expertise de gestion** : un ou plusieurs actionnaires représentant au moins un dixième du capital peuvent demander au tribunal du siège social de désigner un ou plusieurs experts, chargés d’un rapport sur une ou plusieurs opérations de gestion.
- **L'action en responsabilité** : les actionnaires peuvent poursuivre les dirigeants pour faute de gestion ayant causé un préjudice à l'entreprise ou aux actionnaires.
- **Le droit d'opposition** : les minoritaires peuvent s'opposer à certaines décisions abusives de la majorité.

### 3 points clés à retenir

1. **L'OHADA garantit trois droits fondamentaux** : l'information, le vote et les dividendes, chaque action donne droit à une voix.
2. **Les actionnaires minoritaires sont protégés** par le droit d'alerte, l'expertise de gestion et l'action en responsabilité contre les dirigeants.
3. **Participez aux assemblées générales** (même par procuration) pour exercer vos droits et influencer la gouvernance des entreprises dans lesquelles vous investissez.$t$,
       updated_at = now()
 where id = '234f8d71-0901-4ccf-8cf9-b369102c0430'
   and content = $t$## Droits des actionnaires en zone OHADA

L'Organisation pour l'Harmonisation en Afrique du Droit des Affaires (OHADA) fournit le cadre juridique commun qui régit les sociétés commerciales dans 17 pays africains, dont les huit pays de l'UEMOA. L'Acte Uniforme relatif aux Sociétés Commerciales et au Groupement d'Intérêt Économique (AUSCGIE) définit les droits des actionnaires. Connaître ces droits est essentiel pour protéger votre investissement.

### Le droit à l'information

Tout actionnaire a le droit d'être informé sur la situation de l'entreprise. Ce droit comprend :

**L'accès aux documents sociaux** : avant chaque assemblée générale, l'entreprise doit mettre à disposition des actionnaires le rapport de gestion, les comptes annuels (bilan, compte de résultat), le rapport du commissaire aux comptes et les résolutions proposées.

**Le droit de poser des questions** : lors de l'assemblée générale, les actionnaires peuvent poser des questions écrites ou orales au conseil d'administration sur la gestion de l'entreprise. Les dirigeants sont tenus d'y répondre.

**La communication permanente** : en dehors des assemblées, les actionnaires peuvent consulter les procès-verbaux des assemblées précédentes, les statuts et la liste des actionnaires au siège social.

Pour les entreprises cotées à la BRVM, les obligations d'information sont renforcées : publication semestrielle des résultats, communication immédiate des événements significatifs et rapport annuel détaillé.

### Le droit de vote

Chaque action donne droit à une voix lors des assemblées générales. Les décisions sont prises à la majorité simple (assemblée ordinaire) ou aux deux tiers (assemblée extraordinaire).

Les assemblées générales **ordinaires** traitent de l'approbation des comptes, de l'affectation du résultat (dividendes), de la nomination des administrateurs et de la rémunération des dirigeants.

Les assemblées générales **extraordinaires** concernent les modifications des statuts : augmentation de capital, fusion, dissolution, changement d'objet social.

**Le vote à distance** : le droit OHADA permet le vote par correspondance ou par procuration, facilitant la participation des actionnaires éloignés.

### Le droit aux dividendes

Les actionnaires ont droit à une part des bénéfices distribués sous forme de dividendes. Le montant est décidé par l'assemblée générale ordinaire sur proposition du conseil d'administration.

L'AUSCGIE impose une **réserve légale** : 10 % du bénéfice net doit être affecté à la réserve légale jusqu'à ce qu'elle atteigne 20 % du capital social. Le solde peut être distribué en dividendes ou mis en réserve.

### Le droit de cession des actions

Tout actionnaire a le droit de vendre ses actions librement. Pour les actions cotées à la BRVM, cette liberté est totale, vous pouvez vendre à tout moment pendant les heures de cotation.

Pour les sociétés non cotées, les statuts peuvent prévoir des clauses d'agrément (l'accord des autres actionnaires est nécessaire) ou des droits de préemption.

### La protection des actionnaires minoritaires

L'OHADA accorde une protection spécifique aux actionnaires minoritaires :

- **Le droit d'alerte** : les actionnaires détenant au moins 5 % du capital peuvent demander au commissaire aux comptes d'enquêter sur une opération de gestion.
- **L'expertise de gestion** : sur décision de justice, un expert peut être désigné pour analyser des opérations suspectes.
- **L'action en responsabilité** : les actionnaires peuvent poursuivre les dirigeants pour faute de gestion ayant causé un préjudice à l'entreprise ou aux actionnaires.
- **Le droit d'opposition** : les minoritaires peuvent s'opposer à certaines décisions abusives de la majorité.

### 3 points clés à retenir

1. **L'OHADA garantit trois droits fondamentaux** : l'information, le vote et les dividendes, chaque action donne droit à une voix.
2. **Les actionnaires minoritaires sont protégés** par le droit d'alerte, l'expertise de gestion et l'action en responsabilité contre les dirigeants.
3. **Participez aux assemblées générales** (même par procuration) pour exercer vos droits et influencer la gouvernance des entreprises dans lesquelles vous investissez.$t$;

-- X13 : la promesse du site (les jeunes qui veulent savoir, agir et investir) et « simulateurs », jamais « outils ».
update public.legal_sections
   set text = $t$Nous expliquons la finance du Niger aux jeunes qui veulent savoir, agir et investir. Nos analyses, nos données vérifiées comme nos simulateurs servent à décider en connaissance de cause.$t$,
       updated_at = now()
 where id = 'a6b3ef8a-0b38-4cc9-a0f3-c95c9eaf057e'
   and text = $t$Nous sommes dédiés à fournir une information économique et financière de qualité, précise et pertinente pour les professionnels, investisseurs et décideurs au Niger et en Afrique. Notre objectif est de contribuer au développement économique du continent en offrant des analyses approfondies, des données fiables et des outils pratiques pour la prise de décision.$t$;

-- X2 et X16 : la marque en capitales, une seule fois « sur le site comme sur ses réseaux sociaux ».
update public.legal_sections
   set text = $t$NFI REPORT propose aux annonceurs de s’adresser à ses lecteurs, sur le site comme sur ses réseaux sociaux.$t$,
       updated_at = now()
 where id = '631f631f-367f-4231-96e6-7a075ce5912b'
   and text = $t$NFI Report propose aux annonceurs de toucher son audience, sur le site et sur ses réseaux sociaux.$t$;

-- X2, X16 et D28 : la part de l'audience vivant au Niger n'est pas vérifiée ; elle est retirée, avec la tournure répétée.
update public.legal_sections
   set text = $t$Nos lecteurs suivent l’économie du Niger.$t$,
       updated_at = now()
 where id = '92b2f661-00a1-4168-a174-107270da7cf9'
   and text = $t$L’audience de NFI Report vit en majorité au Niger et suit l’économie du pays, sur le site comme sur nos réseaux sociaux.$t$;

-- X2 : cgu, section 5 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$NFI REPORT peut modifier les présentes conditions à tout moment ; la version en vigueur est celle publiée sur le site.$t$,
       updated_at = now()
 where id = '3265917a-0234-4cd9-9dde-b5d52542dffc'
   and text = $t$NFI Report peut modifier les présentes conditions à tout moment ; la version en vigueur est celle publiée sur le site.$t$;

-- X2 : cgv, section 1 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Le vendeur est NFI Group SARL, la société qui édite NFI REPORT.

RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com$t$,
       updated_at = now()
 where id = 'b07ad401-8347-4761-8248-e4de2c907d94'
   and text = $t$Le vendeur est NFI Group SARL, la société qui édite NFI Report.

RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com$t$;

-- X2 : cgv, section 2 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Acheté depuis un compte NFI REPORT, l’accès NFI+ ouvre pendant sa durée les contenus réservés aux membres : les articles réservés, la newsletter en entier, les simulateurs avancés avec leurs PDF et les leçons réservées.$t$,
       updated_at = now()
 where id = '58671194-b0e7-4dc2-a280-e8dc9a2c02a8'
   and text = $t$Acheté depuis un compte NFI Report, l’accès NFI+ ouvre pendant sa durée les contenus réservés aux membres : les articles réservés, la newsletter en entier, les simulateurs avancés avec leurs PDF et les leçons réservées.$t$;

-- X2 : cgv, section 4 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Vous payez en une seule fois, par Mobile Money ou carte bancaire, sur la page sécurisée d’iPayMoney : NFI REPORT ne conserve donc aucune donnée bancaire.$t$,
       updated_at = now()
 where id = '5d54698c-e8e5-45af-989d-cfd236a5c1c9'
   and text = $t$Vous payez en une seule fois, par Mobile Money ou carte bancaire, sur la page sécurisée d’iPayMoney : NFI Report ne conserve donc aucune donnée bancaire.$t$;

-- X2 : cgv, section 10 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$NFI REPORT peut modifier les présentes conditions à tout moment : la version publiée sur le site fait foi.$t$,
       updated_at = now()
 where id = '972aa12f-5fc2-42f7-8d27-4554dd9e799f'
   and text = $t$NFI Report peut modifier les présentes conditions à tout moment : la version publiée sur le site fait foi.$t$;

-- X2 : confidentialite, section 1 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Le responsable du traitement des données personnelles collectées sur le site NFI REPORT est NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA, au capital social de 1 000 000 FCFA, immatriculée au RCCM Niger sous le numéro NE-NIM-01-2026-B12-00204, NIF 164936/R, dont le siège social est situé Quartier Plateau, 8001 Niamey, Niger. NFI Group SARL recueille l’adresse e-mail des inscrits à la newsletter, des données de navigation pour mesurer l’audience du site et les informations de compte des lecteurs et des membres NFI+. Pour toute question relative au traitement de vos données, l’adresse contact@nfireport.com est à votre disposition.$t$,
       updated_at = now()
 where id = 'a17042fc-ad87-48ea-97d5-22fd87182235'
   and text = $t$Le responsable du traitement des données personnelles collectées sur le site NFI Report est NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA, au capital social de 1 000 000 FCFA, immatriculée au RCCM Niger sous le numéro NE-NIM-01-2026-B12-00204, NIF 164936/R, dont le siège social est situé Quartier Plateau, 8001 Niamey, Niger. NFI Group SARL recueille l’adresse e-mail des inscrits à la newsletter, des données de navigation pour mesurer l’audience du site et les informations de compte des lecteurs et des membres NFI+. Pour toute question relative au traitement de vos données, l’adresse contact@nfireport.com est à votre disposition.$t$;

-- X2 : mentions-legales, section 1 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Le site NFI REPORT (nfireport.com) est édité par NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA.

Capital social : 1 000 000 FCFA
RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com
Téléphone : +227 91 70 71 94

Le Site constitue un service de presse en ligne spécialisé dans l'information économique et financière relative au Niger et à l'Afrique de l'Ouest.$t$,
       updated_at = now()
 where id = '78d09952-99f7-4234-a46d-e3e80d84baf8'
   and text = $t$Le site NFI Report (nfireport.com) est édité par NFI Group SARL, société à responsabilité limitée de droit nigérien et OHADA.

Capital social : 1 000 000 FCFA
RCCM : NE-NIM-01-2026-B12-00204
NIF : 164936/R
Siège social : Quartier Plateau
8001 Niamey, Niger
E-mail : contact@nfireport.com
Téléphone : +227 91 70 71 94

Le Site constitue un service de presse en ligne spécialisé dans l'information économique et financière relative au Niger et à l'Afrique de l'Ouest.$t$;

-- X2 : mentions-legales, section 3 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$L'ensemble des contenus du Site (articles, analyses, graphiques, infographies, logos, marques, bases de données, structure, mise en page et logiciels) est protégé par les lois nigériennes et les conventions internationales relatives à la propriété intellectuelle, notamment l'Accord de Bangui révisé instituant l'Organisation Africaine de la Propriété Intellectuelle (OAPI). Toute reproduction, représentation, diffusion, adaptation, traduction ou exploitation, totale ou partielle, des contenus du Site, par quelque procédé que ce soit et sur quelque support que ce soit, sans l'autorisation écrite préalable de NFI REPORT, est strictement interdite et constitue une contrefaçon sanctionnée par les textes en vigueur. Les citations courtes à des fins d'information sont tolérées sous réserve d'indiquer clairement la source « NFI REPORT » et de fournir un lien actif vers l'article d'origine.$t$,
       updated_at = now()
 where id = '397a604d-a773-428b-b9a1-a605e54d4a25'
   and text = $t$L'ensemble des contenus du Site (articles, analyses, graphiques, infographies, logos, marques, bases de données, structure, mise en page et logiciels) est protégé par les lois nigériennes et les conventions internationales relatives à la propriété intellectuelle, notamment l'Accord de Bangui révisé instituant l'Organisation Africaine de la Propriété Intellectuelle (OAPI). Toute reproduction, représentation, diffusion, adaptation, traduction ou exploitation, totale ou partielle, des contenus du Site, par quelque procédé que ce soit et sur quelque support que ce soit, sans l'autorisation écrite préalable de NFI Report, est strictement interdite et constitue une contrefaçon sanctionnée par les textes en vigueur. Les citations courtes à des fins d'information sont tolérées sous réserve d'indiquer clairement la source « NFI Report » et de fournir un lien actif vers l'article d'origine.$t$;

-- X2 : mentions-legales, section 4 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Les informations publiées sur le Site sont fournies exclusivement à titre informatif et pédagogique. Elles ne constituent en aucun cas un conseil en investissement, une recommandation personnalisée, une sollicitation, une offre d'achat ou de vente d'instruments financiers, ni un conseil juridique, fiscal ou comptable. NFI REPORT n'est pas un prestataire de services d'investissement agréé et n'exerce aucune activité réglementée par les autorités de marché. NFI REPORT s'efforce de fournir des informations exactes, complètes et à jour, mais ne garantit ni l'exhaustivité, ni l'exactitude, ni l'actualité des contenus publiés. L'utilisateur reconnaît utiliser ces informations sous sa seule et entière responsabilité. NFI REPORT décline toute responsabilité en cas de pertes financières, dommages directs, indirects, matériels ou immatériels résultant de l'utilisation des informations diffusées sur le Site ou d'une décision prise sur la base de ces informations.$t$,
       updated_at = now()
 where id = 'd3654b43-4f22-4222-9068-c9f303fd31ba'
   and text = $t$Les informations publiées sur le Site sont fournies exclusivement à titre informatif et pédagogique. Elles ne constituent en aucun cas un conseil en investissement, une recommandation personnalisée, une sollicitation, une offre d'achat ou de vente d'instruments financiers, ni un conseil juridique, fiscal ou comptable. NFI Report n'est pas un prestataire de services d'investissement agréé et n'exerce aucune activité réglementée par les autorités de marché. NFI Report s'efforce de fournir des informations exactes, complètes et à jour, mais ne garantit ni l'exhaustivité, ni l'exactitude, ni l'actualité des contenus publiés. L'utilisateur reconnaît utiliser ces informations sous sa seule et entière responsabilité. NFI Report décline toute responsabilité en cas de pertes financières, dommages directs, indirects, matériels ou immatériels résultant de l'utilisation des informations diffusées sur le Site ou d'une décision prise sur la base de ces informations.$t$;

-- X2 : mentions-legales, section 5 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Les données de marché, cours, indices et indicateurs économiques affichés sur le Site proviennent de sources considérées comme fiables (BCEAO, BRVM, institutions publiques, agences officielles). Elles sont fournies à titre indicatif et peuvent comporter des retards, erreurs ou omissions indépendants de la volonté de NFI REPORT. Elles ne se substituent en aucun cas aux données officielles publiées par les institutions concernées, qui font seules foi. NFI REPORT ne saurait être tenu responsable de toute décision prise sur la base de ces données.$t$,
       updated_at = now()
 where id = '5c0b0077-705f-4728-92f0-e77056ba4621'
   and text = $t$Les données de marché, cours, indices et indicateurs économiques affichés sur le Site proviennent de sources considérées comme fiables (BCEAO, BRVM, institutions publiques, agences officielles). Elles sont fournies à titre indicatif et peuvent comporter des retards, erreurs ou omissions indépendants de la volonté de NFI Report. Elles ne se substituent en aucun cas aux données officielles publiées par les institutions concernées, qui font seules foi. NFI Report ne saurait être tenu responsable de toute décision prise sur la base de ces données.$t$;

-- X2 : mentions-legales, section 6 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$NFI REPORT ne saurait être tenu responsable : des interruptions temporaires du Site pour maintenance, mise à jour ou cas de force majeure ; des dommages résultant de l'utilisation ou de l'impossibilité d'utiliser le Site ; des contenus de sites tiers vers lesquels des liens hypertextes peuvent renvoyer ; de tout préjudice résultant d'un accès non autorisé au Site ou d'une intrusion malveillante. L'utilisateur est seul responsable de l'utilisation qu'il fait des contenus du Site et des décisions qu'il prend sur la base de ces informations. Dans toute la mesure permise par la loi applicable, la responsabilité cumulée de NFI REPORT à l’égard d’un utilisateur ne pourra excéder le montant effectivement payé par cet utilisateur au cours des douze derniers mois au titre de son accès NFI+.$t$,
       updated_at = now()
 where id = 'c0d5f5c6-6975-4f86-a677-e311b5676979'
   and text = $t$NFI Report ne saurait être tenu responsable : des interruptions temporaires du Site pour maintenance, mise à jour ou cas de force majeure ; des dommages résultant de l'utilisation ou de l'impossibilité d'utiliser le Site ; des contenus de sites tiers vers lesquels des liens hypertextes peuvent renvoyer ; de tout préjudice résultant d'un accès non autorisé au Site ou d'une intrusion malveillante. L'utilisateur est seul responsable de l'utilisation qu'il fait des contenus du Site et des décisions qu'il prend sur la base de ces informations. Dans toute la mesure permise par la loi applicable, la responsabilité cumulée de NFI Report à l’égard d’un utilisateur ne pourra excéder le montant effectivement payé par cet utilisateur au cours des douze derniers mois au titre de son accès NFI+.$t$;

-- X2 : mentions-legales, section 7 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Les utilisateurs qui publient des commentaires, participent aux discussions ou transmettent des contenus sur le Site sont seuls et pleinement responsables de leurs contributions. En publiant un contenu, l'utilisateur garantit qu'il détient les droits nécessaires et concède à NFI REPORT une licence non exclusive, gratuite et mondiale d'utilisation de ce contenu dans le cadre du Site. NFI REPORT se réserve le droit, sans préavis ni justification, de modérer, modifier ou supprimer tout contenu contraire aux lois en vigueur au Niger, à l'ordre public, aux bonnes mœurs ou aux présentes mentions légales, et de suspendre ou résilier le compte de tout utilisateur contrevenant.$t$,
       updated_at = now()
 where id = '4ee3bf5f-ba34-41df-bdde-2d636047cfc7'
   and text = $t$Les utilisateurs qui publient des commentaires, participent aux discussions ou transmettent des contenus sur le Site sont seuls et pleinement responsables de leurs contributions. En publiant un contenu, l'utilisateur garantit qu'il détient les droits nécessaires et concède à NFI Report une licence non exclusive, gratuite et mondiale d'utilisation de ce contenu dans le cadre du Site. NFI Report se réserve le droit, sans préavis ni justification, de modérer, modifier ou supprimer tout contenu contraire aux lois en vigueur au Niger, à l'ordre public, aux bonnes mœurs ou aux présentes mentions légales, et de suspendre ou résilier le compte de tout utilisateur contrevenant.$t$;

-- X2 : mentions-legales, section 8 : seule la casse de la marque change.
update public.legal_sections
   set text = $t$Les paiements sont traités par un prestataire de paiement spécialisé. NFI REPORT ne conserve aucune donnée bancaire. Les tarifs sont indiqués en francs CFA (XOF).$t$,
       updated_at = now()
 where id = '8ecd2399-feb4-45c0-84ee-f66641c8aba5'
   and text = $t$Les paiements sont traités par un prestataire de paiement spécialisé. NFI Report ne conserve aucune donnée bancaire. Les tarifs sont indiqués en francs CFA (XOF).$t$;

commit;
