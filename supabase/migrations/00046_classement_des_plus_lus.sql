-- 00046 : le classement « Les plus lus » est compté par la base
-- (étape 11, 12/12/2026).
--
-- Les pages Articles, Économie, Finance et Bourse trient « Les plus lus » avec
-- get_article_view_ranking (src/lib/articles.ts, getArticleViewRanking). Cette
-- fonction n'avait jamais été créée : le site se rabattait sur la lecture des
-- vues une par une, que l'API de Supabase plafonne à 1 000 lignes. Au-delà de
-- 1 000 vues d'articles, le classement serait resté figé sur les plus
-- anciennes. La base compte désormais toutes les vues elle-même, avec le même
-- ordre qu'avant (à égalité, l'article lu le premier passe devant). Rien ne
-- change dans le code.
--
-- Réservée au serveur du site (clé de service) : ni les visiteurs ni les
-- lecteurs connectés ne peuvent l'appeler.
--
-- Appliquer avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/migrations/00046_classement_des_plus_lus.sql
--
-- Retour arrière : supabase/retours/00046_retour.sql

begin;

create or replace function public.get_article_view_ranking()
returns table (article_id text, vues bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select pv.article_id, count(*) as vues
  from public.page_views pv
  where pv.article_id is not null
  group by pv.article_id
  order by count(*) desc, min(pv.viewed_at) asc
$$;

revoke all on function public.get_article_view_ranking() from public, anon, authenticated;
grant execute on function public.get_article_view_ranking() to service_role;

commit;
