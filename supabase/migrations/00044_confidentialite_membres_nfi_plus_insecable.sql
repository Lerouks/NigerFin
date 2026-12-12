-- 00044 : politique de confidentialité, section 1 (étape 8, 12/12/2026).
-- Sur un iPhone SE, la phrase posée par 00043 finissait en tête de ligne :
-- « des lecteurs et des membres ⏎ NFI+. Pour toute question… ». Une espace
-- insécable (chr(160)) garde « NFI+ » avec « membres », comme la version de
-- secours de src/app/confidentialite/page.tsx. La mise à jour ne touche que ce
-- passage exact et échoue si elle ne trouve pas sa ligne.
--
-- Appliquer seule, après 00043 :
--   supabase db query --linked --file supabase/migrations/00044_confidentialite_membres_nfi_plus_insecable.sql
--
-- Retour arrière : supabase/retours/00044_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$des lecteurs et des membres NFI+.$t$, $t$des lecteurs et des membres$t$ || chr(160) || $t$NFI+.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$des lecteurs et des membres NFI+.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « des membres NFI+ »', n; end if;
end $$;
