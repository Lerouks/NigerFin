-- 00054 (26/12/2026) : fins de ligne de neuf leçons d'Apprendre, sens inchangé.
-- Suite de 00053. Ces phrases laissaient un petit mot (« vous », « votre »,
-- « quand », « comme », « elle »…) en bout de ligne sur téléphone, que le
-- régleur des lignes ne pouvait pas éviter.
-- Chaque nouvelle phrase a été essayée sur la page réelle aux six largeurs de
-- contrôle (1440, 768, 390, 375, 360 et 320 px) avant d'être retenue.
-- Les faits ne changent pas. Aucune date de mise à jour n'est touchée.
-- Chaque mise à jour vise sa ligne par son id ET par la valeur exacte d'avant :
-- si elle a changé entre-temps, rien ne s'applique. Aucune autre opération.
-- Retour arrière : supabase/retours/00054_retour.sql.
-- Vérification après passage :
--   select slug, content from public.education_lessons
--    where slug in ('pib-croissance-et-recession', 'la-politique-monetaire-en-zone-uemoa',
--                   'les-differents-types-de-marches-financiers', 'comprendre-l-inflation-et-ses-effets',
--                   'construire-un-portefeuille-diversifie', 'les-comptes-d-epargne-en-zone-uemoa',
--                   'creer-son-premier-budget', 'l-assurance-vie-epargne-et-protection',
--                   'la-blockchain-expliquee-simplement');
begin;

-- pib-croissance-et-recession : « elle » finissait une ligne à 360 px
update public.education_lessons
   set content = $t$Le produit intérieur brut, ou PIB, mesure la richesse créée dans un pays en une année.

1. **La croissance se calcule sur le PIB réel.** Il retire l'effet de la hausse des prix et ne mesure que les quantités produites.
2. **Le Niger a connu une forte croissance.** L'Institut national de la statistique l'a mesurée à 6,9 % en 2025.
3. **Une récession fait reculer le PIB réel.** Au Niger, elle vient surtout d'une chute des prix des matières premières ou d'une mauvaise saison des pluies.

Quand l'économie croît, les entreprises vendent en général davantage, et leurs bénéfices progressent.$t$
 where id = 'e19820d9-c47b-486a-8a00-5421cae21360'
   and content = $t$Le produit intérieur brut, ou PIB, mesure la richesse créée dans un pays en une année.

1. **La croissance se calcule sur le PIB réel.** Il retire l'effet de la hausse des prix et ne mesure que les quantités produites.
2. **Le Niger a connu une forte croissance.** L'Institut national de la statistique l'a mesurée à 6,9 % en 2025.
3. **Une récession fait reculer le PIB réel.** Au Niger, elle vient le plus souvent d'une chute des prix des matières premières ou d'une mauvaise saison des pluies.

Quand l'économie croît, les entreprises vendent en général davantage, et leurs bénéfices progressent.$t$;

-- la-politique-monetaire-en-zone-uemoa : « quand » finissait une ligne à 360 et 320 px
update public.education_lessons
   set content = $t$La BCEAO conduit la politique monétaire des huit pays de l'UEMOA, dont le Niger.

1. **Elle veille à la stabilité des prix.** Son objectif est de maintenir l'inflation entre 1 % et 3 % par an.
2. **Son taux directeur est son principal outil.** Quand elle le relève, le crédit coûte plus cher et la demande ralentit ; en le baissant, elle soutient l'activité.
3. **Le franc CFA est lié à l'euro.** Un euro vaut toujours 655,957 FCFA : cette parité fixe aide à contenir l'inflation.

Les décisions de la BCEAO touchent le coût de votre crédit et la rémunération de votre épargne.$t$
 where id = 'a7009e25-535c-4767-96c6-892083ae0579'
   and content = $t$La BCEAO conduit la politique monétaire des huit pays de l'UEMOA, dont le Niger.

