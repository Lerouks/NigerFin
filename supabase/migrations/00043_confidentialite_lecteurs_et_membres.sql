-- 00043 : politique de confidentialité, section 1 (étape 8, 12/12/2026).
-- « les informations de compte des abonnés » ne disait pas qui a un compte : un lecteur
-- inscrit comme un membre NFI+. La phrase nomme désormais les deux, comme la version de
-- secours de src/app/confidentialite/page.tsx. La mise à jour ne touche que l'ancien texte
-- exact et échoue si elle ne trouve pas sa ligne.
--
-- Appliquer seule, après 00042 :
--   supabase db query --linked --file supabase/migrations/00043_confidentialite_lecteurs_et_membres.sql
--
-- Retour arrière : supabase/retours/00043_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$et les informations de compte des abonnés.$t$, $t$et les informations de compte des lecteurs et des membres NFI+.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$et les informations de compte des abonnés.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « les informations de compte des abonnés »', n; end if;
end $$;
