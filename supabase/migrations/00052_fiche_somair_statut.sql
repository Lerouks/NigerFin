-- 00052 (24/12/2026) : fiche SOMAÏR, carte « Points clés ».
-- 00049 met la fiche au passé : TSUMCO SA, société publique créée en mai 2026,
-- a remplacé la SOMAÏR et reçu en août 2026 le permis d'exploitation du site
-- d'Arlit (Financial Afrik, 21/05/2026 ; World Nuclear News, 26/08/2026 ;
-- Sikafinance, 24/08/2026). Le point « Statut : Nationalisée en 2025 » décrivait
-- encore une société en activité : il devient « Statut : Remplacée par TSUMCO
-- SA », comme le texte de la fiche. Les deux autres points ne changent pas.
-- À appliquer après 00049.
-- La mise à jour vise sa ligne par son id ET par la valeur exacte d'avant :
-- si elle a changé entre-temps, rien ne s'applique. Aucune autre opération.
-- Retour arrière : supabase/retours/00052_retour.sql.
-- Vérification après passage :
--   select key_facts from public.strategic_enterprises where slug = 'somair';
begin;

update public.strategic_enterprises
   set key_facts = $j$[{"label": "Minerai", "value": "Uranium"}, {"label": "Mine", "value": "À ciel ouvert"}, {"label": "Statut", "value": "Remplacée par TSUMCO SA"}]$j$::jsonb
 where id = '4271685b-4d99-4045-8334-4a61fcc86cc5'
   and key_facts = $j$[{"label": "Minerai", "value": "Uranium"}, {"label": "Mine", "value": "À ciel ouvert"}, {"label": "Statut", "value": "Nationalisée en 2025"}]$j$::jsonb;

commit;
