-- Retour arrière de 00044 : remet une espace ordinaire entre « membres » et
-- « NFI+ » dans la section 1 de la politique de confidentialité.
--   supabase db query --linked --file supabase/retours/00044_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$des lecteurs et des membres$t$ || chr(160) || $t$NFI+.$t$, $t$des lecteurs et des membres NFI+.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$des lecteurs et des membres$t$ || chr(160) || $t$NFI+.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « des membres⍽NFI+ »', n; end if;
end $$;
