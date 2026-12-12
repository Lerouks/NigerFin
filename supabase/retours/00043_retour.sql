-- Retour arrière de 00043 : remet « les informations de compte des abonnés » dans la
-- section 1 de la politique de confidentialité.
--   supabase db query --linked --file supabase/retours/00043_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$et les informations de compte des lecteurs et des membres NFI+.$t$, $t$et les informations de compte des abonnés.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$et les informations de compte des lecteurs et des membres NFI+.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « des lecteurs et des membres NFI+ »', n; end if;
end $$;
