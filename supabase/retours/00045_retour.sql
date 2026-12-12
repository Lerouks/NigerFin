-- Retour arrière de 00045 : remet les guillemets anglais autour de
-- « Choix des cookies » dans la section « Gestion des cookies ».
--   supabase db query --linked --file supabase/retours/00045_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$« Choix des cookies »$t$, $t$“Choix des cookies”$t$), updated_at = now()
    where page_slug = 'cookies' and position($t$« Choix des cookies »$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cookies : % ligne(s) pour « Choix des cookies »', n; end if;
end $$;
