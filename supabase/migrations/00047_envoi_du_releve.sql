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
--
-- À appliquer AVANT de mettre en ligne le code qui l'utilise, avec l'accord de
-- Raouf :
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

commit;
