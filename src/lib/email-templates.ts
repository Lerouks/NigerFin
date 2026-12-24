import { SITE_URL } from '@/lib/config';
import {
  blanc, bouton, citation, documentEdition, ecrireAuContact, encart, esc, fiche, intertitre, lienFleche, listeNumerotee, NB, panneauNoir, para, paraHtml, paraPanneau, rangee, rangeeReseaux, signature, soude, titre, titrePanneau, titreTypo, typo, type Reseau,
} from '@/lib/emails/edition';
import { TEXTES, dureeFormule } from '@/lib/emails/textes';
import { defaultSocialLinks } from '@/lib/site-data';
import { premierDuMois } from '@/lib/typographie-fr';

/**
 * E-mails transactionnels de NFI REPORT, design « Cadre » (23/11/2026).
 *
 * La mise en page vit dans src/lib/emails/edition.ts, les textes dans
 * src/lib/emails/textes.ts. Les signatures des fonctions sont inchangées :
 * registre, routes d'envoi et Cockpit continuent de les appeler telles quelles.
 */

// « 1er décembre 2027 », à l'heure de Niamey comme la page Mon compte : sans
// fuseau, le serveur (Vercel, en UTC) écrirait la veille pour une échéance
// tombant entre minuit et 1 h à Niamey.
function dateFr(iso: string): string {
  return premierDuMois(
    new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Niamey' }),
  );
}

function montantXof(amount: number): string {
  return `${amount.toLocaleString('fr-FR').replace(/\s/g, NB)}${NB}FCFA`;
}

/** « Bonjour Amadou Diallo, » avec la valeur échappée, ou « Bonjour, » sans nom. */
function bonjour(nom: string): string {
  const n = nom.trim();
  return paraHtml(n ? `Bonjour ${esc(n)},` : 'Bonjour,', { marge: '22px 0 0' });
}

// « 14 h 32 », à l'heure de Niamey.
function heureFr(iso: string): string {
  const [h, m] = new Date(iso)
    .toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Niamey' })
    .split(':');
  return `${Number(h)}${NB}h${NB}${m}`;
}

/** « NFI+, 3 mois ». */
function formuleNfiPlus(cycle: string): string {
  return `NFI+, ${dureeFormule(cycle)}`;
}


/** Le paiement, pour prolonger avec la même durée. */
function lienProlonger(cycle?: string): string {
  const duree = cycle === 'monthly' || cycle === 'quarterly' || cycle === 'yearly' ? cycle : 'yearly';
  return `${SITE_URL}/paiement?tier=premium&cycle=${duree}`;
}

const FOLIO_SITE = 'nfireport.com';

// ─── Compte ──────────────────────────────────────────────────────────────────

export function welcomeSignupEmail(name: string): { subject: string; html: string } {
  const t = TEXTES.welcome_signup;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + para(t.intro)
        + listeNumerotee([
          { titre: t.articlesTitre, texte: t.articles, lien: [t.articlesLien, `${SITE_URL}/articles`] },
          { titre: t.simulateursTitre, texte: t.simulateurs, lien: [t.simulateursLien, `${SITE_URL}/simulateurs`] },
          { titre: t.premiumTitre, texte: t.premium, lien: [t.premiumLien, `${SITE_URL}/plus`] },
        ])
        + blanc(30) + bouton(t.bouton, `${SITE_URL}/articles`)
        + signature(t.salut),
        42,
      ),
    }),
  };
}

export function passwordChangedEmail(name: string, { cree = false }: { cree?: boolean } = {}): { subject: string; html: string } {
  const t = TEXTES.password_changed;
  // Compte ouvert avec Google qui crée son premier mot de passe : rien n'a été « modifié ».
  const c = cree ? TEXTES.password_created : null;
  return {
    subject: c?.objet ?? t.objet,
    html: documentEdition({
      objet: c?.objet ?? t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: c?.raison ?? t.raison,
      corps: rangee(
        titre(c?.titre ?? t.titre)
        + bonjour(name)
        + para(c?.ajoute ?? t.modifie)
        + para(t.vous, { role: 'encre', graisse: 600 })
        + para(t.pasVous)
        + para(t.prevenir)
        + blanc(28) + bouton(t.bouton, `${SITE_URL}/connexion`)
        + signature(),
        42,
      ),
    }),
  };
}

