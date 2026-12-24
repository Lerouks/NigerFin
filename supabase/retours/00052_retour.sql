-- Retour arrière de 00052_fiche_somair_statut.sql : remet le point clé
-- « Statut : Nationalisée en 2025 » de la SOMAÏR, seulement si la ligne porte
-- encore la valeur posée par 00052.
begin;

update public.strategic_enterprises
   set key_facts = $j$[{"label": "Minerai", "value": "Uranium"}, {"label": "Mine", "value": "À ciel ouvert"}, {"label": "Statut", "value": "Nationalisée en 2025"}]$j$::jsonb
 where id = '4271685b-4d99-4045-8334-4a61fcc86cc5'
   and key_facts = $j$[{"label": "Minerai", "value": "Uranium"}, {"label": "Mine", "value": "À ciel ouvert"}, {"label": "Statut", "value": "Remplacée par TSUMCO SA"}]$j$::jsonb;

commit;
