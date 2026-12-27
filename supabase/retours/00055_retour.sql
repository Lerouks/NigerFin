-- Retour arrière de 00055_fenetres_et_murs.sql : retire la colonne et sa
-- contrainte. Le site reprend les réglages écrits dans le code.
begin;

alter table public.site_features
  drop column if exists fenetres_et_murs;

commit;
