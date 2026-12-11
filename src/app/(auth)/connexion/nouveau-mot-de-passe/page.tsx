'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { paragrapheFr } from '@/lib/typographie-fr';
import { createBrowserSupabaseClient } from '@/lib/supabase-browser';
import { Eye, EyeOff, Lock, CheckCircle, XCircle } from 'lucide-react';
import { AuthLayout } from '@/components/AuthLayout';
import { chargementComplet } from '@/lib/chargement-complet';
import { erreurMotDePasse, MOT_DE_PASSE_MAX } from '@/lib/mot-de-passe';
import { Soudure } from '@/components/Soudure';

/**
 * Page de definition d'un nouveau mot de passe apres un lien recu par courriel.
 *
 * Elle vit sous /connexion, et c'est le point important : le mode pre-lancement
 * ferme tout le site sauf /connexion, /auth, /admin et les pages legales. Le lien
 * de reinitialisation pointait auparavant vers /compte, une page fermee : le
 * proprietaire du site ne pouvait donc pas reprendre la main sur son propre
 * compte s'il oubliait son mot de passe, et cela restait vrai tant que le site
 * n'etait pas ouvert au public.
 */

// La règle commune du mot de passe (src/lib/mot-de-passe.ts) : 8 caractères
// au moins, sans autre exigence, et pas un mot de passe trop courant.

