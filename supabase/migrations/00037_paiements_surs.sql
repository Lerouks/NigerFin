-- 00037 : paiements sûrs et factures certifiées (étape 6, décisions du propriétaire
-- du 05/12/2026, « Oui, tout le lot », et du 07/12/2026, offre NFI+).
--
-- 1. Une seule fonction, activer_paiement_confirme, ouvre l'accès payé en UNE
--    transaction : la demande passe à « verified », l'abonnement et le profil
--    sont écrits ensemble, ou rien ne l'est. Avant, trois écritures séparées
--    pouvaient laisser un paiement « verified » sans accès.
--    Elle accepte aussi une demande « rejected » ou « abandoned » qu'iPay
--    confirme ensuite : le client a payé, il doit être servi. Avant, le retour
--    d'iPay acquittait ce paiement sans rien ouvrir.
--    La nouvelle fin d'accès est calculée sous verrou : deux paiements du même
--    compte au même instant s'additionnent au lieu de s'écraser.
-- 2. payment_requests garde la référence d'iPay (reference_ipay) dès qu'elle est
--    connue, pour interroger iPay plus tard, et reçoit le statut « abandoned »
--    (fenêtre de paiement fermée sans suite, classée par la tâche de nuit).
--    Deux dates de plus : l'accord du lecteur pour un accès immédiat, sans
--    rétractation, donné en cochant la case avant de payer
--    (acces_immediat_accepte_at), et l'envoi réussi du mail « paiement reçu »
--    (confirmation_envoyee_at), que la tâche de nuit renvoie s'il manque.
-- 3. Les paiements validés et les factures restent dix ans (CGI 2026, art. 801),
--    même quand le compte est supprimé : user_id devient facultatif et la base
--    le vide (ON DELETE SET NULL) au lieu d'effacer la ligne ou de bloquer.
-- 4. invoices ne contient plus que les factures CERTIFIÉES, faites par l'équipe
--    sur e-SECeF puis déposées dans l'admin (décision du 07/12/2026) : une par
--    paiement (payment_request_id unique), avec la date d'envoi du mail qui la
--    porte (email_sent_at). Le site ne fabrique plus aucun PDF de facture ni de
--    reçu. invoice_number reçoit la référence du paiement (NFI-…), la même que
--    celle du mail « paiement reçu ».
-- 5. Seul le serveur écrit dans payment_requests, subscriptions et invoices :
--    une session de lecteur pouvait insérer elle-même une demande, avec le
--    statut de son choix. Droits d'écriture retirés, politique d'insertion des
--    lecteurs supprimée. La lecture de ses propres lignes reste permise.
--
-- Additive : aucune ligne existante n'est modifiée ni effacée.
-- Appliquer seule : supabase db query --linked --file supabase/migrations/00037_paiements_surs.sql
-- (jamais « db push », voir la fiche des migrations), AVANT de mettre en ligne
-- le code qui appelle activer_paiement_confirme.
--
-- Retour arrière (dans cet ordre, une fois le code d'avant remis en ligne) :
--   drop function if exists public.activer_paiement_confirme(uuid, text, uuid);
--   drop index if exists public.invoices_payment_request_id_key;
--   alter table public.invoices drop column if exists payment_request_id;
--   alter table public.invoices drop column if exists email_sent_at;
--   (les clés étrangères et NOT NULL d'avant ne se remettent que si aucune
--    ligne n'a perdu son compte entre-temps)
--   alter table public.payment_requests drop constraint payment_requests_status_check;
--   alter table public.payment_requests add constraint payment_requests_status_check
--     check (status in ('pending', 'verified', 'rejected'));   -- après avoir repassé les « abandoned » en « rejected »
--   alter table public.payment_requests drop column if exists reference_ipay;
--   alter table public.payment_requests drop column if exists acces_immediat_accepte_at;
--   alter table public.payment_requests drop column if exists confirmation_envoyee_at;
--   create policy "Users can create own payment requests" on public.payment_requests
--     for insert with check (auth.uid() = user_id);

begin;

-- ─── 1. payment_requests ─────────────────────────────────────────────────────

alter table public.payment_requests add column if not exists reference_ipay text;
alter table public.payment_requests add column if not exists acces_immediat_accepte_at timestamptz;
alter table public.payment_requests add column if not exists confirmation_envoyee_at timestamptz;

comment on column public.payment_requests.reference_ipay is
  'Référence propre à iPay (champ reference du retour), gardée dès qu''elle est connue pour interroger iPay plus tard.';
comment on column public.payment_requests.acces_immediat_accepte_at is
  'Moment où le lecteur a coché, avant de payer, la case demandant l''accès immédiat et renonçant à la rétractation.';
comment on column public.payment_requests.confirmation_envoyee_at is
  'Envoi réussi du mail « paiement reçu » ; vide tant qu''il n''est pas parti (la tâche de nuit le renvoie).';

alter table public.payment_requests drop constraint if exists payment_requests_status_check;
alter table public.payment_requests add constraint payment_requests_status_check
  check (status in ('pending', 'verified', 'rejected', 'abandoned'));

alter table public.payment_requests alter column user_id drop not null;

alter table public.payment_requests drop constraint if exists payment_requests_user_id_fkey;
alter table public.payment_requests add constraint payment_requests_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.payment_requests drop constraint if exists payment_requests_user_profile_fkey;
alter table public.payment_requests add constraint payment_requests_user_profile_fkey
  foreign key (user_id) references public.user_profiles(id) on delete set null;

drop policy if exists "Users can create own payment requests" on public.payment_requests;

revoke all on public.payment_requests from anon;
revoke insert, update, delete, truncate, references, trigger on public.payment_requests from authenticated;

-- ─── 2. subscriptions ────────────────────────────────────────────────────────

revoke all on public.subscriptions from anon;
revoke insert, update, delete, truncate, references, trigger on public.subscriptions from authenticated;

-- ─── 3. invoices (les factures certifiées e-SECeF) ───────────────────────────

alter table public.invoices alter column user_id drop not null;

alter table public.invoices drop constraint if exists invoices_user_id_fkey;
alter table public.invoices add constraint invoices_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

alter table public.invoices add column if not exists payment_request_id uuid
  references public.payment_requests(id) on delete set null;

create unique index if not exists invoices_payment_request_id_key
  on public.invoices (payment_request_id)
  where payment_request_id is not null;

alter table public.invoices add column if not exists email_sent_at timestamptz;

comment on table public.invoices is
  'Factures certifiées e-SECeF de NFI+, faites par l''équipe sur e-SECeF puis déposées dans l''admin. Une par paiement. Gardées dix ans (CGI, art. 801).';
comment on column public.invoices.invoice_number is
  'Référence du paiement que la facture constate (NFI-…), la même que dans le mail « paiement reçu ».';
comment on column public.invoices.pdf_path is
  'Le PDF certifié tel que téléchargé d''e-SECeF, dans le compartiment privé « factures ».';
comment on column public.invoices.payment_request_id is
  'Le paiement que cette facture certifiée constate : une seule facture par paiement.';
comment on column public.invoices.email_sent_at is
  'Envoi réussi du mail qui porte la facture ; vide tant qu''il n''est pas parti (la tâche de nuit le renvoie).';

revoke all on public.invoices from anon;
revoke insert, update, delete, truncate, references, trigger on public.invoices from authenticated;

-- ─── 4. L'activation d'un paiement confirmé ──────────────────────────────────

create or replace function public.activer_paiement_confirme(
  p_demande uuid,
  p_reference_ipay text default null,
  p_valide_par uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_demande public.payment_requests%rowtype;
  v_profil record;
  v_mois int;
  v_maintenant timestamptz := now();
  v_debut timestamptz;
  v_fin timestamptz;
  v_prolonge boolean;
  v_debut_utc timestamp;
begin
  select * into v_demande from public.payment_requests where id = p_demande for update;
  if not found then
    return jsonb_build_object('etat', 'introuvable');
  end if;

  -- Déjà validé : rien ne se refait (retour d'iPay rejoué, double clic).
  if v_demande.status = 'verified' then
    return jsonb_build_object(
      'etat', 'deja_active',
      'user_id', v_demande.user_id,
      'fin', v_demande.subscription_expires_at,
      'billing_cycle', v_demande.billing_cycle,
      'montant', v_demande.amount,
      'transaction_number', v_demande.transaction_number
    );
  end if;

  -- Compte supprimé entre la demande et le paiement : rien à ouvrir, l'équipe
  -- est prévenue par l'appelant (remboursement à la main).
  if v_demande.user_id is null then
    return jsonb_build_object('etat', 'sans_compte', 'transaction_number', v_demande.transaction_number);
  end if;

  v_mois := case v_demande.billing_cycle
    when 'monthly' then 1
    when 'quarterly' then 3
    when 'yearly' then 12
  end;
  if v_mois is null then
    raise exception 'activer_paiement_confirme : formule inconnue (%)', v_demande.billing_cycle;
  end if;

  select role, subscription_status, subscription_end
    into v_profil
    from public.user_profiles
   where id = v_demande.user_id
   for update;
  if not found then
    return jsonb_build_object('etat', 'sans_compte', 'transaction_number', v_demande.transaction_number);
  end if;

  -- Payer avant la fin de son accès ne fait perdre aucun jour (même règle que
  -- periodePayee, src/lib/periode-payee.ts). Un accès coupé repart du paiement.
  v_prolonge := v_profil.subscription_status = 'active'
    and v_profil.subscription_end is not null
    and v_profil.subscription_end > v_maintenant;
  v_debut := case when v_prolonge then v_profil.subscription_end else v_maintenant end;

  -- Même calcul que setMonth de JavaScript, en UTC : les mois s'ajoutent au
  -- premier du mois, puis l'écart depuis le premier. Un 31 janvier plus un mois
  -- donne le 3 mars, comme periodePayee et ses tests.
  v_debut_utc := v_debut at time zone 'UTC';
  v_fin := (date_trunc('month', v_debut_utc)
            + make_interval(months => v_mois)
            + (v_debut_utc - date_trunc('month', v_debut_utc))) at time zone 'UTC';

  update public.payment_requests
     set status = 'verified',
         verified_at = v_maintenant,
         verified_by = p_valide_par,
         subscription_expires_at = v_fin,
         reference_ipay = coalesce(p_reference_ipay, reference_ipay),
         rejection_reason = null,
         updated_at = v_maintenant
   where id = p_demande;

  insert into public.subscriptions as s (
    user_id, tier, status, billing_cycle,
    current_period_start, current_period_end, price_amount, updated_at
  ) values (
    v_demande.user_id::text, 'premium', 'active', v_demande.billing_cycle,
    v_maintenant, v_fin, v_demande.amount, v_maintenant
  )
  on conflict (user_id) do update
     set tier = 'premium',
         status = 'active',
         billing_cycle = excluded.billing_cycle,
         current_period_start = excluded.current_period_start,
         current_period_end = excluded.current_period_end,
         price_amount = excluded.price_amount,
         updated_at = excluded.updated_at;

  update public.user_profiles
     set role = case when role = 'admin' then 'admin' else 'premium' end,
         subscription_status = 'active',
         subscription_start = v_maintenant,
         subscription_end = v_fin,
         subscription_updated_at = v_maintenant,
         subscription_granted_by = null,
         expiration_warning_sent = false,
         updated_at = v_maintenant
   where id = v_demande.user_id;

  return jsonb_build_object(
    'etat', 'active',
    'user_id', v_demande.user_id,
    'debut', v_debut,
    'fin', v_fin,
    'prolonge', v_prolonge,
    'billing_cycle', v_demande.billing_cycle,
    'montant', v_demande.amount,
    'statut_precedent', v_demande.status,
    'transaction_number', v_demande.transaction_number
  );
end;
$$;

comment on function public.activer_paiement_confirme(uuid, text, uuid) is
  'Ouvre l''accès payé d''un paiement confirmé par iPay, en une transaction (demande, abonnement, profil). Appelée par le serveur seul.';

revoke all on function public.activer_paiement_confirme(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.activer_paiement_confirme(uuid, text, uuid) to service_role;

commit;
