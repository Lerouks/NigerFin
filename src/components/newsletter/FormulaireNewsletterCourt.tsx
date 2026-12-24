'use client';

import { useEffect, useState } from 'react';
import { Turnstile } from '@/components/securite/Turnstile';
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

/**
 * Champ d'adresse et bouton, pour les propositions de la newsletter faites sur
 * un article : sur une ligne dès que le bloc fait 300 px, sinon l'un sous
 * l'autre, pour que « Votre adresse email » ne soit jamais coupé. Le champ est
 * en 16 px : l'iPhone ne zoome pas quand on le touche. Un lecteur connecté
 * y trouve l'adresse de son compte : un clic suffit (07/12/2026).
 */
export function FormulaireNewsletterCourt({
  source,
  action,
  onFin,
}: {
  /** Origine de l'inscription, rangée avec l'adresse. */
  source: string;
  /** Nom de l'action pour le contrôle anti-robots. */
  action: string;
  /** Appelé une fois l'adresse inscrite (ou déjà inscrite). */
  onFin?: () => void;
}) {
  const [email, setEmail] = useState('');
  const [jeton, setJeton] = useState<string | null>(null);
  const [tour, setTour] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fin, setFin] = useState<string | null>(null);
  const adresseCompte = useAdresseDuCompte();

  // Préremplit le champ une fois la session lue, sans écraser ce qui a été tapé.
  useEffect(() => {
    if (adresseCompte) setEmail((actuel) => actuel || adresseCompte);
  }, [adresseCompte]);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (envoi || !email.trim()) return;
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
    setFin(issue === 'deja-inscrit' ? MESSAGE_ADRESSE_DEJA_INSCRITE : MESSAGE_INSCRIPTION_CONFIRMEE);
    onFin?.();
  };

  if (fin) {
    return (
      <p role="status" aria-live="polite" className="text-[15px] font-medium text-[#111]">
        {fin}
      </p>
    );
  }

  return (
    <form onSubmit={envoyer} className="@container">
      <div className="flex flex-col gap-2 @min-[17.5rem]:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (erreur) setErreur(null);
          }}
          placeholder="Votre adresse e-mail"
          aria-label="Adresse e-mail"
          aria-invalid={erreur !== null}
          required
          autoComplete="email"
          className="h-11 w-full min-w-0 flex-none rounded-lg border border-black/15 bg-white px-3.5 text-[16px] text-[#111] placeholder:text-gray-400 @max-[18.75rem]:px-3 focus:border-[#111] focus:outline-hidden @min-[17.5rem]:w-auto @min-[17.5rem]:flex-1"
        />
        <button
          type="submit"
          disabled={envoi}
          className="h-11 shrink-0 rounded-lg bg-[#111] px-4 text-[15px] @max-[18.75rem]:px-3 font-semibold text-white transition-colors hover:bg-black disabled:opacity-50"
        >
          {envoi ? 'Envoi…' : 'S’inscrire'}
        </button>
      </div>
      {erreur && (
        <p role="alert" className="mt-2 text-[13px] text-red-600">
          {paragrapheFr(erreur, 24)}
        </p>
      )}
      <Turnstile onJeton={setJeton} tour={tour} action={action} />
    </form>
  );
}
