'use client';

import { useEffect, useState, type RefObject } from 'react';
import { Turnstile } from '@/components/securite/Turnstile';
import { useAuth } from '@/lib/auth-context';
import { markNewsletterSubscribed } from '@/lib/newsletter/appareil';
import {
  estUnEchec,
  inscrire,
  MESSAGE_ADRESSE_DEJA_INSCRITE,
  MESSAGE_INSCRIPTION_CONFIRMEE,
  MESSAGES_ECHEC,
} from '@/lib/newsletter/inscription';
import { paragrapheFr } from '@/lib/typographie-fr';
import { useAdresseDuCompte } from './regles-affichage';
import styles from './FenetreNewsletter.module.css';

/**
 * Le champ d'adresse et le bouton de la fenêtre du Relevé NFI, l'un sous l'autre.
 * Un lecteur connecté y trouve l'adresse de son compte : un clic suffit
 * (07/12/2026). L'adresse inscrite, la fenêtre reçoit le message à afficher.
 */
export function FormulaireNewsletterCourt({
  source,
  action,
  bouton,
  champ,
  onFin,
}: {
  /** Origine de l'inscription, rangée avec l'adresse. */
  source: string;
  /** Nom de l'action pour le contrôle anti-robots. */
  action: string;
  /** Le mot du bouton, réglé dans l'administration. */
  bouton: string;
  /** Le champ, pour y poser le focus à l'ouverture. */
  champ: RefObject<HTMLInputElement | null>;
  /** Appelé avec le message à montrer, une fois l'adresse inscrite (ou déjà inscrite). */
  onFin: (message: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [jeton, setJeton] = useState<string | null>(null);
  const [tour, setTour] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const adresseCompte = useAdresseDuCompte();
  const { apercu } = useAuth();

  // Préremplit le champ une fois la session lue, sans écraser ce qui a été tapé.
  useEffect(() => {
    if (adresseCompte) setEmail((actuel) => actuel || adresseCompte);
  }, [adresseCompte]);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (envoi || !email.trim()) return;
    // L'administration regarde le site comme un lecteur : elle voit le merci, rien n'est envoyé.
    if (apercu) return onFin(MESSAGE_INSCRIPTION_CONFIRMEE);
    setEnvoi(true);
    setErreur(null);
    const issue = await inscrire(email, source, jeton, adresseCompte);
    setTour((t) => t + 1);
    setEnvoi(false);
    if (estUnEchec(issue)) {
      // L'adresse reste dans le champ : on la corrige au lieu de tout retaper.
      setErreur(MESSAGES_ECHEC[issue]);
      return;
    }
    markNewsletterSubscribed();
    onFin(issue === 'deja-inscrit' ? MESSAGE_ADRESSE_DEJA_INSCRITE : MESSAGE_INSCRIPTION_CONFIRMEE);
  };

  return (
    <form onSubmit={envoyer}>
      <input
        ref={champ}
        type="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (erreur) setErreur(null);
        }}
        placeholder="Votre adresse e-mail"
        aria-label="Adresse e-mail"
        aria-invalid={erreur !== null}
        aria-describedby={erreur ? 'fenetre-article-erreur' : undefined}
        required
        autoComplete="email"
        enterKeyHint="send"
        className={styles.champ}
      />
      {erreur && (
        <p id="fenetre-article-erreur" role="alert" className={styles.erreur}>
          {paragrapheFr(erreur, 24)}
        </p>
      )}
      <button type="submit" disabled={envoi} className={styles.bouton}>
        {envoi ? 'Envoi…' : bouton}
      </button>
      <Turnstile onJeton={setJeton} tour={tour} action={action} />
    </form>
  );
}
