'use client';

import { useState, useEffect, useRef } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { isNewsletterSubscribed, markNewsletterSubscribed } from '@/lib/newsletter/appareil';
import { PHRASE_NEWSLETTER } from '@/lib/newsletter/phrases';
import { TitreNewsletter } from '@/components/newsletter/TitreNewsletter';
import { useAdresseDuCompte } from '@/components/newsletter/regles-affichage';
import { useToast } from '@/components/Toast';
import { Turnstile } from '@/components/securite/Turnstile';
import {
  estUnEchec,
  inscrire,
  MESSAGE_ADRESSE_DEJA_INSCRITE,
  MESSAGE_INSCRIPTION_CONFIRMEE,
  MESSAGES_ECHEC,
} from '@/lib/newsletter/inscription';
import { paragrapheFr } from '@/lib/typographie-fr';

/**
 * Ce que le bloc affiche à la place du formulaire :
 * - 'ici' : le compte connecté, ou cet appareil, est déjà inscrit ;
 * - 'adresse' : l'adresse tapée l'était déjà (rien n'a été envoyé) ;
 * - 'confirmee' : l'adresse vient d'être inscrite.
 */
type Etat = 'formulaire' | 'ici' | 'adresse' | 'confirmee';

/**
 * Le message qui confirme l'inscription : il nomme la newsletter comme ses
 * mails, « Le Relevé NFI » (nom du 19/12/2026), d'un seul tenant.
 */
export const MERCI_INSCRIPTION = 'Merci, vous êtes inscrit au\u00a0Relevé\u00a0NFI.';