1. **Elle veille à la stabilité des prix.** Son objectif est de maintenir l'inflation entre 1 % et 3 % par an.
2. **Son taux directeur est son principal outil.** Quand elle le relève, le crédit coûte plus cher et la demande ralentit ; quand elle le baisse, l'activité est soutenue.
3. **Le franc CFA est lié à l'euro.** Un euro vaut toujours 655,957 FCFA : cette parité fixe aide à contenir l'inflation.

Les décisions de la BCEAO touchent le coût de votre crédit et la rémunération de votre épargne.$t$;

-- les-differents-types-de-marches-financiers : « vous » finissait une ligne à 320 px
update public.education_lessons
   set content = $t$Les marchés financiers sont les lieux, physiques ou en ligne, où s'échangent l'argent et les titres de placement.

1. **Les actions se négocient en Bourse.** Chacune est une part du capital d'une entreprise ; dans l'UEMOA, elles s'échangent à la BRVM, installée à Abidjan et commune aux huit pays, dont le Niger.
2. **Les obligations sont des prêts.** Un État ou une entreprise emprunte votre argent, vous verse des intérêts, puis vous rembourse.
3. **Les monnaies et les matières premières ont leurs marchés.** Producteur d'uranium et de pétrole, le Niger dépend des cours de ces deux produits.

Chaque marché répond à un besoin : financer les entreprises, placer l'épargne ou échanger des monnaies et des matières premières.$t$
 where id = '42aa4e52-c9cf-4577-a9f1-6f5b855d4afc'
   and content = $t$Les marchés financiers sont les lieux, physiques ou en ligne, où s'échangent l'argent et les titres de placement.

1. **Les actions se négocient en Bourse.** Chacune est une part du capital d'une entreprise ; dans l'UEMOA, elles s'échangent à la BRVM, installée à Abidjan et commune aux huit pays, dont le Niger.
2. **Les obligations sont des prêts.** Un État ou une entreprise vous emprunte de l'argent, vous verse des intérêts, puis vous rembourse.
3. **Les monnaies et les matières premières ont leurs marchés.** Producteur d'uranium et de pétrole, le Niger dépend des cours de ces deux produits.

Chaque marché répond à un besoin : financer les entreprises, placer l'épargne ou échanger des monnaies et des matières premières.$t$;

-- comprendre-l-inflation-et-ses-effets : « votre » finissait une ligne à 320 px
update public.education_lessons
   set content = $t$L'inflation est la hausse générale et durable des prix : chaque franc CFA permet d'acheter un peu moins qu'avant.

1. **Elle varie beaucoup au Niger.** Mesurés par l'Institut national de la statistique, les prix y ont baissé de 4,7 % en moyenne en 2025.
2. **Elle vient souvent de l'étranger.** Le Niger importe une grande part de ce qu'il consomme : quand les cours mondiaux montent, les prix locaux suivent.
3. **Elle ronge l'argent qui dort.** Avec des prix en hausse de 5 %, 1 000 000 FCFA gardés chez vous n'achètent plus que l'équivalent d'environ 950 000 FCFA d'avant.

Pour protéger vos économies, placez-les à un taux plus élevé que l'inflation.$t$
 where id = 'ead7d932-030f-4504-b8b0-6de41d41c814'
   and content = $t$L'inflation est la hausse générale et durable des prix : chaque franc CFA permet d'acheter un peu moins qu'avant.

1. **Elle varie beaucoup au Niger.** Mesurés par l'Institut national de la statistique, les prix y ont baissé de 4,7 % en moyenne en 2025.
2. **Elle vient souvent de l'étranger.** Le Niger importe une grande part de ce qu'il consomme : quand les cours mondiaux montent, les prix locaux suivent.
3. **Elle ronge l'argent qui dort.** Avec des prix en hausse de 5 %, 1 000 000 FCFA gardés chez vous n'achètent plus que l'équivalent d'environ 950 000 FCFA d'avant.

Pour protéger votre épargne, placez-la à un taux plus élevé que l'inflation.$t$;

-- construire-un-portefeuille-diversifie : « votre » finissait une ligne à 320 px
update public.education_lessons
   set content = $t$Diversifier consiste à répartir votre argent sur plusieurs placements, pour qu'un seul coup dur ne fasse pas tout perdre.

