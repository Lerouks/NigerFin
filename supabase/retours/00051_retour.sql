-- Retour arrière de 00051_fiche_bagri_et_titre_de_lecon.sql : remet le point
-- clé de la BAGRI et le titre de la leçon d'avant, seulement si les lignes
-- portent encore les valeurs posées par 00051.
begin;

update public.strategic_enterprises
   set key_facts = $j$[{"label": "Mission", "value": "Crédit agricole"}, {"label": "Clients", "value": "Filière agricole"}, {"label": "Agriculture", "value": "Premier secteur"}]$j$::jsonb
 where id = '58a4a504-0077-48b9-90e9-2bee4891abde'
   and key_facts = $j$[{"label": "Mission", "value": "Crédit agricole"}, {"label": "Clients", "value": "Filière agricole"}, {"label": "Secteur primaire", "value": "Premier de l’économie"}]$j$::jsonb;

update public.education_lessons
   set title = $t$Fiscalité des revenus d'investissement$t$
 where id = '8dc90fb5-675c-43e5-83bb-55798c2e58a8'
   and title = $t$Fiscalité des placements$t$;

commit;
