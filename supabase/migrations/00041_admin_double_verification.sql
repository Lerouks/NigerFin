-- 00041 : les droits d'admin dans la base exigent la double vérification
-- (étape 11, 11/12/2026).
--
-- Les 21 règles qui donnent un droit aux admins (lecture des factures, des
-- abonnés et des mails, écriture des données Niger, du paywall et des visuels
-- de la lettre) exigent désormais une session passée par le code à six
-- chiffres : aal2 dans le jeton. Une session ouverte avec le seul mot de passe
-- n'y a plus accès, même par l'API directe de Supabase. Le site n'en dépend
-- pas : il lit et écrit ces tables avec la clé de service.
--
-- Appliquer seule, après 00040, avec l'accord du propriétaire, une fois en ligne le
-- code de la double vérification :
--   supabase db query --linked --file supabase/migrations/00041_admin_double_verification.sql
--
-- Retour arrière : supabase/retours/00041_retour.sql

begin;

alter policy "Admins read email overrides" on public.email_template_overrides
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins can view all invoices" on public.invoices
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins read all events" on public.newsletter_events
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins read all issues" on public.newsletter_issues
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins read all subscribers" on public.newsletter_subscribers
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_country_facts" on public.niger_country_facts
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_economic_indicators" on public.niger_economic_indicators
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_indicator_history" on public.niger_indicator_history
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_partners" on public.niger_partners
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin can update niger_presentation" on public.niger_presentation
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))))
  with check ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_regions" on public.niger_regions
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_resource_history" on public.niger_resource_history
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin manage niger_resources" on public.niger_resources
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin read paywall_analytics" on public.paywall_analytics
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin read paywall_config" on public.paywall_config
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admin update paywall_config" on public.paywall_config
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins read transactional events" on public.transactional_email_events
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins delete newsletter assets" on storage.objects
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and (((bucket_id = 'newsletter-assets'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))))));

alter policy "Admins read all invoices" on storage.objects
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and (((bucket_id = 'factures'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))))));

alter policy "Admins update newsletter assets" on storage.objects
  using ((((select auth.jwt()) ->> 'aal') = 'aal2') and (((bucket_id = 'newsletter-assets'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))))));

alter policy "Admins upload newsletter assets" on storage.objects
  with check ((((select auth.jwt()) ->> 'aal') = 'aal2') and (((bucket_id = 'newsletter-assets'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))))));

commit;
