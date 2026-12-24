-- 00040 : les lecteurs n'écrivent plus eux-mêmes dans la base (étape 11, 11/12/2026).
--
-- Tout ce qu'un lecteur produit (profil, commentaires, « j'aime ») passe par les
-- routes du site, qui vérifient la demande puis écrivent avec la clé de service.
-- Les rôles anon et authenticated perdent donc leurs droits d'écriture sur :
-- 1. le profil (user_profiles) ;
-- 2. les commentaires et les « j'aime », avec en plus une longueur maximale en
--    base pour le texte et le nom d'un commentaire ;
-- 3. les tables que le site n'utilise pas : paywall_analytics, discussions,
--    discussion_comments, article_access_log, premium_article_tracking,
--    newsletter_preferences, et l'insertion directe dans tool_pdf_documents ;
-- 4. le seau de stockage article-images, où seul l'admin dépose (clé de service).
-- La lecture ne change pas. La clé de service n'est pas concernée.
--
-- Appliquer seule, après 00039, avec l'accord du propriétaire, une fois en ligne le code
-- qui écrit commentaires et « j'aime » avec la clé de service :
--   supabase db query --linked --file supabase/migrations/00040_ecritures_par_le_serveur.sql
--
-- Retour arrière : supabase/retours/00040_retour.sql

begin;

-- 1. Profil
drop policy if exists "Users can update own profile" on public.user_profiles;
revoke insert, update, delete on public.user_profiles from anon, authenticated;

-- 2. Commentaires et « j'aime »
drop policy if exists "Authenticated users can insert comments" on public.comments;
drop policy if exists "Users can delete own comments" on public.comments;
revoke insert, update, delete on public.comments from anon, authenticated;

alter table public.comments
  add constraint comments_content_longueur check (char_length(content) <= 5000),
  add constraint comments_user_name_longueur check (char_length(user_name) <= 120);

drop policy if exists "Auth users can insert article_likes" on public.article_likes;
drop policy if exists "Users can delete own article_likes" on public.article_likes;
revoke insert, update, delete on public.article_likes from anon, authenticated;

-- 3. Tables que le site n'utilise pas
drop policy if exists "Insert paywall_analytics" on public.paywall_analytics;
revoke insert, update, delete on public.paywall_analytics from anon, authenticated;

drop policy if exists "Auth users can create discussions" on public.discussions;
drop policy if exists "Users can delete own discussions" on public.discussions;
revoke insert, update, delete on public.discussions from anon, authenticated;

drop policy if exists "Auth users can create discussion_comments" on public.discussion_comments;
drop policy if exists "Users can delete own discussion_comments" on public.discussion_comments;
revoke insert, update, delete on public.discussion_comments from anon, authenticated;

drop policy if exists "Users can insert own access log" on public.article_access_log;
revoke insert, update, delete on public.article_access_log from anon, authenticated;

drop policy if exists "Users can insert own tracking" on public.premium_article_tracking;
revoke insert, update, delete on public.premium_article_tracking from anon, authenticated;

drop policy if exists "Users can insert own newsletter prefs" on public.newsletter_preferences;
drop policy if exists "Users can update own newsletter prefs" on public.newsletter_preferences;
revoke insert, update, delete on public.newsletter_preferences from anon, authenticated;

drop policy if exists "Users can insert own pdf documents" on public.tool_pdf_documents;
revoke insert, update, delete on public.tool_pdf_documents from anon, authenticated;

-- 4. Images des articles
drop policy if exists "Authenticated users can upload article images" on storage.objects;
drop policy if exists "Authenticated users can update article images" on storage.objects;
drop policy if exists "Authenticated users can delete article images" on storage.objects;

commit;
