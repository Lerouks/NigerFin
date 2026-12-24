'use client';

import { Fragment, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Turnstile, turnstileActif } from '@/components/securite/Turnstile';
import styles from './attente.module.css';

type Status = 'idle' | 'loading' | 'success' | 'error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function WaitlistForm() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  // Une phrase par case : une ligne ne se coupe qu'entre deux phrases, reliées
  // par une virgule, pour qu'aucune ligne ne finisse par un point (05/12/2026).
  const [message, setMessage] = useState<string[]>([]);
  // L'adresse était déjà sur la liste : rien n'a été envoyé, on le dit.
  const [dejaInscrite, setDejaInscrite] = useState(false);
  // Turnstile, le contrôle anti-robots, quand il est en service (invisible le plus souvent).
  const [jeton, setJeton] = useState<string | null>(null);
  const [tour, setTour] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'loading') return;

    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setStatus('error');
      setMessage(['Entrez une adresse e-mail valide']);
      return;
    }

    // Envoyé avant la fin du contrôle anti-robots : il suffit d'attendre une seconde.
    if (turnstileActif && !jeton) {
      setStatus('error');
      setMessage(['La vérification anti-robots n’est pas encore prête,', 'patientez une seconde, puis réessayez']);
      return;
    }

    setStatus('loading');
    setMessage([]);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value, ...(jeton ? { captchaToken: jeton } : {}) }),
      });
      setTour((t) => t + 1);
      if (res.ok) {
        const corps = (await res.json().catch(() => null)) as
          | { isNew?: unknown; reactivated?: unknown }
          | null;
        setDejaInscrite(corps?.isNew === false && corps?.reactivated === false);
        setStatus('success');
      } else if (res.status === 429) {
        setStatus('error');
        setMessage(['Trop de tentatives,', 'réessayez dans un moment']);
      } else if (res.status === 400 && ((await res.json().catch(() => null)) as { code?: unknown } | null)?.code === 'captcha') {
        setStatus('error');
        setMessage(['La vérification anti-robots a échoué,', 'rechargez la page, puis réessayez']);
      } else {
        setStatus('error');
        setMessage(['Un souci est survenu,', 'réessayez dans un instant']);
      }
    } catch {
      setStatus('error');
      setMessage(['Vérifiez votre connexion et réessayez']);
    }
  }

  if (status === 'success') {
    // Une phrase par bloc : chacune reste entière (maquette A du 05/12/2026).
    return (
      <p className={styles.merci} role="status" aria-live="polite">
        <span className={styles.phrase}>
          {dejaInscrite ? 'Cette adresse est déjà inscrite,' : 'C’est noté,'}
        </span>{' '}
        <span className={styles.phrase}>on vous préviendra de l’ouverture</span>
      </p>
    );
  }

  return (
    <form className={styles.inscription} onSubmit={handleSubmit} noValidate>
      <label htmlFor="waitlist-email" className="sr-only">
        Votre adresse e-mail
      </label>
      {/* Un seul cadre : le champ et le bouton blanc côte à côte, sur tous les écrans. */}
      <div className={styles.champ}>
        <input
          id="waitlist-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          placeholder="Votre adresse e-mail"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === 'error') setStatus('idle');
          }}
          disabled={status === 'loading'}
          aria-invalid={status === 'error'}
          aria-describedby="waitlist-erreur"
        />
        <button type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Envoi…</span>
            </>
          ) : (
            'Me prévenir'
          )}
        </button>
      </div>

      <p id="waitlist-erreur" className={styles.erreur} aria-live="polite" role={status === 'error' ? 'alert' : undefined}>
        {status === 'error' &&
          message.map((phrase, i) => (
            <Fragment key={phrase}>
              {i > 0 && ' '}
              <span className={styles.phrase}>{phrase}</span>
            </Fragment>
          ))}
      </p>
      <div className={styles.robot}>
        <Turnstile onJeton={setJeton} tour={tour} action="liste-attente" />
      </div>
    </form>
  );
}