/**
 * Confirmation de suppression du compte, par la personne ou par l'équipe.
 * `facturesConservees` : le compte avait des factures, que la loi impose de
 * garder dix ans ; elles restent, le reste est effacé.
 */
export function accountDeletedEmail(name: string, email: string, facturesConservees = false): { subject: string; html: string } {
  const t = TEXTES.account_deleted;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + (name.trim() ? bonjour(name.trim()) : paraHtml('Bonjour,', { marge: '22px 0 0' }))
        + para(facturesConservees ? t.supprimeFactures : t.supprime)
        + blanc(22)
        + fiche([[t.adresse, esc(email)]])
        + para(t.pasVous, { marge: '22px 0 0' })
        + signature(),
        42,
      ),
    }),
  };
}

export function adminDowngradeToFreeEmail(name: string): { subject: string; html: string } {
  const t = TEXTES.admin_downgrade_to_free;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + para(t.retire)
        + para(t.effet)
        + para(t.retour)
        + blanc(28) + bouton(t.bouton, `${SITE_URL}/plus/tarifs`)
        + signature(),
        42,
      ),
    }),
  };
}

// ─── Newsletter ──────────────────────────────────────────────────────────────

export function newsletterWelcomeEmail(unsubscribeUrl?: string): { subject: string; html: string } {
  const t = TEXTES.newsletter_welcome;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      liens: [['nfireport.com', SITE_URL], ['Confidentialité', `${SITE_URL}/confidentialite`], [t.desabonner, unsubscribeUrl ?? ecrireAuContact(t.desabonner)]],
      corps: rangee(
        titre(t.titre)
        + para(t.intro, { taille: 17, hauteur: 28, marge: '20px 0 0' })
        + para(t.articles)
        + blanc(26) + bouton(t.bouton, `${SITE_URL}/articles`)
        + blanc(34)
        + encart(
          `<p class="c-encre" style="margin:0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:18px;line-height:24px;font-weight:700;color:#111111;">${titreTypo(t.premiumTitre)}</p>`
          + para(t.premium, { taille: 15, hauteur: 24, marge: '8px 0 0' })
          + lienFleche(t.premiumLien, `${SITE_URL}/plus`, '12px 0 0'),
        )
        + signature(),
        42,
      ),
    }),
  };
}

/**
 * Confirmation de la liste d'attente (pré-lancement). La page promet : « Votre
 * adresse ne sert qu'à vous prévenir de l'ouverture ». Ce mail le confirme,
 * et propose de suivre NFI REPORT en attendant. Aucun lien pour quitter la liste :
 * une fois inscrit, c'est fait (décision du propriétaire, 23/11/2026).
 * `whatsappUrl` : lien de la chaîne WhatsApp NFI REPORT (bloc masqué si absent).
 */
export function waitlistConfirmationEmail({ whatsappUrl }: { whatsappUrl?: string } = {}): { subject: string; html: string } {
  const t = TEXTES.waitlist_confirmation;
  // Même ordre que sur la page d'attente.
  const reseaux = ([
    ['facebook', defaultSocialLinks.facebook],
    ['instagram', defaultSocialLinks.instagram],
    ['youtube', defaultSocialLinks.youtube],
    ['tiktok', defaultSocialLinks.tiktok],
  ] as Array<[Reseau, string | undefined]>)
    .filter((r): r is [Reseau, string] => Boolean(r[1]))
    .map(([r, url]): [Reseau, string] => [r, url.split('?')[0] ?? url]);
  const partage = `https://wa.me/?text=${encodeURIComponent(t.partageMessage)}`;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      liens: [['nfireport.com', SITE_URL], ['Confidentialité', `${SITE_URL}/confidentialite`]],
      corps: rangee(
        titre(t.titre)
        + paraHtml('Bonjour,', { marge: '22px 0 0' })
        + para(t.inscrit)
        + para(t.suite)
        + para(t.contacts, { role: 'doux', taille: 14.5, hauteur: 23 })
        + blanc(30)
        + panneauNoir(
          titrePanneau(t.attenteTitre)
          + paraPanneau(whatsappUrl ? t.attenteAvecChaine : t.attente)
          + (whatsappUrl ? blanc(18) + bouton(t.whatsapp, whatsappUrl, 'noir') : '')
          + rangeeReseaux(reseaux),
        )
        + para(t.partage, { marge: '28px 0 0' })
        + lienFleche(t.partageLien, partage)
        + signature(),
        42,
      ),
    }),
  };
}

