-- Retour arrière de 00040_ecritures_par_le_serveur.sql : rend aux lecteurs
-- les droits d'écriture d'avant le 11/12/2026, règle par règle, telles que la
-- base de production les avait. À n'appliquer qu'avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/retours/00040_retour.sql
-- Le code en ligne n'en a pas besoin : il écrit avec la clé de service.

begin;

alter table public.comments
  drop constraint if exists comments_content_longueur,
  drop constraint if exists comments_user_name_longueur;

grant insert, update, delete on
  public.user_profiles, public.comments, public.article_likes, public.paywall_analytics,
  public.discussions, public.discussion_comments, public.article_access_log,
  public.premium_article_tracking, public.newsletter_preferences, public.tool_pdf_documents
  to anon, authenticated;

create policy "Users can insert own access log" on public.article_access_log as PERMISSIVE for INSERT to public with check (((auth.uid())::text = user_id));
create policy "Auth users can insert article_likes" on public.article_likes as PERMISSIVE for INSERT to authenticated with check (((auth.uid())::text = user_id));
create policy "Users can delete own article_likes" on public.article_likes as PERMISSIVE for DELETE to authenticated using (((auth.uid())::text = user_id));
create policy "Authenticated users can insert comments" on public.comments as PERMISSIVE for INSERT to authenticated with check (((auth.uid())::text = user_id));
create policy "Users can delete own comments" on public.comments as PERMISSIVE for DELETE to authenticated using (((auth.uid())::text = user_id));
create policy "Auth users can create discussion_comments" on public.discussion_comments as PERMISSIVE for INSERT to authenticated with check (((auth.uid())::text = user_id));
create policy "Users can delete own discussion_comments" on public.discussion_comments as PERMISSIVE for DELETE to authenticated using (((auth.uid())::text = user_id));
create policy "Auth users can create discussions" on public.discussions as PERMISSIVE for INSERT to authenticated with check (((auth.uid())::text = user_id));
create policy "Users can delete own discussions" on public.discussions as PERMISSIVE for DELETE to authenticated using (((auth.uid())::text = user_id));
create policy "Users can insert own newsletter prefs" on public.newsletter_preferences as PERMISSIVE for INSERT to public with check ((auth.uid() = user_id));
create policy "Users can update own newsletter prefs" on public.newsletter_preferences as PERMISSIVE for UPDATE to public using ((auth.uid() = user_id));
create policy "Insert paywall_analytics" on public.paywall_analytics as PERMISSIVE for INSERT to anon, authenticated with check ((event_type = ANY (ARRAY['view'::text, 'click_primary'::text, 'click_secondary'::text, 'continue_reading'::text, 'dismiss'::text])));
create policy "Users can insert own tracking" on public.premium_article_tracking as PERMISSIVE for INSERT to public with check ((auth.uid() = user_id));
create policy "Users can insert own pdf documents" on public.tool_pdf_documents as PERMISSIVE for INSERT to authenticated with check ((auth.uid() = user_id));
create policy "Users can update own profile" on public.user_profiles as PERMISSIVE for UPDATE to public using ((auth.uid() = id));
create policy "Authenticated users can delete article images" on storage.objects as PERMISSIVE for DELETE to public using (((bucket_id = 'article-images'::text) AND (auth.role() = 'authenticated'::text)));
create policy "Authenticated users can update article images" on storage.objects as PERMISSIVE for UPDATE to public using (((bucket_id = 'article-images'::text) AND (auth.role() = 'authenticated'::text)));
create policy "Authenticated users can upload article images" on storage.objects as PERMISSIVE for INSERT to public with check (((bucket_id = 'article-images'::text) AND (auth.role() = 'authenticated'::text)));

commit;
