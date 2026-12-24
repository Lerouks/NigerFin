-- Retour arrière de 00048_droits_tables_contenu.sql : les droits relevés en
-- production le 23/12/2026 avant la migration reviennent tels quels
-- (pg_class.relacl : awdDxtm sur articles et education_lessons, arwdDxtm sur
-- les cinq autres tables de contenu et sur user_lesson_progress, rDxtm sur
-- comments et article_likes, pour anon comme pour authenticated).
--   supabase db query --linked --file supabase/retours/00048_retour.sql

begin;

grant insert, update, delete, truncate, references, trigger, maintain
  on public.articles, public.education_lessons
  to anon, authenticated;

grant select, insert, update, delete, truncate, references, trigger, maintain
  on public.education_categories, public.learning_paths, public.learning_path_steps,
     public.legal_sections, public.strategic_enterprises, public.user_lesson_progress
  to anon, authenticated;

grant truncate, references, trigger, maintain on public.comments, public.article_likes to anon, authenticated;

commit;
