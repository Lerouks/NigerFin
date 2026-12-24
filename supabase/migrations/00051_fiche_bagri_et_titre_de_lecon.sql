-- 00051 (23/12/2026) : deux derniers contenus.
-- 1. Fiche BAGRI, carte « Points clés » : 00049 remplace le chiffre figé
--    « Agriculture : 47,4 % du PIB » par « Agriculture : Premier secteur ».
--    Or c'est tout le secteur primaire (agriculture, élevage, forêt et pêche)
--    que l'INS (comptes économiques rapides 2025) place en tête de l'économie.
--    Le point devient « Secteur primaire : Premier de l'économie », comme la
--    présentation posée par 00049. À appliquer après 00049.
-- 2. Leçon 04 du cours « Entreprise et impôts » : « Fiscalité des revenus
--    d'investissement » laissait « d'investissement » seul sur la seconde ligne
--    de la liste des leçons à 320 px. Elle devient « Fiscalité des placements »,
--    le mot que la leçon emploie (dividendes, intérêts et plus-values) ; une
--    ligne de 320 à 1 440 px. L'adresse de la leçon ne change pas.
-- Chaque mise à jour vise sa ligne par son id ET par la valeur exacte d'avant :
-- si elle a changé entre-temps, rien ne s'applique. Aucune autre opération.
-- Retour arrière : supabase/retours/00051_retour.sql.
-- Vérification après passage :
--   select key_facts from public.strategic_enterprises where slug = 'bagri';
--   select title from public.education_lessons where id = '8dc90fb5-675c-43e5-83bb-55798c2e58a8';
begin;

update public.strategic_enterprises
   set key_facts = $j$[{"label": "Mission", "value": "Crédit agricole"}, {"label": "Clients", "value": "Filière agricole"}, {"label": "Secteur primaire", "value": "Premier de l’économie"}]$j$::jsonb
 where id = '58a4a504-0077-48b9-90e9-2bee4891abde'
   and key_facts = $j$[{"label": "Mission", "value": "Crédit agricole"}, {"label": "Clients", "value": "Filière agricole"}, {"label": "Agriculture", "value": "Premier secteur"}]$j$::jsonb;

update public.education_lessons
   set title = $t$Fiscalité des placements$t$
 where id = '8dc90fb5-675c-43e5-83bb-55798c2e58a8'
   and title = $t$Fiscalité des revenus d'investissement$t$;

commit;
