import { describe, expect, it } from 'vitest';
import {
  libelleAcces,
  libelleAccesDuCompte,
  libelleAudience,
  libelleDuree,
  libelleMoyenPaiement,
  libelleOffre,
  libelleRole,
  libelleRubrique,
  libelleStatutArticle,
  libelleStatutMessage,
  libelleStatutNumero,
  libelleStatutPaiement,
} from '@/app/admin/lib/libelles-base';
import { ACTIONS_DU_JOURNAL, actionDuJournal, typeDuJournal } from '@/app/admin/lib/libelles-du-journal';
import { libelleSource } from '@/app/admin/audience/abonnes-newsletter/NewsletterSubscribersView';

/**
 * Lot admin-textes (A19) : l'admin et ses exports traduisent les codes de la
 * base pour l'œil, sans rien changer à ce qui est enregistré. Avant le
 * 23/12/2026 : « PREMIUM », « MARCHES », « premium · 1 mois », « verified ».
 */

describe('les valeurs de la base, en français', () => {
  it('l’offre payante s’appelle NFI+, jamais « premium »', () => {
    expect(libelleAcces('premium')).toBe('NFI+');
    expect(libelleAcces('free')).toBe('Gratuit');
    expect(libelleAcces(null)).toBe('Gratuit');
    expect(libelleOffre('premium')).toBe('NFI+');
    expect(libelleOffre('free')).toBe('Gratuit');
    expect(libelleRole('premium')).toBe('Membre NFI+');
    expect(libelleAudience('premium')).toBe('Membres NFI+');
    for (const libelle of [libelleAcces('premium'), libelleOffre('premium'), libelleRole('premium'), libelleAudience('premium')]) {
      expect(libelle).not.toMatch(/premium/i);
    }
  });

  it('les rubriques portent le nom du menu du site', () => {
    expect(libelleRubrique('marches')).toBe('Bourse');
    expect(libelleRubrique('outils')).toBe('Simulateurs');
    expect(libelleRubrique('economie')).toBe('Économie');
    expect(libelleRubrique('rubrique-inconnue')).toBe('rubrique-inconnue');
    expect(libelleRubrique(null)).toBe('');
  });

  it('les durées, statuts et rôles', () => {
    expect(libelleDuree('monthly')).toBe('1 mois');
    expect(libelleDuree('quarterly')).toBe('3 mois');
    expect(libelleDuree('yearly')).toBe('1 an');
    // Une durée inconnue n'est jamais présentée comme un mois.
    expect(libelleDuree('weekly')).toBe('weekly');
    expect(libelleDuree(null)).toBe('');
    expect(libelleStatutPaiement('verified')).toBe('Validé');
    expect(libelleStatutPaiement('pending')).toBe('En attente');
    expect(libelleStatutPaiement('rejected')).toBe('Rejeté');
    expect(libelleStatutPaiement('abandoned')).toBe('Abandonné');
    expect(libelleMoyenPaiement('ipaymoney')).toBe('iPayMoney');
    expect(libelleMoyenPaiement('toString')).toBe('toString');
    expect(libelleRole('reader')).toBe('Lecteur');
    expect(libelleRole('admin')).toBe('Admin');
    expect(libelleAccesDuCompte('active')).toBe('Actif');
    expect(libelleAccesDuCompte('expired')).toBe('Expiré');
    expect(libelleAccesDuCompte(null)).toBe('Aucun');
    expect(libelleStatutArticle('published')).toBe('Publié');
    expect(libelleStatutMessage('unread')).toBe('Non lu');
    expect(libelleStatutNumero('sending')).toBe('Envoi non terminé');
    expect(libelleAudience('all')).toBe('Tous les abonnés');
  });

  it('une valeur inconnue reste lisible au lieu de disparaître', () => {
    expect(libelleStatutPaiement('refunded')).toBe('refunded');
    expect(libelleRole('editor')).toBe('editor');
    expect(libelleStatutNumero('paused')).toBe('paused');
  });
});

describe('le journal d’audit', () => {
  it('nomme les actions du Relevé NFI et des commentaires sans jargon', () => {
    expect(actionDuJournal('jours_acces_retires').libelle).toBe('Jours retirés d’un accès NFI+');
    // L'action n'interdit que de commenter : le compte n'est pas bloqué.
    expect(actionDuJournal('block_user').libelle).toBe('Commentaires interdits');
    expect(actionDuJournal('unblock_user').libelle).toBe('Commentaires autorisés');
    expect(actionDuJournal('newsletter.send').libelle).toBe('Numéro du Relevé NFI envoyé');
    expect(typeDuJournal('newsletter_issues')).toBe('Numéro du Relevé NFI');
  });

  it('aucun libellé ne dit « newsletter », « premium » ni « bloqué »', () => {
    for (const { libelle } of Object.values(ACTIONS_DU_JOURNAL)) {
      expect(libelle).not.toMatch(/newsletter|premium|bloqu/i);
    }
  });
});

describe('les sources des abonnés au Relevé NFI (A29)', () => {
  it('la liste de lancement et les anciennes sources se lisent en français', () => {
    expect(libelleSource('prelaunch')).toBe('Liste de lancement');
    expect(libelleSource('form_home')).toBe('Bloc de l’accueil');
    expect(libelleSource('popup_scroll')).toBe('Fenêtre d’inscription');
    expect(libelleSource('magic_link')).toBe('Lien de connexion');
    expect(libelleSource('footer')).toBe('Pied de page');
  });

  it('une source absente est dite, jamais un tiret', () => {
    expect(libelleSource(null)).toBe('Non renseignée');
    expect(libelleSource('')).toBe('Non renseignée');
    expect(libelleSource('source_neuve')).toBe('source_neuve');
  });
});