export function NewsletterForm({
  phrase = true,
  mention = true,
  niveauTitre = 3,
}: {
  /** La phrase qui présente la newsletter ; la page Newsletter l'a déjà en tête de page. */
  phrase?: boolean;
  /**
   * « Gratuit. Désinscription à tout moment. » sous le formulaire ; la page
   * Newsletter le dit déjà dans « Ce que vous recevez » (point « Gratuite »).
   */
  mention?: boolean;
  /**
   * Niveau du titre du bloc : h3 sous le h2 « Newsletter » de l'accueil, h2 sur
   * la page Newsletter, où il suit directement le H1 (jamais de niveau sauté).
   */
  niveauTitre?: 2 | 3;
}) {
  const { profile, isLoading, apercu } = useAuth();
  const { show } = useToast();
  const [email, setEmail] = useState('');
  const [jeton, setJeton] = useState<string | null>(null);
  const [tour, setTour] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [inscritIci, setInscritIci] = useState(false);
  const [etat, setEtat] = useState<Etat>('formulaire');
  // Un appareil partagé ne doit pas empêcher une deuxième personne de s'inscrire.
  const [autreAdresse, setAutreAdresse] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const Titre = niveauTitre === 2 ? 'h2' : 'h3';
  // Un lecteur connecté pas encore inscrit trouve l'adresse de son compte dans
  // le champ : un clic sur « S'inscrire » suffit (07/12/2026).
  const adresseCompte = useAdresseDuCompte();

  useEffect(() => {
    if (adresseCompte && !autreAdresse) setEmail((actuel) => actuel || adresseCompte);
  }, [adresseCompte, autreAdresse]);

  // Déjà inscrit ici : cet appareil (localStorage) ou le compte connecté, d'après
  // l'abonnement réel (07/12/2026). Un abonné payant qui s'est désabonné voit
  // de nouveau le formulaire : avant, son rôle suffisait à dire « déjà inscrit ».
  useEffect(() => {
    if (isNewsletterSubscribed()) setInscritIci(true);
  }, []);

  useEffect(() => {
    if (!isLoading && profile?.newsletter_subscribed) {
      setInscritIci(true);
    }
  }, [isLoading, profile]);

  // En aperçu, l'inscription du lecteur simulé, pas celle de l'appareil de l'administration.
  const inscrit = apercu ? profile?.newsletter_subscribed === true : inscritIci;
  const affichage: Etat = etat === 'formulaire' && inscrit && !autreAdresse ? 'ici' : etat;

  const inscrireUneAutreAdresse = () => {
    setAutreAdresse(true);
    setEtat('formulaire');
    setEmail('');
    setErreur(null);
    requestAnimationFrame(() => champ.current?.focus());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !email.trim()) return;

    setLoading(true);
    setErreur(null);
    const issue = apercu ? 'inscrit' : await inscrire(email, 'form_home', jeton, adresseCompte);
    setTour((t) => t + 1);
    setLoading(false);

    if (estUnEchec(issue)) {
      // L'adresse reste dans le champ : on la corrige au lieu de tout retaper.
      setErreur(MESSAGES_ECHEC[issue]);
      return;
    }

    if (!apercu) markNewsletterSubscribed();
    if (issue === 'deja-inscrit') {
      setEtat('adresse');
    } else {
      setEtat('confirmee');
      show(paragrapheFr(MERCI_INSCRIPTION), 'success');
    }
  };

  const confirmation = (texte: string, autre: boolean) => (
    <div className="flex flex-col items-center gap-2 bg-white/10 rounded-lg px-5 py-4" role="status" aria-live="polite">
      <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
        <Check className="w-4 h-4 text-emerald-400" />
      </div>
      <div className="min-w-0">
        <p className="text-[14px] text-white/80 text-balance">{paragrapheFr(texte, 24)}</p>
        {autre && (
          <button
            type="button"
            onClick={inscrireUneAutreAdresse}
            className="-my-2 inline-flex min-h-[44px] items-center text-balance text-[13px] text-white/55 underline underline-offset-2 hover:text-white/80 transition-colors"
          >
            {paragrapheFr('Inscrire une autre adresse', 18)}
          </button>
        )}
      </div>
    </div>
  );

  return (
    // Tout au centre, sur tous les écrans, comme la fenêtre des articles (le propriétaire,
    // 07/12/2026 : sur téléphone, plus rien de collé à gauche).
    <div id="newsletter" className="relative overflow-hidden rounded-xl bg-[#111] p-6 min-[375px]:p-8 md:p-10 scroll-mt-[180px] text-center">
      {/* La taille suit la largeur du bloc (26 px au plus) : « la finance du Niger
          à Wall Street » tient toujours sur une ligne. Au-dessus, seul sur sa ligne, le
          nom de la newsletter, celui de ses mails (23/12/2026). */}
      <div className="@container mb-2">
        <Titre className="text-[length:min(26px,6.2cqw)] text-white leading-tight font-semibold">
          <TitreNewsletter avecNom />
        </Titre>
      </div>
      {/* La phrase de la page Newsletter et de la fenêtre des articles : une seule promesse (07/12/2026). */}
      {phrase ? (
        <p className="text-[14px] text-white/45 mb-7 max-w-md mx-auto">{paragrapheFr(PHRASE_NEWSLETTER, 24)}</p>
      ) : (
        <div className="mb-5" />
      )}

      {affichage === 'ici' ? (
        confirmation('Vous êtes déjà inscrit à la newsletter.', true)
      ) : affichage === 'adresse' ? (
        confirmation(MESSAGE_ADRESSE_DEJA_INSCRITE, true)
      ) : affichage === 'confirmee' ? (
        confirmation(MESSAGE_INSCRIPTION_CONFIRMEE, false)
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              ref={champ}
              id="newsletter-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (erreur) setErreur(null);
              }}
              placeholder="Votre adresse e-mail"
              aria-label="Adresse e-mail pour la newsletter"
              aria-invalid={erreur !== null}
              aria-describedby={erreur ? 'newsletter-erreur' : undefined}
              autoComplete="email"
              className="flex-1 px-4 py-3 rounded-lg bg-white/8 border border-white/8 text-white placeholder:text-white/30 focus:outline-hidden focus:border-white/20 transition-all text-[16px]"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-white text-black px-6 py-3 rounded-lg hover:bg-white/90 transition-all duration-200 flex items-center justify-center gap-2 text-[14px] shrink-0 disabled:opacity-50 active:scale-[0.97] font-medium"
            >
              {loading ? 'Envoi…' : 'S’inscrire'}
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            </button>
          </div>
          {erreur && (
            <p id="newsletter-erreur" role="alert" className="mt-3 text-[13px] text-red-400 text-balance">
              {paragrapheFr(erreur, 24)}
            </p>
          )}
          <Turnstile onJeton={setJeton} tour={tour} action="newsletter-accueil" />
        </form>
      )}
      {mention ? <p className="text-[12px] text-white/55 mt-4">Gratuit. Désinscription à tout moment.</p> : null}
    </div>
  );
}