// ─── Contact ─────────────────────────────────────────────────────────────────

export function contactConfirmationEmail(name: string): { subject: string; html: string } {
  const t = TEXTES.contact_confirmation;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + para(t.recu)
        + para(t.complement)
        + blanc(28) + bouton(t.bouton, `${SITE_URL}/articles`)
        + signature(),
        42,
      ),
    }),
  };
}

export function contactNotificationEmail(name: string, email: string, subject: string, message: string): { subject: string; html: string } {
  const t = TEXTES.contact_notification;
  const mailto = `mailto:${encodeURIComponent(email).replace(/%40/g, '@')}?subject=${encodeURIComponent(`Re : ${subject}`)}`;
  return {
    subject: `Nouveau message de ${name} : ${subject}`,
    html: documentEdition({
      objet: `Nouveau message de ${name}`,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      liens: [['nfireport.com', SITE_URL]],
      corps: rangee(
        titre(t.titre)
        + blanc(22)
        + fiche([
          ['Nom', esc(name)],
          ['Adresse', `<a href="mailto:${esc(email)}" class="c-encre" style="color:#111111;text-decoration:underline;">${esc(email)}</a>`],
          ['Sujet', soude(esc(subject), 20)],
        ])
        + blanc(24)
        + citation(message.split('\n').map((l) => soude(esc(l))).join('<br>'))
        + blanc(28) + bouton(t.bouton, mailto),
        42,
      ),
    }),
  };
}

// ─── Premium ─────────────────────────────────────────────────────────────────

export function paymentConfirmationEmail({
  name,
  billingCycle,
  expiresAt,
  amount,
  reference,
  paidAt,
}: {
  name: string;
  billingCycle: string;
  expiresAt: string;
  amount: number;
  reference: string;
  paidAt: string;
}): { subject: string; html: string } {
  const t = TEXTES.payment_confirmation;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + para(t.valide)
        + blanc(22)
        + fiche([
          ['Formule', typo(formuleNfiPlus(billingCycle))],
          ['Montant payé', montantXof(amount)],
          ['Date du paiement', typo(dateFr(paidAt))],
          ['Accès jusqu’au', typo(dateFr(expiresAt))],
        ], ['Référence', `<span style="white-space:nowrap;">${esc(reference)}</span>`])
        + para(t.facture, { marge: '22px 0 0' })
        + intertitre(t.ouvreTitre)
        + listeNumerotee([
          // Pas de lien ici : le bouton du bas mène déjà aux articles.
          { titre: t.articlesTitre, texte: t.articles },
          { titre: t.newsletterTitre, texte: t.newsletter },
          { titre: t.simulateursTitre, texte: t.simulateurs, lien: [t.simulateursLien, `${SITE_URL}/simulateurs`] },
          { titre: t.coursTitre, texte: t.cours, lien: [t.coursLien, `${SITE_URL}/apprendre`] },
        ])
        + blanc(28) + bouton(t.bouton, `${SITE_URL}/articles`)
        + signature(t.salut, t.signataire),
        42,
      ),
    }),
  };
}

export function paymentRejectionEmail(name: string, reason?: string): { subject: string; html: string } {
  const t = TEXTES.payment_rejection;
  const motif = reason && reason.trim()
    ? blanc(22) + paraHtml(`<strong class="c-encre" style="font-weight:600;color:#111111;">Motif${NB}:</strong> ${soude(esc(reason.trim()))}`)
    : '';
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + para(t.echec)
        + motif
        + para(t.erreur, { marge: motif ? '22px 0 0' : '16px 0 0' })
        + blanc(28) + bouton(t.bouton, `${SITE_URL}/plus/tarifs`)
        + signature(),
        42,
      ),
    }),
  };
}

/**
 * Rappel avant la fin d'un accès NFI+ : 7 jours avant (accès de 3 mois et d'un
 * an), 3 jours avant, et le jour de la fin. Le jour de la fin, l'accès peut
 * déjà s'être terminé dans la nuit (fini) : le mail le dit au passé.
 */
