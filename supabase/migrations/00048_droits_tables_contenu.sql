-- 00048 : plus aucun droit d'écriture pour anon et authenticated sur les tables
-- de contenu (23/12/2026).
--
-- Relevé en production le 23/12/2026, en lecture seule (pg_class.relacl) : anon
-- et authenticated gardaient INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES,
-- TRIGGER et MAINTAIN sur les articles, les leçons, les catégories et parcours
-- d'Apprendre, les textes légaux et les fiches d'entreprise, que seule la clé de
-- service écrit (routes admin). Seule la RLS les protégeait, et TRUNCATE
-- l'ignore. Règle 5 du CLAUDE.md du dépôt : un droit de table a déjà tout ouvert
-- une fois (00031). 00040 n'avait retiré l'écriture que sur dix autres tables.
--
-- La lecture ne change pas, ni les droits par colonne des articles et des
-- leçons (corps fermé à anon, 00031). user_lesson_progress garde SELECT,
-- INSERT, UPDATE et DELETE pour authenticated : /api/education/progress y écrit
-- avec la session du lecteur, sous RLS ; anon n'y a plus rien. Commentaires et
-- « j'aime » perdent les derniers droits hérités (TRUNCATE, REFERENCES,
-- TRIGGER, MAINTAIN), leur écriture passant par la clé de service depuis 00040.
--
--   supabase db query --linked --file supabase/migrations/00048_droits_tables_contenu.sql
--
-- Retour arrière : supabase/retours/00048_retour.sql

begin;

revoke insert, update, delete, truncate, references, trigger, maintain
  on public.articles, public.education_lessons,
     public.education_categories, public.learning_paths, public.learning_path_steps,
     public.legal_sections, public.strategic_enterprises
  from anon, authenticated;

revoke all on public.user_lesson_progress from anon;
revoke truncate, references, trigger, maintain on public.user_lesson_progress from authenticated;

revoke truncate, references, trigger, maintain on public.comments, public.article_likes from anon, authenticated;

commit;