export default function NouveauMotDePassePage() {
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<{ type: 'succes' | 'erreur'; texte: string } | null>(null);
  const [sessionPrete, setSessionPrete] = useState<boolean | null>(null);
  const minuteurRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Le lien recu par courriel ouvre une session temporaire. Sans elle, le
  // changement de mot de passe echouerait sans que l'on comprenne pourquoi :
  // autant le dire tout de suite et proposer de redemander un lien.
  useEffect(() => {
    let annule = false;
    const client = createBrowserSupabaseClient();
    if (!client) { setSessionPrete(false); return; }

    const { data: ecoute } = client.auth.onAuthStateChange((_evenement, session) => {
      if (!annule && session) setSessionPrete(true);
    });

    client.auth.getSession().then(({ data }) => {
      if (annule) return;
      if (data.session) { setSessionPrete(true); return; }
      // Pas encore de session : le jeton du lien arrive dans l'adresse et met un
      // instant a etre traite. Conclure tout de suite ferait clignoter un
      // avertissement faux sur une connexion lente, et celle de la direction coupe
      // regulierement. On laisse deux secondes avant de trancher.
      const minuteur = setTimeout(() => {
        if (annule) return;
        client.auth.getSession().then(({ data: seconde }) => {
          if (!annule) setSessionPrete(Boolean(seconde.session));
        });
      }, 2000);
      minuteurRef.current = minuteur;
    });

    return () => {
      annule = true;
      ecoute.subscription.unsubscribe();
      if (minuteurRef.current) clearTimeout(minuteurRef.current);
    };
  }, []);

  const erreurRegle = motDePasse ? erreurMotDePasse(motDePasse) : null;
  const identiques = confirmation.length > 0 && motDePasse === confirmation;
  const envoyable = Boolean(motDePasse) && !erreurRegle && identiques && !enCours && sessionPrete !== false;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!envoyable) return;
    setEnCours(true);
    try {
      const client = createBrowserSupabaseClient();
      if (!client) throw new Error('indisponible');
      const { error } = await client.auth.updateUser({ password: motDePasse });
      if (error) {
        setMessage({ type: 'erreur', texte: traduire(error.message) });
      } else {
        setMessage({ type: 'succes', texte: 'Mot de passe enregistré. Redirection en cours.' });
        // L'alerte « mot de passe changé », comme depuis « Mon compte » : c'est
        // ainsi qu'on découvre qu'un compte a été pris.
        fetch('/api/user/alerte-mot-de-passe', { method: 'POST' }).catch(() => {});
        // L'administrateur retrouve son cockpit, un lecteur son compte (le
        // cockpit lui est fermé). Sans réponse du profil : le compte.
        let destination = '/compte';
        try {
          const profil = await fetch('/api/user/profile', { cache: 'no-store' });
          if (profil.ok && ((await profil.json()) as { role?: string }).role === 'admin') destination = '/admin';
        } catch {
          // Réseau coupé : le compte, ouvert à tous les rôles.
        }
        setTimeout(() => chargementComplet(destination, { remplacer: true }), 1200);
      }
    } catch {
      setMessage({
        type: 'erreur',
        texte: 'La connexion a échoué. Vérifiez votre réseau puis réessayez\u00a0: rien n’a été modifié.',
      });
    } finally {
      setEnCours(false);
    }
  }

  return (
    <AuthLayout>
      <div className="bg-white rounded-2xl shadow-[0_4px_40px_-12px_rgba(0,0,0,0.08)] p-6 min-[360px]:p-8 sm:p-12">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold mb-3">Nouveau mot de passe</h1>
          <p className="text-gray-500 text-sm">Il remplacera l’ancien.</p>
        </div>

        {sessionPrete === false && (
          <div role="alert" className="bg-gray-50 border border-black/10 text-[#111] text-sm px-4 py-3 rounded-lg mb-6">
            <p>{paragrapheFr('Ce lien n’est plus valable. Les liens de réinitialisation expirent au bout d’une heure.', 24)}</p>
            <p className="mt-1">
              <Link href="/connexion" className="underline font-medium">{'Demander un nouveau\u00a0lien'}</Link>.
            </p>
          </div>
        )}

        {message && (
          <div
            role="alert"
            className={`text-sm px-4 py-3 rounded-lg mb-6 flex items-start gap-2 ${
              message.type === 'succes'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-100 text-red-600'
            }`}
          >
            {message.type === 'succes' ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <XCircle className="w-4 h-4 mt-0.5 shrink-0" />}
            {message.texte}
          </div>
        )}

        <form onSubmit={envoyer} className="space-y-6">
          <div>
            <label htmlFor="nouveau" className="block text-sm font-medium mb-2.5">Nouveau mot de passe</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                id="nouveau"
                type={visible ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={motDePasse}
                disabled={sessionPrete === false}
                onChange={(e) => setMotDePasse(e.target.value.slice(0, MOT_DE_PASSE_MAX))}
                className="w-full border border-black/8 rounded-xl pl-12 pr-12 py-3.5 bg-background focus:outline-hidden focus:border-gold/30 focus:ring-2 focus:ring-gold/10 transition-all text-base"
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:text-gray-600"
                aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {visible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            <p className={`mt-2 text-[12px] text-pretty ${erreurRegle ? 'text-red-600' : 'text-gray-500'}`}>
              {erreurRegle ?? '8\u00a0caractères au moins, rien d’autre.'}
            </p>
          </div>

          <div>
            <label htmlFor="confirmation" className="block text-sm font-medium mb-2.5">Confirmer le mot de passe</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                id="confirmation"
                type={visible ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmation}
                disabled={sessionPrete === false}
                onChange={(e) => setConfirmation(e.target.value.slice(0, MOT_DE_PASSE_MAX))}
                className="w-full border border-black/8 rounded-xl pl-12 pr-4 py-3.5 bg-background focus:outline-hidden focus:border-gold/30 focus:ring-2 focus:ring-gold/10 transition-all text-base"
              />
            </div>
            {confirmation.length > 0 && !identiques && (
              <p className="mt-2 text-[12px] text-red-600">Les deux saisies ne sont pas identiques.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={!envoyable}
            className="w-full bg-[#111] text-white px-4 py-3.5 rounded-xl hover:bg-[#222] transition-all duration-200 disabled:opacity-50 text-[15px] font-medium active:scale-[0.98]"
          >
            {enCours ? 'Enregistrement…' : <Soudure texte={'Enregistrer le\u00a0nouveau\u00a0mot\u00a0de\u00a0passe'} />}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-gray-500">
          <Link href="/connexion" className="-my-[5px] inline-block py-[5px] hover:text-gold transition-colors">Revenir à la connexion</Link>
        </p>
      </div>
    </AuthLayout>
  );
}

/** Les messages de Supabase arrivent en anglais : personne ici ne doit lire de l'anglais. */
function traduire(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('should be different')) return 'Le nouveau mot de passe doit être différent de l’ancien.';
  if (m.includes('at least')) return 'Le mot de passe est trop court.';
  if (m.includes('expired') || m.includes('invalid')) {
    return 'Ce lien n’est plus valable. Demandez-en un nouveau depuis la page de connexion.';
  }
  if (m.includes('rate limit') || m.includes('too many')) {
    return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
  }
  return 'Le mot de passe n’a pas pu être enregistré. Réessayez dans un instant.';
}