export function subscriptionExpirationWarningEmail(
  name: string,
  expiresAt: string,
  jours: 7 | 3 | 0 = 7,
  billingCycle?: string,
  fini = false,
): { subject: string; html: string } {
  const t = TEXTES.subscription_expiration_warning;
  const objet = jours === 7 ? t.objet7 : jours === 3 ? t.objet3 : fini ? t.objet0Fini : t.objet0;
  const echeance = jours === 0
    ? paraHtml(`${typo(fini ? 'Votre accès NFI+ a pris fin aujourd’hui, à' : 'Votre accès NFI+ prend fin aujourd’hui, à')}${NB}<strong class="c-encre" style="color:#111111;">${heureFr(expiresAt)}</strong>.`)
    : paraHtml(`${typo('Votre accès NFI+ prend fin le')}${NB}<strong class="c-encre" style="color:#111111;">${typo(dateFr(expiresAt))}</strong>.`);
  return {
    subject: objet,
    html: documentEdition({
      objet,
      apercu: fini ? t.apercuFini : t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: fini ? t.raisonFini : t.raison,
      corps: rangee(
        titre(fini ? t.titreFini : t.titre)
        + bonjour(name)
        + echeance
        + (fini
          ? para(t.gratuit) + para(t.reprendre)
          : para(jours === 0 ? t.apresAujourdhui : t.apres) + para(t.prolonger))
        + blanc(28) + bouton(fini ? t.boutonFini : t.bouton, lienProlonger(billingCycle))
        + signature(),
        42,
      ),
    }),
  };
}

/** Rappel 3 jours après la fin d'un accès NFI+. */
export function subscriptionExpiredEmail(name: string, expiresAt: string, billingCycle?: string): { subject: string; html: string } {
  const t = TEXTES.subscription_expired;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + paraHtml(`${typo('Votre accès NFI+ a pris fin le')}${NB}<strong class="c-encre" style="color:#111111;">${typo(dateFr(expiresAt))}</strong>.`)
        + para(t.gratuit)
        + para(t.reprendre)
        + blanc(28) + bouton(t.bouton, lienProlonger(billingCycle))
        + signature(),
        42,
      ),
    }),
  };
}

export function adminPremiumGrantedEmail(name: string, startDate: string, endDate: string): { subject: string; html: string } {
  const t = TEXTES.admin_premium_granted;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(name)
        + para(t.active)
        + blanc(22)
        + fiche([
          ['Début', typo(dateFr(startDate))],
          ['Fin', typo(dateFr(endDate))],
        ])
        + para(t.acces, { marge: '22px 0 0' })
        + blanc(28) + bouton(t.bouton, `${SITE_URL}/compte`)
        + signature(),
        42,
      ),
    }),
  };
}

// ─── Facture certifiée ──────────────────────────────────────────────────────────

/**
 * Le mail qui porte la facture certifiée e-SECeF, déposée par l'équipe dans
 * l'admin (PDF joint). Le site ne fabrique aucune facture : le PDF joint est
 * celui d'e-SECeF, tel quel.
 */
export function invoiceEmail({
  customerName,
  amountXof,
  paidAt,
  billingCycle,
  reference,
  downloadUrl,
}: {
  customerName: string;
  amountXof: number;
  paidAt: string;
  billingCycle: string;
  reference: string;
  downloadUrl: string;
}): { subject: string; html: string } {
  const t = TEXTES.invoice;
  return {
    subject: t.objet,
    html: documentEdition({
      objet: t.objet,
      apercu: t.apercu,
      folio: [t.folio, FOLIO_SITE],
      raison: t.raison,
      corps: rangee(
        titre(t.titre)
        + bonjour(customerName)
        + para(t.intro)
        + blanc(24)
        + fiche([
          ['Formule', typo(formuleNfiPlus(billingCycle))],
          ['Montant payé', montantXof(amountXof)],
          ['Date du paiement', typo(dateFr(paidAt))],
        ], ['Référence', `<span style="white-space:nowrap;">${esc(reference)}</span>`])
        + blanc(28) + bouton(t.bouton, downloadUrl)
        + lienFleche(t.toutes, `${SITE_URL}/compte/factures`, '16px 0 0')
        + para(t.conservation, { role: 'doux', taille: 13.5, hauteur: 21, marge: '24px 0 0' })
        + signature(),
        42,
      ),
    }),
  };
}
