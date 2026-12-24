-- 00042 : fins de ligne et mots justes des pages légales (étape 7, 11/12/2026).
-- Dix-neuf phrases des CGU, des CGV, des mentions légales, de la page Cookies et de la
-- politique de confidentialité laissaient sur téléphone ou sur ordinateur un mot-outil en
-- bout de ligne, une dernière ligne de deux ou trois mots ou une ligne creuse ; deux
-- parlaient encore d'« abonnement », alors que l'accès NFI+ s'achète sans renouvellement.
-- Chaque reformulation a été vérifiée sur le rendu réel, de 320 à 1 440 px de large.
-- Les CGV restent identiques à src/app/cgv/textes.ts (vérifié par un test). Chaque mise à
-- jour ne touche que l'ancien texte exact, et l'ensemble échoue si une seule ne trouve pas
-- sa ligne.
--
-- Appliquer seule, après 00041, avec l'accord du propriétaire :
--   supabase db query --linked --file supabase/migrations/00042_textes_legaux_fins_de_ligne.sql
--
-- Retour arrière : supabase/retours/00042_retour.sql

do $$
declare n int;
begin
  update public.legal_sections set text = replace(text, $t$NFI REPORT. En accédant au site, vous acceptez sans réserve les présentes conditions.$t$, $t$NFI REPORT. En accédant au site, vous les acceptez sans réserve.$t$), updated_at = now()
    where page_slug = 'cgu' and position($t$NFI REPORT. En accédant au site, vous acceptez sans réserve les présentes conditions.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgu : % ligne(s) pour « NFI REPORT. En accédant au site, vous ac »', n; end if;
  update public.legal_sections set text = replace(text, $t$publier des commentaires. Tout commentaire contraire$t$, $t$publier des commentaires ; tout commentaire contraire$t$), updated_at = now()
    where page_slug = 'cgu' and position($t$publier des commentaires. Tout commentaire contraire$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgu : % ligne(s) pour « publier des commentaires. Tout commentai »', n; end if;
  update public.legal_sections set text = replace(text, $t$est ouvert à tous. Le contenu NFI+ nécessite$t$, $t$est ouvert à tous ; le contenu NFI+ nécessite$t$), updated_at = now()
    where page_slug = 'cgu' and position($t$est ouvert à tous. Le contenu NFI+ nécessite$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgu : % ligne(s) pour « est ouvert à tous. Le contenu NFI+ néces »', n; end if;
  update public.legal_sections set text = replace(text, $t$conditions à tout moment. La version en vigueur$t$, $t$conditions à tout moment ; la version en vigueur$t$), updated_at = now()
    where page_slug = 'cgu' and position($t$conditions à tout moment. La version en vigueur$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgu : % ligne(s) pour « conditions à tout moment. La version en  »', n; end if;
  update public.legal_sections set heading = replace(heading, $t$4. Responsabilité éditoriale et absence de conseil en investissement$t$, $t$4. Responsabilité éditoriale, aucun conseil en investissement$t$), updated_at = now()
    where page_slug = 'mentions-legales' and position($t$4. Responsabilité éditoriale et absence de conseil en investissement$t$ in heading) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page mentions-legales : % ligne(s) pour « 4. Responsabilité éditoriale et absence  »', n; end if;
  update public.legal_sections set text = replace(text, $t$la responsabilité cumulée de NFI Report envers un utilisateur$t$, $t$la responsabilité cumulée de NFI Report à l’égard d’un utilisateur$t$), updated_at = now()
    where page_slug = 'mentions-legales' and position($t$la responsabilité cumulée de NFI Report envers un utilisateur$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page mentions-legales : % ligne(s) pour « la responsabilité cumulée de NFI Report  »', n; end if;
  update public.legal_sections set text = replace(text, $t$Il nous permet de vous reconnaître et de mémoriser vos préférences.$t$, $t$Il permet de vous reconnaître et de mémoriser vos préférences.$t$), updated_at = now()
    where page_slug = 'cookies' and position($t$Il nous permet de vous reconnaître et de mémoriser vos préférences.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cookies : % ligne(s) pour « Il nous permet de vous reconnaître et de »', n; end if;
  update public.legal_sections set text = replace(text, $t$Le site utilise des cookies nécessaires à son fonctionnement, par exemple$t$, $t$Le site utilise des cookies qui lui sont nécessaires, par exemple$t$), updated_at = now()
    where page_slug = 'cookies' and position($t$Le site utilise des cookies nécessaires à son fonctionnement, par exemple$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cookies : % ligne(s) pour « Le site utilise des cookies nécessaires  »', n; end if;
  update public.legal_sections set text = replace(text, $t$les cookies déjà enregistrés se suppriment depuis les paramètres de votre navigateur.$t$, $t$les cookies déjà enregistrés se suppriment depuis les paramètres de votre navigateur internet.$t$), updated_at = now()
    where page_slug = 'cookies' and position($t$les cookies déjà enregistrés se suppriment depuis les paramètres de votre navigateur.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cookies : % ligne(s) pour « les cookies déjà enregistrés se supprime »', n; end if;
  update public.legal_sections set text = replace(text, $t$Le Site est hébergé par des prestataires techniques spécialisés.$t$, $t$Des prestataires techniques spécialisés assurent l’hébergement du Site et sa mise en ligne.$t$), updated_at = now()
    where page_slug = 'mentions-legales' and position($t$Le Site est hébergé par des prestataires techniques spécialisés.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page mentions-legales : % ligne(s) pour « Le Site est hébergé par des prestataires »', n; end if;
  update public.legal_sections set text = replace(text, $t$à gérer votre compte et votre abonnement, et à améliorer le site.$t$, $t$à gérer votre compte et votre accès NFI+, et à améliorer le site.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$à gérer votre compte et votre abonnement, et à améliorer le site.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « à gérer votre compte et votre abonnement »', n; end if;
  update public.legal_sections set text = replace(text, $t$au cours des douze derniers mois au titre de son abonnement.$t$, $t$au cours des douze derniers mois au titre de son accès NFI+.$t$), updated_at = now()
    where page_slug = 'mentions-legales' and position($t$au cours des douze derniers mois au titre de son abonnement.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page mentions-legales : % ligne(s) pour « au cours des douze derniers mois au titr »', n; end if;
  update public.legal_sections set text = replace(text, $t$Pour toute question relative au traitement de vos données, vous pouvez écrire à contact@nfireport.com.$t$, $t$Pour toute question relative au traitement de vos données, l’adresse contact@nfireport.com est à votre disposition.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$Pour toute question relative au traitement de vos données, vous pouvez écrire à contact@nfireport.com.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « Pour toute question relative au traiteme »', n; end if;
  update public.legal_sections set text = replace(text, $t$dans Mon compte, ou écrivez à contact@nfireport.com.$t$, $t$dans Mon compte, ou écrivez à contact@nfireport.com pour en faire la demande.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$dans Mon compte, ou écrivez à contact@nfireport.com.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « dans Mon compte, ou écrivez à contact@nf »', n; end if;
  update public.legal_sections set text = replace(text, $t$de portabilité de vos données. Pour l’exercer, écrivez à contact@nfireport.com.$t$, $t$de portabilité de vos données ; pour l’exercer, il suffit d’écrire à contact@nfireport.com.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$de portabilité de vos données. Pour l’exercer, écrivez à contact@nfireport.com.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « de portabilité de vos données. Pour l’ex »', n; end if;
  update public.legal_sections set text = replace(text, $t$Ces informations servent à créer votre compte, à vous reconnaître à chaque connexion et à vous écrire au sujet de votre compte. Votre adresse ne reçoit la newsletter que si vous vous y abonnez. NFI REPORT n’a accès ni à votre mot de passe Google, ni à vos e-mails, ni à vos fichiers.$t$, $t$Elles servent à créer votre compte, à vous reconnaître à chaque connexion et à vous écrire à son sujet. NFI REPORT n’a accès ni à votre mot de passe Google, ni à vos e-mails, ni à vos fichiers. Votre adresse e-mail ne reçoit la newsletter de NFI REPORT que si vous l’avez demandée.$t$), updated_at = now()
    where page_slug = 'confidentialite' and position($t$Ces informations servent à créer votre compte, à vous reconnaître à chaque connexion et à vous écrire au sujet de votre compte. Votre adresse ne reçoit la newsletter que si vous vous y abonnez. NFI REPORT n’a accès ni à votre mot de passe Google, ni à vos e-mails, ni à vos fichiers.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page confidentialite : % ligne(s) pour « Ces informations servent à créer votre c »', n; end if;
  update public.legal_sections set text = replace(text, $t$un mail vous l’annonce, avec sa date de fin.

Vous recevez ensuite$t$, $t$un mail vous l’annonce et vous donne sa date de fin. Vous recevez ensuite$t$), updated_at = now()
    where page_slug = 'cgv' and position($t$un mail vous l’annonce, avec sa date de fin.

Vous recevez ensuite$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgv : % ligne(s) pour « un mail vous l’annonce, avec sa date de  »', n; end if;
  update public.legal_sections set text = replace(text, $t$les jours perdus au lieu de les garder.$t$, $t$les jours perdus au lieu de les voir ajoutés à votre accès NFI+.$t$), updated_at = now()
    where page_slug = 'cgv' and position($t$les jours perdus au lieu de les garder.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgv : % ligne(s) pour « les jours perdus au lieu de les garder. »', n; end if;
  update public.legal_sections set text = replace(text, $t$de votre accès NFI+ ; une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.$t$, $t$de votre accès NFI+. Une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.$t$), updated_at = now()
    where page_slug = 'cgv' and position($t$de votre accès NFI+ ; une fois ouvert, il ne peut plus être annulé, sauf dans les cas suivants.$t$ in text) > 0;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'page cgv : % ligne(s) pour « de votre accès NFI+ ; une fois ouvert, i »', n; end if;
end $$;
