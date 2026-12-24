-- 00047 : l'envoi du Relevé NFI (étape 11 bis, 20/12/2026).
--
-- 1. newsletter_issues garde les deux envois d'un numéro chez Resend (la
--    version complète des membres NFI+, la version des lecteurs gratuits).
--    L'identifiant est écrit AVANT que l'envoi parte : un envoi interrompu se
--    reprend sans jamais repartir deux fois, et les avis de Resend (reçu,
--    ouvert, rebond) retrouvent leur numéro. envoi_debut_at tient le verrou
--    d'un envoi en cours, envoi_erreur dit en clair pourquoi le dernier essai
--    a échoué.
-- 2. newsletter_events garde l'identifiant de l'avis : Resend peut livrer deux
--    fois le même, il ne compte qu'une fois.
-- 3. La base ne laisse plus lire les numéros envoyés. La règle « Anyone reads
--    sent issues » donnait à n'importe quel visiteur le contenu complet d'un
--    numéro parti, donc la partie réservée aux membres NFI+. Aucune page du
--    site ne s'en servait. Au passage, visiteurs et lecteurs connectés perdent
--    leurs droits d'écriture sur les tables de la newsletter, que la RLS
--    bloquait déjà ; l'admin connecté garde la lecture (00041).
-- 4. Un avis de Resend se range et se compte d'un seul geste
--    (ranger_avis_newsletter). Le compteur suivait jusqu'ici dans une seconde
--    demande : s'il échouait, l'avis déjà rangé revenait comme doublon et ne
--    comptait jamais. Les compteurs restent ceux que lit l'app NFI ; les avis
--    rangés font foi. Une fonction, et non un déclencheur : la corbeille
--    refuse de rendre un numéro dans une table qui a un déclencheur
--    d'insertion qu'elle n'a pas relu (00032).
--
-- À appliquer AVANT de mettre en ligne le code qui l'utilise, avec l'accord du
-- propriétaire :
--   supabase db query --linked --file supabase/migrations/00047_envoi_du_releve.sql
--
-- Retour arrière : supabase/retours/00047_retour.sql

begin;

-- 1. Les envois d'un numéro
alter table public.newsletter_issues
  add column envoi_premium_id text,
  add column envoi_free_id text,
  add column envoi_debut_at timestamptz,
  add column envoi_erreur text;

alter table public.newsletter_issues
  add constraint newsletter_issues_envoi_premium_id_key unique (envoi_premium_id),
  add constraint newsletter_issues_envoi_free_id_key unique (envoi_free_id);

comment on column public.newsletter_issues.envoi_premium_id is
  'Envoi (Broadcast) de Resend pour la version complète, écrit avant le départ.';
comment on column public.newsletter_issues.envoi_free_id is
  'Envoi (Broadcast) de Resend pour la version gratuite, écrit avant le départ.';
comment on column public.newsletter_issues.envoi_debut_at is
  'Début de l''envoi en cours. Vide avec status = sending : envoi interrompu, à reprendre.';
comment on column public.newsletter_issues.envoi_erreur is
  'Pourquoi le dernier essai d''envoi a échoué, en clair pour l''admin.';

-- 2. Un avis de Resend ne compte qu'une fois
alter table public.newsletter_events add column avis_id text;
alter table public.newsletter_events
  add constraint newsletter_events_avis_id_key unique (avis_id);
comment on column public.newsletter_events.avis_id is
  'Identifiant de l''avis (en-tête svix-id) : le même avis livré deux fois est ignoré.';

-- 3. Le contenu des numéros n'est plus lisible par les visiteurs
drop policy "Anyone reads sent issues" on public.newsletter_issues;
revoke all on public.newsletter_issues, public.newsletter_subscribers, public.newsletter_events
  from anon, authenticated;
grant select on public.newsletter_issues, public.newsletter_subscribers, public.newsletter_events
  to authenticated;

-- 4. Un avis se range et se compte d'un seul geste
create function public.ranger_avis_newsletter(
  p_issue_id uuid,
  p_subscriber_id uuid,
  p_event_type text,
  p_avis_id text,
  p_meta jsonb
)
returns text
language plpgsql
set search_path = public, pg_temp
as $$
begin
  insert into public.newsletter_events (issue_id, subscriber_id, event_type, avis_id, meta)
  values (p_issue_id, p_subscriber_id, p_event_type, p_avis_id, coalesce(p_meta, '{}'::jsonb))
  on conflict (avis_id) do nothing;
  if not found then
    return 'doublon';
  end if;

  update public.newsletter_issues set
    delivered_count = coalesce(delivered_count, 0) + (p_event_type = 'delivered')::int,
    opened_count = coalesce(opened_count, 0) + (p_event_type = 'opened')::int,
    clicked_count = coalesce(clicked_count, 0) + (p_event_type = 'clicked')::int,
    bounced_count = coalesce(bounced_count, 0) + (p_event_type = 'bounced')::int
  where id = p_issue_id
    and p_event_type in ('delivered', 'opened', 'clicked', 'bounced');
  return 'enregistre';
end;
$$;

revoke all on function public.ranger_avis_newsletter(uuid, uuid, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.ranger_avis_newsletter(uuid, uuid, text, text, jsonb)
  to service_role;
comment on function public.ranger_avis_newsletter(uuid, uuid, text, text, jsonb) is
  'Range un avis de Resend et compte-le sur son numéro, d''un seul geste. Rend doublon si l''avis est déjà rangé.';

commit;
