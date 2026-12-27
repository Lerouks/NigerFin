-- « Fenêtres et murs » (27/12/2026) : ce que l'administration change aux
-- fenêtres de fin d'article et aux murs des contenus réservés
-- (src/lib/nfi-plus/reglages.ts). La colonne ne garde que ce qui diffère du
-- code : vide, elle ne change rien au site.
--
-- Même table et mêmes droits que les autres réglages du site (00006) : tout le
-- monde la lit, seul le serveur l'écrit.
begin;

alter table public.site_features
  add column if not exists fenetres_et_murs jsonb not null default '{}'::jsonb;

alter table public.site_features
  drop constraint if exists site_features_fenetres_et_murs_objet;
alter table public.site_features
  add constraint site_features_fenetres_et_murs_objet
  check (jsonb_typeof(fenetres_et_murs) = 'object');

comment on column public.site_features.fenetres_et_murs is
  'Fenêtres de fin d''article et murs NFI+ : seulement ce que l''administration a changé ; {} vaut les réglages du code.';

commit;