1. **Mélangez les types de placements.** Les actions apportent la croissance, les obligations la stabilité et l'argent disponible la sécurité.
2. **Variez les secteurs et les pays.** À la BRVM, choisissez des entreprises aux activités différentes, implantées dans plusieurs États de l'UEMOA.
3. **Rééquilibrez une ou deux fois par an.** Vendez en partie ce qui a beaucoup monté et rachetez ce qui a pris du retard, pour revenir à la répartition voulue.

Pour commencer avec peu d'argent, un seul OPCVM diversifié peut suffire.$t$
 where id = '25982d18-e744-4bff-9da3-6f6df0f6f629'
   and content = $t$Diversifier, c'est répartir votre argent sur plusieurs placements, pour qu'un seul coup dur ne fasse pas tout perdre.

1. **Mélangez les types de placements.** Les actions apportent la croissance, les obligations la stabilité et l'argent disponible la sécurité.
2. **Variez les secteurs et les pays.** À la BRVM, choisissez des entreprises aux activités différentes, implantées dans plusieurs États de l'UEMOA.
3. **Rééquilibrez une ou deux fois par an.** Vendez en partie ce qui a beaucoup monté et rachetez ce qui a pris du retard, pour revenir à la répartition voulue.

Pour commencer avec peu d'argent, un seul OPCVM diversifié peut suffire.$t$;

-- les-comptes-d-epargne-en-zone-uemoa : « votre » finissait une ligne à 320 px
update public.education_lessons
   set content = $t$Banques et institutions de microfinance protègent votre argent et le rémunèrent.

1. **Les banques proposent deux formules.** Le compte d'épargne garde l'argent disponible ; le dépôt à terme offre un meilleur taux, mais bloque la somme 3, 6 ou 12 mois, parfois plus.
2. **La microfinance est plus proche.** Plus facile d'accès, elle est présente jusque dans les zones rurales : vérifiez toujours son agrément officiel.
3. **Certains intérêts d'épargne ne sont pas imposés.** L'article 180 du Code général des impôts exonère ceux des livrets de caisse d'épargne et des comptes en microfinance, mais pas d'office ceux des dépôts à terme.

Avant de choisir, comparez les taux une fois les frais déduits.$t$
 where id = '144f715b-59f1-44d2-97f1-82640c9da5d7'
   and content = $t$Banques et institutions de microfinance mettent votre argent à l'abri et le rémunèrent.

1. **Les banques proposent deux formules.** Le compte d'épargne garde l'argent disponible ; le dépôt à terme offre un meilleur taux, mais bloque la somme 3, 6 ou 12 mois, parfois plus.
2. **La microfinance est plus proche.** Plus facile d'accès, elle est présente jusque dans les zones rurales : vérifiez toujours son agrément officiel.
3. **Certains intérêts d'épargne ne sont pas imposés.** L'article 180 du Code général des impôts exonère ceux des livrets de caisse d'épargne et des comptes en microfinance, mais pas d'office ceux des dépôts à terme.

Avant de choisir, comparez les taux une fois les frais déduits.$t$;

-- creer-son-premier-budget : « comme » finissait une ligne à 1440 et 375 px, et revenait deux fois dans la leçon
update public.education_lessons
   set content = $t$Un budget met face à face, chaque mois, ce que vous gagnez et ce que vous dépensez.

1. **Listez vos revenus et vos dépenses.** Séparez les charges fixes, comme le loyer, de celles qui varient, par exemple l'alimentation, sans oublier les cérémonies et l'aide familiale.
2. **Calculez le solde.** Avec 150 000 FCFA de revenus et 135 000 FCFA de dépenses, il vous reste 15 000 FCFA par mois.
3. **Donnez un but à votre épargne.** Constituez d'abord une réserve de précaution, puis mettez de côté pour un projet tel qu'un terrain ou des études.

