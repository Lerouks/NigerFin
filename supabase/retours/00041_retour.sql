-- Retour arrière de 00041_admin_double_verification.sql : les règles admin
-- redeviennent ce qu'elles étaient avant le 11/12/2026, sans exiger la double
-- vérification. À n'appliquer qu'avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/retours/00041_retour.sql

begin;

alter policy "Admins read email overrides" on public.email_template_overrides
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admins can view all invoices" on public.invoices
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admins read all events" on public.newsletter_events
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admins read all issues" on public.newsletter_issues
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admins read all subscribers" on public.newsletter_subscribers
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_country_facts" on public.niger_country_facts
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_economic_indicators" on public.niger_economic_indicators
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_indicator_history" on public.niger_indicator_history
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_partners" on public.niger_partners
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin can update niger_presentation" on public.niger_presentation
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))))
  with check ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_regions" on public.niger_regions
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_resource_history" on public.niger_resource_history
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin manage niger_resources" on public.niger_resources
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin read paywall_analytics" on public.paywall_analytics
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin read paywall_config" on public.paywall_config
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admin update paywall_config" on public.paywall_config
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admins read transactional events" on public.transactional_email_events
  using ((EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text)))));

alter policy "Admins delete newsletter assets" on storage.objects
  using (((bucket_id = 'newsletter-assets'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins read all invoices" on storage.objects
  using (((bucket_id = 'factures'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins update newsletter assets" on storage.objects
  using (((bucket_id = 'newsletter-assets'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

alter policy "Admins upload newsletter assets" on storage.objects
  with check (((bucket_id = 'newsletter-assets'::text) AND (EXISTS ( SELECT 1
   FROM user_profiles
  WHERE ((user_profiles.id = auth.uid()) AND (user_profiles.role = 'admin'::text))))));

commit;
