-- Retour arrière de 00047_envoi_du_releve.sql : les colonnes d'envoi,
-- l'identifiant des avis et la fonction qui les range disparaissent, la règle
-- de lecture et les droits d'avant reviennent. Ces droits sont ceux relevés en
-- production (23/12/2026), plus larges que ce que 00015 écrivait : la RLS
-- bloquait déjà toute écriture.
--
-- À lancer seulement APRÈS avoir remis en ligne le code d'avant, et jamais
-- pendant un envoi : sans ces colonnes, un envoi interrompu ne saurait plus ce
-- qui est déjà parti. La règle remise laisse de nouveau n'importe quel visiteur
-- lire en entier un numéro envoyé.
--   supabase db query --linked --file supabase/retours/00047_retour.sql

begin;

do $garde$
begin
  if exists (select 1 from public.newsletter_issues where status = 'sending') then
    raise exception 'Un envoi est en cours ou interrompu : le terminer avant ce retour arrière.';
  end if;
end;
$garde$;

drop function if exists public.ranger_avis_newsletter(uuid, uuid, text, text, jsonb);
alter table public.newsletter_events drop column avis_id;
alter table public.newsletter_issues
  drop column envoi_premium_id,
  drop column envoi_free_id,
  drop column envoi_debut_at,
  drop column envoi_erreur;

create policy "Anyone reads sent issues" on public.newsletter_issues
  for select to anon, authenticated
  using (status = 'sent');
grant all on public.newsletter_issues to anon;
grant all on public.newsletter_issues, public.newsletter_subscribers, public.newsletter_events to authenticated;

commit;
