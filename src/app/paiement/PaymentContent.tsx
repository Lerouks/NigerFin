'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, ArrowLeft, CheckCircle, AlertCircle, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { createBrowserSupabaseClient } from '@/lib/supabase-browser';
import { estNonConfirme, phraseErreurAuth } from '@/lib/auth/messages';
import { safeNextPath } from '@/lib/validation';
import { dateFr } from '@/lib/compte';
import { souder } from '@/lib/soudure-lignes';
import { paragrapheFr } from '@/lib/typographie-fr';
import { FormulaireInscription } from '@/components/compte/FormulaireInscription';
import { EtapeCode } from '@/components/compte/EtapeCode';
import { PAS_PRET, Turnstile, turnstileActif } from '@/components/securite/Turnstile';
import { Soudure } from '@/components/Soudure';
import { DeuxTons, MoyensDePaiement, Phrases } from '@/components/nfi-plus/elements';
import { DUREES, dureeDe, prixFr, type Duree } from '@/components/nfi-plus/offre';
import { isValidBillingCycle, type BillingCycle } from '@/config/pricing';
import { isIPayFailed } from '@/lib/ipaymoney-statuts';
import { garderSuiteMotDePasse } from '@/lib/auth/suite-mot-de-passe';
import { messageEchecDemarrage, PAIEMENT_NON_DEMARRE } from './erreur-demarrage';

const JOUR = 86_400_000;

/** L'économie de l'année, rappelée à qui choisit une durée plus courte. */
const ECONOMIE_UN_AN = dureeDe('yearly').economie;

/**
 * La fin de l'accès payé maintenant, calculée comme la base le fera
 * (activer_paiement_confirme, migration 00037) : en mois de calendrier, depuis
 * la fin de l'accès en cours s'il est actif, sinon depuis maintenant.
 */
function finDuNouvelAcces(
  d: Duree,
  acces: { subscription_status?: string | null; subscription_end?: string | null } | null,
  maintenant: number,
): { fin: Date; prolonge: boolean } {
  const finEnCours = acces?.subscription_end ? new Date(acces.subscription_end).getTime() : NaN;
  const prolonge = acces?.subscription_status === 'active' && Number.isFinite(finEnCours) && finEnCours > maintenant;
  const fin = new Date(prolonge ? finEnCours : maintenant);
  fin.setUTCMonth(fin.getUTCMonth() + d.mois);
  return { fin, prolonge };
}

/** Le premier mail de rappel : 7 jours avant la fin pour 3 mois et un an, 3 jours avant pour un mois (src/lib/paiement/rappels.ts). */
function premierRappel(d: Duree, fin: Date): Date {
  return new Date(fin.getTime() - (d.mois >= 3 ? 7 : 3) * JOUR);
}

/** Le retour de la fenêtre iPay (/api/ipaymoney/callback), dit au lecteur. */
const RETOURS_DU_PAIEMENT = {
  annule: 'Le paiement a été interrompu. Vous pouvez réessayer.',
  echec: 'Le paiement n’a pas abouti. Vous pouvez réessayer.',
  erreur: 'Le retour du paiement n’a pas pu être vérifié. Ouvrez « Mon compte » pour voir l’état de votre accès, ou écrivez à contact@nfireport.com.',
} as const;
const retourDuPaiement = (cle: string | null): string =>
  cle === 'annule' || cle === 'echec' || cle === 'erreur' ? RETOURS_DU_PAIEMENT[cle] : '';

/**
 * La page de paiement, version P2 « La carte NFI+ » choisie par le propriétaire le
 * 07/12/2026 : une seule colonne ; la carte de membre, dont la date suit la
 * durée choisie ; le prix ; la durée ; le compte ; la case ; le bouton qui
 * porte le montant ; puis ce qui se passe après le paiement.
 */
