-- 00038 : rappels de fin d'accès et jours offerts après une panne (offre NFI+,
-- décisions du propriétaire du 07/12/2026).
--
-- 1. rappels_fin_acces garde chaque rappel envoyé : 7 jours avant la fin (accès
--    de 3 mois et d'un an), 3 jours avant, le jour de la fin et 3 jours après.
--    La clé (compte, fin d'accès, rappel) empêche tout doublon : la tâche du
--    matin peut tourner deux fois sans renvoyer un mail. Quand le lecteur
--    prolonge, sa fin d'accès change, et ses rappels repartent pour la
--    nouvelle date. Le serveur seul y lit et y écrit.
-- 2. ajouter_jours_acces(p_jours) ajoute des jours à tous les accès en
--    cours, en une transaction : c'est la règle des conditions de vente pour
--    une panne de plus de 24 heures (« les jours perdus s'ajoutent d'office »).
--    Elle renvoie le nombre de comptes prolongés. Le serveur seul l'appelle,
--    depuis l'admin, qui l'inscrit au journal.
--
-- Additive : aucune ligne existante n'est modifiée ni effacée.
-- Appliquer seule, après 00037 :
--   supabase db query --linked --file supabase/migrations/00038_rappels_et_jours_offerts.sql
--
-- Retour arrière :
--   drop function if exists public.ajouter_jours_acces(int);
--   drop table if exists public.rappels_fin_acces;

begin;

create table if not exists public.rappels_fin_acces (
  user_id uuid not null references auth.users(id) on delete cascade,
  fin_acces timestamptz not null,
  rappel text not null check (rappel in ('j-7', 'j-3', 'j0', 'j+3')),
  envoye_at timestamptz not null default now(),
  primary key (user_id, fin_acces, rappel)
);

comment on table public.rappels_fin_acces is
  'Rappels de fin d''accès NFI+ déjà envoyés, un par compte, fin d''accès et moment (j-7, j-3, j0, j+3).';

alter table public.rappels_fin_acces enable row level security;
revoke all on public.rappels_fin_acces from public, anon, authenticated;
grant select, insert, delete on public.rappels_fin_acces to service_role;

create or replace function public.ajouter_jours_acces(p_jours int)
returns int
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_comptes uuid[];
begin
  if p_jours is null or p_jours < 1 or p_jours > 31 then
    raise exception 'ajouter_jours_acces : entre 1 et 31 jours (reçu %)', p_jours;
  end if;

  with prolonges as (
    update public.user_profiles
       set subscription_end = subscription_end + make_interval(days => p_jours),
           subscription_updated_at = now(),
           updated_at = now()
     where subscription_status = 'active'
       and subscription_end is not null
       and subscription_end > now()
    returning id
  )
  select coalesce(array_agg(id), '{}') into v_comptes from prolonges;

  update public.subscriptions
     set current_period_end = current_period_end + make_interval(days => p_jours),
         updated_at = now()
   where status = 'active'
     and current_period_end is not null
     and user_id = any (select c::text from unnest(v_comptes) as c);

  return coalesce(array_length(v_comptes, 1), 0);
end;
$$;

comment on function public.ajouter_jours_acces(int) is
  'Ajoute p_jours (1 à 31) à tous les accès en cours, après une panne. Appelée par le serveur seul.';

revoke all on function public.ajouter_jours_acces(int) from public, anon, authenticated;
grant execute on function public.ajouter_jours_acces(int) to service_role;

commit;
