-- 00045 : page Cookies, section « Gestion des cookies » (12/12/2026).
-- Le nom du lien « Choix des cookies » était entre guillemets anglais (“ ”),
-- seul passage de ce genre dans les textes légaux. Guillemets français avec
-- une espace ordinaire, comme ailleurs : l'affichage les colle au mot par une
-- espace insécable (typographier). La mise à jour ne touche que ce passage
-- exact et échoue si elle ne trouve pas sa ligne.
--
-- Appliquer seule :
--   supabase db query --linked --file supabase/migrations/00045_cookies_guillemets_francais.sql
--
-- Retour arrière : supabase/retours/00045_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$“Choix des cookies”$t$, $t$« Choix des cookies »$t$), updated_at = now()
    where page_slug = 'cookies' and position($t$“Choix des cookies”$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cookies : % ligne(s) pour “Choix des cookies”', n; end if;
end $$;
