import { describe, expect, it } from 'vitest';
import {
  COORDONNEES_PAR_DEFAUT,
  lienDAppel,
  lignesHoraires,
  lireCoordonnees,
  natureDeLIntitule,
} from '@/app/contact/coordonnees';
import { ECHEC_ENVOI, messageDErreurEnvoi, TROP_DE_MESSAGES } from '@/app/contact/erreur-envoi';

describe('Contact : chaque coordonnée lue par son intitulé, plus par son rang', () => {
  it('reconnaît les intitulés du Cockpit, accents et majuscules compris', () => {
    expect(natureDeLIntitule('Adresse')).toBe('adresse');
    expect(natureDeLIntitule('Email')).toBe('email');
    expect(natureDeLIntitule('E-mail')).toBe('email');
    expect(natureDeLIntitule('Adresse e-mail')).toBe('email');
    expect(natureDeLIntitule('Courriel')).toBe('email');
    expect(natureDeLIntitule('Téléphone')).toBe('telephone');
    expect(natureDeLIntitule('TÉL.')).toBe('telephone');
    expect(natureDeLIntitule('Horaires')).toBe('horaires');
    expect(natureDeLIntitule('Siège')).toBe('adresse');
    expect(natureDeLIntitule('Réseaux sociaux')).toBeNull();
  });

  it('sections réordonnées dans le Cockpit : le numéro ne passe plus dans le lien du courriel', () => {
    const lues = lireCoordonnees([
      { heading: 'Téléphone', text: '+227 90 00 00 00', display_order: 1 },
      { heading: 'Adresse', text: 'Quartier Plateau\nNiamey', display_order: 2 },
      { heading: 'Email', text: 'redaction@nfireport.com', display_order: 3 },
    ]);
    expect(lues.email).toBe('redaction@nfireport.com');
    expect(lues.telephone).toBe('+227 90 00 00 00');
    expect(lues.adresse).toBe('Quartier Plateau\nNiamey');
  });

  it('une section supprimée ne décale plus les autres', () => {
    const lues = lireCoordonnees([
      { heading: 'Email', text: 'redaction@nfireport.com', display_order: 2 },
      { heading: 'Téléphone', text: '+227 90 00 00 00', display_order: 3 },
    ]);
    expect(lues.adresse).toBe(COORDONNEES_PAR_DEFAUT.adresse);
    expect(lues.email).toBe('redaction@nfireport.com');
    expect(lues.telephone).toBe('+227 90 00 00 00');
  });

  it('un texte qui ne ressemble pas à son intitulé est écarté, la coordonnée du code reste', () => {
    const lues = lireCoordonnees([
      { heading: 'Email', text: '+227 90 00 00 00', display_order: 1 },
      { heading: 'Téléphone', text: 'contact@nfireport.com', display_order: 2 },
      { heading: 'Adresse', text: '   ', display_order: 3 },
    ]);
    expect(lues).toEqual(COORDONNEES_PAR_DEFAUT);
  });

  it('aucun horaire écrit dans le code : sans section « Horaires », aucun bloc', () => {
    expect(COORDONNEES_PAR_DEFAUT.horaires).toBe('');
    expect(lireCoordonnees([]).horaires).toBe('');
    expect(lignesHoraires('')).toEqual([]);
    expect(lignesHoraires(lireCoordonnees([{ heading: 'Horaires', text: 'Du lundi au vendredi : 8 h 30 à 17 h' }]).horaires)).toEqual([
      { jour: 'Du lundi au vendredi', horaire: '8 h 30 à 17 h' },
    ]);
  });

  it('un horaire « 8:30 » reste entier : seul le premier deux-points sépare le jour', () => {
    expect(lignesHoraires('Samedi : 8:30 à 12:00 | Dimanche : fermé')).toEqual([
      { jour: 'Samedi', horaire: '8:30 à 12:00' },
      { jour: 'Dimanche', horaire: 'fermé' },
    ]);
  });

  it('le lien d’appel ne garde que les chiffres et le « + »', () => {
    expect(lienDAppel('+227 91 70 71 94')).toBe('tel:+22791707194');
    expect(lienDAppel('+227\u00a091\u00a070\u00a071\u00a094')).toBe('tel:+22791707194');
  });
});

describe('Contact : le message d’un envoi refusé est une phrase claire', () => {
  it('relaie les refus que la route explique (champ à corriger, message non transmis)', () => {
    expect(messageDErreurEnvoi(400, { error: 'Indiquez votre nom (au moins 2 caractères).' })).toBe(
      'Indiquez votre nom (au moins 2 caractères).',
    );
    expect(messageDErreurEnvoi(503, { error: 'Votre message n’a pas pu être transmis.' })).toBe('Votre message n’a pas pu être transmis.');
  });

  it('trop d’envois : une phrase à l’impératif, sans « Veuillez »', () => {
    const phrase = messageDErreurEnvoi(429, { error: 'Trop de messages envoyés. Veuillez réessayer dans une heure.' });
    expect(phrase).toBe(TROP_DE_MESSAGES);
    expect(phrase).not.toMatch(/veuillez/i);
  });

  it('jamais un message technique : « Erreur serveur » ou une réponse sans corps donnent la phrase générale', () => {
    expect(messageDErreurEnvoi(500, { error: 'Erreur serveur' })).toBe(ECHEC_ENVOI);
    expect(messageDErreurEnvoi(502, null)).toBe(ECHEC_ENVOI);
    expect(messageDErreurEnvoi(400, { error: '' })).toBe(ECHEC_ENVOI);
    expect(ECHEC_ENVOI).not.toMatch(/veuillez/i);
  });
});
