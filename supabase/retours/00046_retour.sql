-- Retour arrière de 00046_classement_des_plus_lus.sql : la fonction disparaît
-- et le site revient à la lecture directe des vues, plafonnée à 1 000 lignes.
-- À n'appliquer qu'avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/retours/00046_retour.sql

begin;

drop function if exists public.get_article_view_ranking();

commit;