Suivez votre budget chaque semaine : la régularité compte plus que la perfection.$t$
 where id = '3086e3f5-6e2f-4eb3-8ef2-8dd5198d49e5'
   and content = $t$Un budget met face à face, chaque mois, ce que vous gagnez et ce que vous dépensez.

1. **Listez vos revenus et vos dépenses.** Séparez les charges fixes, comme le loyer, de celles qui varient, par exemple l'alimentation, sans oublier les cérémonies et l'aide familiale.
2. **Calculez le solde.** Avec 150 000 FCFA de revenus et 135 000 FCFA de dépenses, il vous reste 15 000 FCFA par mois.
3. **Donnez un but à votre épargne.** Constituez d'abord une réserve de précaution, puis mettez de côté pour un projet, comme un terrain ou des études.

Suivez votre budget chaque semaine : la régularité compte plus que la perfection.$t$;

-- l-assurance-vie-epargne-et-protection : « vous » finissait une ligne à 390 px, « si vous décédez » revenait deux fois ; « pendant » finissait une ligne à 320 px
update public.education_lessons
   set content = $t$L'assurance vie sert à la fois à couvrir vos proches en cas de décès et à vous constituer une épargne pour plus tard.

1. **Elle protège vos proches.** Si vous décédez en cours de contrat, l'assureur verse un capital aux bénéficiaires que vous avez choisis.
2. **Elle vous aide à épargner.** L'assureur place vos primes et vous reverse le capital accumulé, avec ses intérêts, à la date prévue.
3. **L'épargne reste accessible.** Le rachat vous permet de la récupérer avant le terme, parfois avec une pénalité dans les premières années.

Avant de signer, comparez les frais, puis vérifiez l'agrément de la compagnie.$t$
 where id = '2a1b7cd5-7aed-402c-bad9-853df4bfa700'
   and content = $t$L'assurance vie sert à protéger vos proches si vous décédez et à vous constituer une épargne pour plus tard.

1. **Elle protège vos proches.** Si vous décédez pendant le contrat, l'assureur verse un capital aux bénéficiaires que vous avez choisis.
2. **Elle vous aide à épargner.** L'assureur place vos primes et vous reverse le capital accumulé, avec ses intérêts, à la date prévue.
3. **L'épargne reste accessible.** Le rachat vous permet de la récupérer avant le terme, parfois avec une pénalité dans les premières années.

Avant de signer, comparez les frais, puis vérifiez l'agrément de la compagnie.$t$;

-- la-blockchain-expliquee-simplement : « chaque » finissait une ligne à 320 px
update public.education_lessons
   set content = $t$Une blockchain est un registre numérique copié sur de nombreux ordinateurs, où les opérations s'inscrivent par blocs, les uns à la suite des autres.

1. **Personne ne peut la modifier seul.** Chaque bloc porte l'empreinte du précédent, et chacun des participants garde une copie : une fraude se verrait aussitôt.
2. **Le réseau valide chaque bloc.** Bitcoin repose sur la preuve de travail ; Ethereum est passé à la preuve d'enjeu en 2022.
3. **La blockchain ne garantit pas la valeur d'une cryptomonnaie.** Son cours peut s'effondrer en peu de temps.

Dans l'UEMOA, la seule monnaie légale reste le franc CFA émis par la BCEAO.$t$
 where id = '990d725e-9cdb-41bd-a994-2095dccf48d4'
   and content = $t$Une blockchain est un registre numérique copié sur de nombreux ordinateurs, où les opérations s'inscrivent par blocs, les uns à la suite des autres.

1. **Personne ne peut la modifier seul.** Chaque bloc porte l'empreinte du précédent, et chaque participant garde une copie : une fraude se verrait aussitôt.
2. **Le réseau valide chaque bloc.** Bitcoin repose sur la preuve de travail ; Ethereum est passé à la preuve d'enjeu en 2022.
3. **La blockchain ne garantit pas la valeur d'une cryptomonnaie.** Son cours peut s'effondrer en peu de temps.

Dans l'UEMOA, la seule monnaie légale reste le franc CFA émis par la BCEAO.$t$;

commit;