export function PaymentContent() {
  const searchParams = useSearchParams();
  const { isSignedIn, isLoading, user, profile, signIn, signOut, renvoyerCode } = useAuth();

  const tierParam = searchParams.get('tier');
  const cycleParam = searchParams.get('cycle') || 'yearly';

  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    isValidBillingCycle(cycleParam) ? cycleParam : 'yearly'
  );
  // L'instant d'arrivée sur la page : il fixe les dates affichées.
  const [maintenant] = useState(() => Date.now());

  // Auth state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  // Compte pas encore confirmé : un nouveau code, tapé sur place.
  const [nonConfirme, setNonConfirme] = useState(false);
  const [etapeCode, setEtapeCode] = useState(false);
  // Turnstile, le contrôle anti-robots, quand il est en service.
  const [jeton, setJeton] = useState<string | null>(null);
  const [tour, setTour] = useState(0);

  // Forgot password
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Payment state
  const [paymentError, setPaymentError] = useState<string>(() => retourDuPaiement(searchParams.get('paiement')));
  const [ipaymoneyLoading, setIpaymoneyLoading] = useState(false);
  // Case obligatoire avant de payer (décision du 07/12/2026) : le lecteur
  // demande l'accès immédiat, qui ne s'annule plus une fois ouvert.
  const [accepteAccesImmediat, setAccepteAccesImmediat] = useState(false);

  // Une seule formule : « tier=premium » des anciens liens (mails de rappel), ou rien.
  if (tierParam !== null && tierParam !== 'premium') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-background px-5">
        <div className="text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-red-400" />
          {/* Le même mot que la route pour ce cas (« Cette formule n’existe pas »), au lieu de « Plan invalide ». */}
          <h1 className="mb-2 text-xl font-bold">Cette formule n’existe pas</h1>
          <p className="mb-6 text-gray-500">Choisissez une durée depuis la page des tarifs.</p>
          <Link href="/plus/tarifs" className="rounded-full bg-[#111] px-6 py-2.5 text-[14px] text-white transition-colors hover:bg-[#333]">
            Voir les tarifs
          </Link>
        </div>
      </div>
    );
  }

  const d = dureeDe(billingCycle);
  const { fin, prolonge } = finDuNouvelAcces(d, isSignedIn ? profile : null, maintenant);
  const finFr = dateFr(fin.toISOString());
  const rappelFr = dateFr(premierRappel(d, fin).toISOString());

  // Auth handlers. La création de compte passe par le formulaire commun du
  // site (FormulaireInscription), avec le code à 6 chiffres tapé ici : l'acheteur
  // ne quitte plus la page de paiement pour confirmer son adresse.
  const requete = searchParams.toString();
  const pageDuPaiement = safeNextPath(requete ? `/paiement?${requete}` : '/paiement');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setNonConfirme(false);
    if (turnstileActif && !jeton) { setAuthError(PAS_PRET); return; }
    setAuthLoading(true);
    const { error } = await signIn(email, password, jeton ?? undefined);
    setTour((t) => t + 1);
    if (error) {
      if (estNonConfirme(error)) setNonConfirme(true);
      setAuthError(phraseErreurAuth(error, 'Une erreur est survenue. Réessayez.'));
    }
    setAuthLoading(false);
  };

  const demanderCode = async () => {
    if (turnstileActif && !jeton) { setAuthError(PAS_PRET); return; }
    setAuthLoading(true);
    const { error } = await renvoyerCode(email, pageDuPaiement, jeton ?? undefined);
    setTour((t) => t + 1);
    setAuthLoading(false);
    if (error) { setAuthError(phraseErreurAuth(error)); return; }
    setAuthError('');
    setNonConfirme(false);
    setEtapeCode(true);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setAuthError('Indiquez votre adresse e-mail.'); return; }
    if (turnstileActif && !jeton) { setAuthError(PAS_PRET); return; }
    setAuthError('');
    setResetLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      // La même page que depuis la connexion : /connexion/nouveau-mot-de-passe,
      // puis retour ici, à la même durée.
      garderSuiteMotDePasse(pageDuPaiement);
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/connexion/nouveau-mot-de-passe`,
        ...(jeton ? { captchaToken: jeton } : {}),
      });
      if (error) setAuthError(phraseErreurAuth(error, 'L’envoi a échoué. Vérifiez votre adresse e-mail.'));
      else setResetSent(true);
    } catch {
      setAuthError('L’envoi a échoué. Vérifiez votre connexion, puis réessayez.');
    }
    setTour((t) => t + 1);
    setResetLoading(false);
  };

  // Payment handlers
  //
  // NB : le SDK iPay (checkout.js) n'attache ses handlers qu'au DOMContentLoaded
  // initial, sur les .ipaymoney-button déjà présents. Incompatible avec notre SPA
  // (script chargé après le load, bouton créé au clic) : le bouton n'était jamais
  // « armé ». On reproduit donc nous-mêmes la logique publique du SDK
  // (create_payment_token -> iframe -> postMessage), avec un contrôle total.

  /**
   * Ouvre IMMÉDIATEMENT un overlay plein écran avec un loader (retour visuel
   * instantané au clic), puis charge l'iframe iPay une fois le token prêt.
   * Retourne un contrôleur { loadPayment, close }.
   */
  const openIPayOverlay = () => {
    // Keyframes du spinner, injectées une seule fois.
    if (!document.getElementById('nfi-ipay-spin')) {
      const style = document.createElement('style');
      style.id = 'nfi-ipay-spin';
      style.textContent = '@keyframes nfi-ipay-spin{to{transform:rotate(360deg)}}';
      document.head.appendChild(style);
    }

    // L'élément d'où l'on vient (le bouton « Payer ») retrouve le focus à la fermeture.
    const actifAvant = document.activeElement;
    const origine = actifAvant instanceof HTMLElement && actifAvant !== document.body ? actifAvant : null;

    const overlay = document.createElement('div');
    overlay.className = 'ipaymoney-payment-page';
    // Une fenêtre annoncée comme telle, fermée par Échap, le focus sur « ✕ » :
    // avant le 23/12/2026, rien ne l'annonçait et le focus restait derrière le
    // voile.
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Paiement iPayMoney');
    overlay.style.cssText =
      'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:999999;display:flex;align-items:center;justify-content:center;';

    const loader = document.createElement('div');
    loader.style.cssText =
      'width:48px;height:48px;border:4px solid rgba(255,255,255,0.35);border-top-color:#fff;border-radius:9999px;animation:nfi-ipay-spin 0.8s linear infinite;';
    overlay.appendChild(loader);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Fermer');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText =
      'position:absolute;top:14px;right:16px;z-index:1000000;width:38px;height:38px;border-radius:9999px;border:0;background:rgba(255,255,255,0.92);color:#111;font-size:18px;line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.2);';
    overlay.appendChild(closeBtn);

    document.body.appendChild(overlay);
    closeBtn.focus();

    let onMessage: ((event: MessageEvent) => void) | null = null;
    // Échap ferme la fenêtre quand le focus est sur la page (le cadre d'iPay
    // garde ses propres touches).
    const onTouche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeBtn.click();
      }
    };
    document.addEventListener('keydown', onTouche);
    const cleanup = () => {
      if (onMessage) window.removeEventListener('message', onMessage);
      document.removeEventListener('keydown', onTouche);
      const ouvert = overlay.isConnected;
      try { overlay.remove(); } catch { /* déjà retiré */ }
      // Après le rendu qui réactive le bouton « Payer » : un bouton désactivé ne prend pas le focus.
      if (ouvert && origine?.isConnected) requestAnimationFrame(() => origine.focus());
    };
    closeBtn.onclick = () => { cleanup(); setIpaymoneyLoading(false); };

    return {
      close: cleanup,
      // Fermée par le lecteur pendant la préparation : la suite n'ouvre plus
      // rien et n'écoute plus rien. Avant le 23/12/2026, un écouteur resté
      // actif pouvait renvoyer vers l'ancienne demande.
      estOuvert: () => overlay.isConnected,
      loadPayment(token: string, redirectUrl: string) {
        if (!overlay.isConnected) return;
        const iframe = document.createElement('iframe');
        iframe.src = `https://i-pay.money/api/sdk/payment_pages?token=${encodeURIComponent(token)}`;
        iframe.setAttribute('allow', 'payment');
        iframe.style.cssText = 'border:0;width:100%;height:100%;display:none;';
        // Le loader reste visible tant que l'iframe n'a pas fini de charger.
        iframe.onload = () => {
          iframe.style.display = 'block';
          loader.style.display = 'none';
        };
        overlay.style.display = 'block';
        overlay.insertBefore(iframe, closeBtn);

        onMessage = (event: MessageEvent) => {
          // Sécurité : n'accepter que les messages émis par le domaine iPay.
          let host = '';
          try { host = new URL(event.origin).hostname; } catch { return; }
          if (host !== 'i-pay.money' && !host.endsWith('.i-pay.money')) return;

          const payload = event.data as {
            type?: string;
            other?: { status?: string; reference?: string; amount?: string | number };
          } | null;
          if (!payload || typeof payload !== 'object') return;

          if (payload.type === 'closeModal') {
            cleanup();
            setIpaymoneyLoading(false);
            return;
          }
          if (payload.type === 'payment.response') {
            const o = payload.other || {};
            if (isIPayFailed(o.status)) {
              cleanup();
              setIpaymoneyLoading(false);
              setPaymentError(RETOURS_DU_PAIEMENT.echec);
            } else {
              // Réussi ou encore en attente (Mobile Money à confirmer sur le
              // téléphone) : l'accès s'ouvre par le rappel du serveur d'iPay,
              // qui fait foi. La page de retour lit la demande et dit où elle en
              // est ; avant, un statut en attente affichait « n'a pas abouti ».
              window.location.replace(
                `${redirectUrl}&transactionId=${encodeURIComponent(o.reference || '')}&status=${encodeURIComponent(o.status || '')}&amount=${encodeURIComponent(String(o.amount ?? ''))}`,
              );
            }
          }
        };
        window.addEventListener('message', onMessage);
      },
    };
  };

  const handleIPayMoneyPayment = async () => {
    if (!accepteAccesImmediat) {
      setPaymentError('Cochez la case qui demande l’accès immédiat pour continuer.');
      return;
    }
    setPaymentError('');
    setIpaymoneyLoading(true);
    // Retour visuel instantané : l'overlay + loader s'affichent dès le clic,
    // pendant que l'on prépare le paiement en arrière-plan.
    const overlay = openIPayOverlay();
    try {
      // 1. Créer la demande de paiement côté serveur (montant canonique) et
      //    récupérer transactionId + URLs de retour.
      const res = await fetch('/api/ipaymoney/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier: 'premium', billingCycle, accepteAccesImmediat: true }),
      });
      // Une page d'erreur de l'hébergeur n'est pas du JSON : ce n'est pas une
      // panne du réseau du lecteur, la phrase générale lui est due.
      const data = (await res.json().catch(() => null)) as {
        error?: unknown;
        amount?: string;
        transactionId?: string;
        redirectUrl?: string;
      } | null;
      // Fenêtre fermée pendant la préparation : sa croix a déjà réactivé
      // « Payer ». Ne rien remettre ici, une nouvelle demande peut être partie.
      if (!overlay.estOuvert()) return;
      if (!res.ok || !data?.redirectUrl) {
        overlay.close();
        setPaymentError(messageEchecDemarrage(res.status, data));
        setIpaymoneyLoading(false);
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_IPAYMONEY_PUBLIC_KEY;
      if (!publicKey) {
        overlay.close();
        setPaymentError('Le paiement en ligne est momentanément indisponible. Réessayez plus tard, ou écrivez à contact@nfireport.com.');
        setIpaymoneyLoading(false);
        return;
      }
      // 'live' seulement si explicitement configuré, sinon 'sandbox' (sécurité).
      const ipayEnv =
        process.env.NEXT_PUBLIC_IPAYMONEY_ENV === 'live' ? 'live' : 'sandbox';

      // 2. Créer le token de paiement iPay (endpoint public du SDK ; la clé
      //    publique va dans le corps). 'environement' = orthographe VOULUE par iPay.
      const tokenRes = await fetch(
        'https://i-pay.money/api/sdk/payment_pages/create_payment_token',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key: publicKey,
            amount: data.amount,
            environement: ipayEnv,
            transaction_id: data.transactionId,
            parent_domaine: window.location.origin,
          }),
        },
      );
      const tokenData = (await tokenRes.json().catch(() => null)) as { token?: string } | null;
      // Fenêtre fermée pendant la préparation : sa croix a déjà réactivé
      // « Payer ». Ne rien remettre ici, une nouvelle demande peut être partie.
      if (!overlay.estOuvert()) return;
      if (!tokenRes.ok || !tokenData?.token) {
        overlay.close();
        setPaymentError(PAIEMENT_NON_DEMARRE);
        setIpaymoneyLoading(false);
        return;
      }

      // 3. Charger la page de paiement iPay dans l'overlay déjà ouvert.
      overlay.loadPayment(tokenData.token, data.redirectUrl);
    } catch {
      // Fenêtre déjà fermée par le lecteur : rien à lui dire.
      if (!overlay.estOuvert()) return;
      overlay.close();
      setPaymentError('La connexion a échoué. Vérifiez votre réseau, puis réessayez.');
      setIpaymoneyLoading(false);
    }
  };

  // La case tient au premier groupe de mots soudés : jamais seule en bout de ligne.
  const phrase1 = souder('Je demande l’ouverture immédiate de mon accès NFI+.', 32);
  const coupe1 = phrase1.indexOf(' ');
  const debut1 = coupe1 < 0 ? phrase1 : phrase1.slice(0, coupe1);
  const fin1 = coupe1 < 0 ? '' : phrase1.slice(coupe1);
  const phrase2 = souder('Une fois ouvert, il ne peut plus être annulé, sauf dans les cas prévus par les conditions générales.', 32);
  const coupe = phrase2.lastIndexOf('conditions');

  const etapes = [
    {
      quand: 'Aujourd’hui',
      quoi: prolonge
        ? 'Votre accès est prolongé dès que le paiement est confirmé. Un mail vous l’annonce.'
        : 'Votre accès s’ouvre dès que le paiement est confirmé. Un mail vous l’annonce.',
    },
    { quand: 'Ensuite', quoi: 'Votre facture certifiée vous est envoyée par mail.' },
    { quand: `Le ${rappelFr}`, quoi: 'Un mail vous propose de prolonger votre accès.' },
    { quand: `Le ${finFr}`, quoi: 'Votre accès prend fin, sauf si vous le prolongez. Aucun montant n’est prélevé ensuite.' },
  ];

  return (
    <main className="bg-background px-5 pb-20 pt-11 sm:pt-16">
      {/* Préconnexion à iPay : rabote le délai réseau (DNS + TLS) au clic « Payer ». */}
      <link rel="preconnect" href="https://i-pay.money" crossOrigin="anonymous" />
      <link rel="dns-prefetch" href="https://i-pay.money" />

      <div className="mx-auto max-w-[30rem] text-center">
        <h1 className="text-[clamp(1.5rem,8vw,1.75rem)] font-bold leading-[1.12] tracking-[-0.02em] text-[#111] sm:text-[2.5rem]">
          {/* Un membre qui prolonge a déjà tout d’ouvert (texte validé par le propriétaire le 10/12/2026). */}
          <DeuxTons haut="Une dernière étape," bas={prolonge ? 'et votre accès continue.' : 'et tout s’ouvre.'} />
        </h1>

        {/* La carte de membre, au cadre du téléphone des pages NFI+. */}
        <div
          className="mx-auto mt-10 aspect-[1.586] w-full max-w-[23rem] rounded-[1.4rem] p-[3px] shadow-[0_40px_80px_-28px_rgba(0,0,0,0.55),0_14px_30px_-12px_rgba(0,0,0,0.25)]"
          style={{ background: 'linear-gradient(135deg, #5a5a5a 0%, #1a1a1a 40%, #2a2a2a 100%)' }}
        >
          <div
            className="flex h-full w-full flex-col justify-between rounded-[1.25rem] px-6 py-5 text-left text-white"
            style={{ background: 'linear-gradient(150deg, #2b2b2b 0%, #111 55%, #1c1c1c 100%)' }}
          >
            <div className="flex items-start justify-between">
              <span className="font-[family-name:var(--font-playfair)] text-[17px] font-bold tracking-[0.01em]">NFI&nbsp;REPORT</span>
              <span className="text-[17px] font-bold">NFI+</span>
            </div>
            <div className="flex items-end justify-between gap-4 max-[319px]:gap-2">
              <div className="min-w-0">
                <p className="text-[12px] text-white/55">Accès ouvert jusqu’au</p>
                <p className="mt-1 whitespace-nowrap text-[20px] font-semibold max-[319px]:text-[17px] min-[380px]:text-[22px]">{finFr}</p>
              </div>
              <p className="whitespace-nowrap text-[15px] font-semibold text-white/70">{d.libelle}</p>
            </div>
          </div>
        </div>

        <p className="mt-9 whitespace-nowrap text-[2.5rem] font-bold leading-none tracking-[-0.025em] text-[#111]">{prixFr(d.prix)}</p>
        <p className="mt-3 text-[15px] text-gray-500">{souder('Vous payez une seule fois.')}</p>

        {/* Choix de la durée : trois segments, l'année au bout. */}
        <div className="mt-8 grid grid-cols-3 gap-1 rounded-full bg-black/[0.05] p-1" role="radiogroup" aria-label="Durée de l’accès">
          {DUREES.map((x) => {
            const choisie = x.cycle === billingCycle;
            return (
              <button
                key={x.cycle}
                type="button"
                role="radio"
                aria-checked={choisie}
                onClick={() => { setBillingCycle(x.cycle); setPaymentError(''); }}
                className={`flex h-11 items-center justify-center rounded-full text-[15px] font-semibold transition-colors ${
                  choisie ? 'bg-[#111] text-white shadow-sm' : 'text-gray-600 hover:text-[#111]'
                }`}
              >
                {x.libelle}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[14px] leading-[1.6] text-gray-500">
          <Phrases
            texte={d.economie ? `Soit ${prixFr(d.mensuel)} par mois. Vous économisez ${prixFr(d.economie)}.` : `En choisissant 1 an, vous économisez ${prixFr(ECONOMIE_UN_AN)}.`}
          />
        </p>

        {/* Le compte : connecté, ou la connexion et l'inscription sur place. */}
        <div className="mt-9">
          {isLoading ? (
            <div className="flex h-[74px] items-center justify-center rounded-xl border border-black/8 bg-white">
              <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          ) : isSignedIn ? (
            <div className="rounded-xl border border-black/8 bg-white px-4 py-4 text-center">
              <p className="text-[13px] text-gray-500">Connecté avec</p>
              <p className="mt-0.5 truncate text-[15px] font-medium text-[#111]">{user?.email}</p>
              <button
                type="button"
                onClick={() => { void signOut(); }}
                className="mt-2 text-[13px] font-semibold text-[#111] underline underline-offset-4"
              >
                Changer
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-black/8 bg-white px-5 py-6 text-left sm:px-6">
{etapeCode ? (
              /* Compte pas encore confirmé : le code, tapé ici */
              <EtapeCode
                email={email.trim()}
                suite={pageDuPaiement}
                titre={false}
                onConfirme={() => { setEtapeCode(false); fetch('/api/auth/bienvenue', { method: 'POST' }).catch(() => {}); }}
                onModifierAdresse={() => setEtapeCode(false)}
              />
            ) : resetSent ? (
              /* Reset email sent */
              <div className="text-center py-4">
                <div className="w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-6 h-6 text-emerald-500" />
                </div>
                <h3 className="text-lg font-bold mb-2">E-mail envoyé</h3>
                <p className="text-gray-500 text-sm mb-4">
                  Un lien de réinitialisation a été envoyé à <strong>{email}</strong>.
                </p>
                <button
                  onClick={() => { setResetSent(false); setForgotMode(false); }}
                  className="text-sm text-[#111] hover:underline font-medium"
                >
                  Retour à la connexion
                </button>
              </div>
            ) : forgotMode ? (
              /* Forgot password */
              <div>
                <button
                  onClick={() => { setForgotMode(false); setAuthError(''); }}
                  className="mx-auto mb-4 flex items-center gap-1 text-sm text-gray-500 transition-colors hover:text-black"
                >
                  <ArrowLeft className="w-3 h-3" /> Retour
                </button>
                <h3 className="mb-1 text-center text-lg font-bold">Mot de passe oublié</h3>
                <p className="mb-5 text-center text-[13px] text-gray-500 [text-wrap:balance]">
                  Entrez votre adresse e-mail pour recevoir un lien de réinitialisation.
                </p>
                {authError && (
                  <div role="alert" className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-center text-sm text-red-600">
                    {paragrapheFr(authError)}
                  </div>
                )}
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-black/8 rounded-xl pl-11 pr-4 py-3 bg-background focus:outline-hidden focus:border-[#8a8e95]/30 focus:ring-2 focus:ring-[#8a8e95]/10 transition-all text-base"
                      aria-label="Adresse e-mail" placeholder="votre@email.com"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full bg-[#111] text-white py-3 rounded-xl hover:bg-[#222] transition-all text-[14px] font-medium disabled:opacity-50"
                  >
                    {resetLoading ? 'Envoi…' : 'Envoyer le lien'}
                  </button>
                  <Turnstile onJeton={setJeton} tour={tour} action="mot-de-passe-oublie" />
                </form>
              </div>
            ) : (
              /* Login / Signup form */
              <div>
                <h3 className="mb-1 text-center text-lg font-bold">
                  {authMode === 'login' ? 'Connectez-vous' : 'Créez votre compte'}
                </h3>
                {/* Sous « Connectez-vous », une information plutôt que le titre redit
                    (« Connectez-vous pour continuer. », 23/12/2026) : l'accès payé s'ouvre
                    sur le compte connecté, comme le disent les mails de paiement. */}
                <p className="mb-5 text-center text-[13px] text-gray-500 [text-wrap:balance]">
                  {authMode === 'login'
                    ? souder('Votre accès NFI+ s’ouvrira sur ce compte.', 32)
                    : souder('Créez votre compte, puis tapez le code reçu par e-mail.', 32)}
                </p>

                {authMode === 'signup' ? (
                  <FormulaireInscription
                    variante="paiement"
                    suite={pageDuPaiement}
                    emailInitial={email}
                    onCompteExistant={(adresse) => {
                      setEmail(adresse);
                      setAuthMode('login');
                      setAuthError('Un compte existe déjà avec cette adresse. Connectez-vous.');
                    }}
                    onConnecte={() => setAuthError('')}
                  />
                ) : (
                <>
                {authError && (
                  <div role="alert" className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-center text-sm text-red-600 [text-wrap:balance]">
                    {paragrapheFr(authError)}
                    {nonConfirme && (
                      <button
                        type="button"
                        onClick={demanderCode}
                        disabled={authLoading}
                        className="mt-2 block font-semibold text-[#111] underline underline-offset-2 disabled:opacity-50"
                      >
                        Recevoir un code pour l’activer
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-black/8 rounded-xl pl-11 pr-4 py-3 bg-background focus:outline-hidden focus:border-[#8a8e95]/30 focus:ring-2 focus:ring-[#8a8e95]/10 transition-all text-base"
                      aria-label="Adresse e-mail" placeholder="Votre adresse e-mail"
                      autoComplete="email"
                    />
                  </div>

                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full border border-black/8 rounded-xl pl-11 pr-11 py-3 bg-background focus:outline-hidden focus:border-[#8a8e95]/30 focus:ring-2 focus:ring-[#8a8e95]/10 transition-all text-base"
                      aria-label="Mot de passe" placeholder="Mot de passe"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-500 hover:text-gray-600"
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <Turnstile onJeton={setJeton} tour={tour} action="connexion-paiement" />

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full bg-[#111] text-white py-3 rounded-xl hover:bg-[#222] transition-all text-[14px] font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Continuer'}
                  </button>
                </form>
                </>
                )}

                {authMode === 'login' && (
                  <button
                    onClick={() => { setForgotMode(true); setAuthError(''); }}
                    className="block w-full text-center text-[13px] text-gray-500 hover:text-gray-600 mt-2 -mb-1 py-1 transition-colors"
                  >
                    Mot de passe oublié ?
                  </button>
                )}

                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-black/6" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-white text-gray-500">ou</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setAuthMode(authMode === 'login' ? 'signup' : 'login');
                    setAuthError('');
                  }}
                  className="-my-1 w-full py-1 text-center text-[14px] text-gray-500"
                >
                  {authMode === 'login' ? (
                    <>Pas encore de compte ? <span className="text-[#111] font-semibold hover:underline">Créer&nbsp;un&nbsp;compte</span></>
                  ) : (
                    <>Déjà un compte ? <span className="text-[#111] font-semibold hover:underline">Se&nbsp;connecter</span></>
                  )}
                </button>
              </div>
            )}
            </div>
          )}
        </div>

        {/* La case, puis le bouton : actifs une fois le lecteur connecté. */}
        <div className={!isSignedIn ? 'pointer-events-none opacity-45' : undefined} aria-disabled={!isSignedIn || undefined}>
          {/* La case au milieu, comme tout le reste de la page (le propriétaire, 07/12/2026 : « arrête
              de tout centrer à gauche ») : posée devant sa phrase, dont rien ne la sépare. */}
          <label className="mx-auto mt-6 block max-w-[24rem] cursor-pointer text-center text-[14px] leading-[1.6] text-gray-700">
            <span className="block [text-wrap:balance]">
              <span className="whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={accepteAccesImmediat}
                  disabled={!isSignedIn}
                  onChange={(e) => { setAccepteAccesImmediat(e.target.checked); setPaymentError(''); }}
                  className="mr-2 inline-block h-[18px] w-[18px] align-[-4px] accent-[#111]"
                />
                <Soudure texte={debut1} />
              </span>
              <Soudure texte={fin1} />
            </span>
            <span className="block [text-wrap:balance]">
              <Soudure texte={phrase2.slice(0, coupe)} />
              <Link href="/cgv" className="underline underline-offset-2">
                <Soudure texte={phrase2.slice(coupe, -1)} />
              </Link>
              .
            </span>
          </label>

          <button
            type="button"
            onClick={handleIPayMoneyPayment}
            disabled={!isSignedIn || ipaymoneyLoading || !accepteAccesImmediat}
            className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#111] text-[16px] font-semibold text-white transition-colors hover:bg-black disabled:opacity-40"
          >
            {ipaymoneyLoading
              ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /><span className="sr-only">Préparation du paiement…</span></>
              : <>Payer {prixFr(d.prix)}</>}
          </button>
        </div>

        {paymentError && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-center">
            <p className="text-[13px] text-red-700 [text-wrap:balance]">
              <AlertCircle className="mr-1.5 inline h-4 w-4 -translate-y-px text-red-500" aria-hidden="true" />
              {paragrapheFr(paymentError)}
            </p>
          </div>
        )}

        <div className="mt-6">
          <p className="flex items-center justify-center gap-2 text-[13px] text-gray-500">
            <Image src="/ipaymoney-logo.png" alt="" width={50} height={36} className="h-9 w-auto" />
            {souder('Paiement sécurisé par iPayMoney')}
          </p>
          <MoyensDePaiement className="mt-4" parFamille />
        </div>

        <div className="mt-14 border-t border-black/8 pt-10">
          <h2 className="text-[1.375rem] font-bold leading-[1.2] tracking-[-0.01em] text-[#111]">
            <DeuxTons haut="Après le paiement," bas="ce qui se passe." />
          </h2>
          <ol className="mt-8 space-y-5">
            {etapes.map((e) => (
              <li key={e.quand}>
                <p className="text-[14px] font-semibold text-[#111]">{souder(e.quand)}</p>
                <p className="mt-1 text-[14px] leading-[1.6] text-gray-600">
                  <Phrases texte={e.quoi} />
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </main>
  );
}
