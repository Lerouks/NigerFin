'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase-browser';
import { chargementComplet } from '@/lib/chargement-complet';
import { NOM_DU_SITE } from '@/lib/config';
import { paragrapheFr } from '@/lib/typographie-fr';

const LONGUEUR_CODE = 6;
/**
 * Le nom sous lequel l'application de codes range NFI : la marque, écrite
 * « NFI REPORT » (23/12/2026). Il ne vaut que pour un nouvel ajout : une
 * entrée déjà créée garde son nom, et ses codes restent bons.
 */
const NOM_APPLICATION = NOM_DU_SITE;
/**
 * Texte affiché : typographie du site, mots-outils et fin de phrase soudés, et
 * les noms propres jamais coupés (« Mots / de passe » vu sur iPhone SE et sur
 * ordinateur le 11/12/2026).
 */
const texte = (phrase: string) =>
  paragrapheFr(phrase.replace('NFI REPORT', 'NFI\u00a0REPORT').replace('Mots de passe', 'Mots\u00a0de\u00a0passe'));
/**
 * Titre de l'étape 1, soudé à la main : la soudure automatique s'arrête à 32
 * signes et laissait « votre » en bout de ligne sur téléphone. Deux coupures
 * possibles seulement, après « Ajoutez » et après « REPORT ».
 */
const ETAPE_1 = '1.\u00a0Ajoutez NFI\u00a0REPORT à\u00a0votre\u00a0application\u00a0de\u00a0codes.';

/** La clé à recopier, par groupes de quatre signes, quatre groupes par ligne. */
function lignesDeLaCle(secret: string): string[] {
  const groupes = secret.match(/.{1,4}/g) ?? [];
  const lignes: string[] = [];
  for (let i = 0; i < groupes.length; i += 4) lignes.push(groupes.slice(i, i + 4).join(' '));
  return lignes;
}

type Etape = 'accueil' | 'inscription' | 'code';

interface Inscription {
  factorId: string;
  qr: string;
  secret: string;
  uri: string;
}

/**
 * Le code QR que Supabase renvoie, en adresse d'image affichable. La
 * bibliothèque colle le SVG brut derrière « data:image/svg+xml;utf-8, » : on
 * l'encode, pour qu'aucun caractère du dessin ne coupe l'adresse.
 */
function imageQr(qr: string): string {
  const prefixe = 'data:image/svg+xml;utf-8,';
  const svg = qr.startsWith(prefixe) ? qr.slice(prefixe.length) : qr;
  return svg.trimStart().startsWith('<') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : qr;
}

/** Une erreur de Supabase, en une phrase pour l'admin. */
function phrase(erreur: { code?: string; message?: string; name?: string; status?: number }): string {
  if (erreur.status === 401 || erreur.name === 'AuthSessionMissingError' || erreur.code === 'session_not_found') {
    return 'Votre session a expiré. Reconnectez-vous.';
  }
  if (erreur.code === 'over_request_rate_limit' || erreur.status === 429) {
    return 'Trop d’essais d’affilée. Patientez une minute avant de réessayer.';
  }
  if (erreur.code === 'mfa_verification_failed' || erreur.code === 'mfa_challenge_expired' || /invalid|expired/i.test(erreur.message ?? '')) {
    return 'Ce code ne correspond pas. Tapez celui que l’application affiche à cet instant.';
  }
  return 'La vérification n’a pas abouti. Réessayez dans un instant.';
}

export function VerificationAdmin({ inscrit }: { inscrit: boolean }) {
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const idCode = useId();
  const idAide = useId();
  const champ = useRef<HTMLInputElement>(null);
  const [etape, setEtape] = useState<Etape>(inscrit ? 'code' : 'accueil');
  const [inscription, setInscription] = useState<Inscription | null>(null);
  const [facteur, setFacteur] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');

  // Déjà inscrit : on retrouve le facteur à vérifier.
  useEffect(() => {
    if (etape !== 'code' || facteur) return;
    let annule = false;
    void supabase.auth.mfa.listFactors().then(({ data, error }) => {
      if (annule) return;
      if (error) { setErreur(phrase(error)); return; }
      const premier = data?.totp?.[0];
      if (premier) setFacteur(premier.id);
      else setEtape('accueil');
    });
    return () => { annule = true; };
  }, [etape, facteur, supabase]);

  // L'étape 1 se lit depuis le haut : sur un petit téléphone, l'admin a pu
  // descendre jusqu'au bouton « Configurer le code ».
  useEffect(() => {
    if (etape === 'inscription') window.scrollTo({ top: 0 });
  }, [etape]);

  // Admin déjà inscrit : le curseur va dans le champ dès qu'il est utilisable.
  // Pas à l'inscription : le défilement vers le champ cacherait l'étape 1 (le
  // bouton et le code QR) sur un téléphone.
  useEffect(() => {
    if (etape === 'code' && facteur) champ.current?.focus();
  }, [etape, facteur]);

  async function commencer() {
    if (enCours) return;
    setEnCours(true);
    setErreur('');
    // Une inscription commencée puis abandonnée laisse un facteur non vérifié :
    // on le retire avant d'en créer un neuf.
    const { data: facteurs } = await supabase.auth.mfa.listFactors();
    for (const ancien of facteurs?.all ?? []) {
      if (ancien.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: ancien.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: NOM_APPLICATION });
    setEnCours(false);
    if (error || !data) { setErreur(phrase(error ?? {})); return; }
    setInscription({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri });
    setEtape('inscription');
  }

  async function valider(valeur: string) {
    const id = etape === 'inscription' ? inscription?.factorId : facteur;
    if (enCours || !id) return;
    if (valeur.length !== LONGUEUR_CODE) {
      setErreur(`Le code contient ${LONGUEUR_CODE} chiffres.`);
      return;
    }
    setEnCours(true);
    setErreur('');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: valeur });
    if (error) {
      setEnCours(false);
      setCode('');
      setErreur(phrase(error));
      champ.current?.focus();
      return;
    }
    // Rechargement complet : le serveur lit la session vérifiée dans les cookies.
    chargementComplet('/admin', { remplacer: true });
  }

  function changer(saisie: string) {
    const chiffres = saisie.replace(/\D/g, '').slice(0, LONGUEUR_CODE);
    setCode(chiffres);
    if (erreur) setErreur('');
    if (chiffres.length === LONGUEUR_CODE) void valider(chiffres);
  }

  async function seDeconnecter() {
    await supabase.auth.signOut({ scope: 'local' });
    chargementComplet('/connexion', { remplacer: true });
  }

  const titre = (
    <div className="text-center mb-7">
      <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-5">
        <ShieldCheck className="w-7 h-7 text-[#111]" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold">Double vérification</h1>
    </div>
  );

  const alerte = erreur ? (
    <div role="alert" className="bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-3 rounded-lg mb-5 text-center text-balance">
      {texte(erreur)}
    </div>
  ) : null;

  const formulaire = (
    <form onSubmit={(e) => { e.preventDefault(); void valider(code); }} className="space-y-5" noValidate>
      <div className="text-center">
        <label htmlFor={idCode} className="block text-sm font-medium mb-2">Code à {LONGUEUR_CODE}{'\u00a0'}chiffres</label>
        <input
          ref={champ}
          id={idCode}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={LONGUEUR_CODE}
          value={code}
          onChange={(e) => changer(e.target.value)}
          aria-describedby={idAide}
          aria-invalid={erreur ? 'true' : undefined}
          disabled={enCours || (etape === 'code' && !facteur)}
          className="w-full border border-black/8 rounded-xl px-4 py-3.5 bg-background text-center text-[26px] font-semibold tracking-[0.45em] tabular-nums focus:outline-hidden focus:border-gold/30 focus:ring-2 focus:ring-gold/10 transition-all disabled:opacity-60"
        />
        <p id={idAide} className="text-[12px] text-gray-500 mt-2 text-balance">
          {texte('Le code change toutes les 30 secondes.')}
        </p>
      </div>
      <button
        type="submit"
        disabled={enCours || code.length !== LONGUEUR_CODE}
        className="w-full bg-[#111] text-white py-3.5 rounded-xl hover:bg-[#222] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-[15px] font-medium active:scale-[0.98]"
      >
        {enCours ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Vérification…
          </span>
        ) : etape === 'inscription' ? 'Activer et ouvrir le Cockpit' : 'Ouvrir le Cockpit'}
      </button>
    </form>
  );

  const pied = (
    <p className="text-center mt-5">
      <button type="button" onClick={() => void seDeconnecter()} className="inline-flex min-h-11 items-center px-3 text-[13px] text-gray-500 hover:text-[#111] underline underline-offset-2">
        Se déconnecter
      </button>
    </p>
  );

  if (etape === 'accueil') {
    return (
      <div>
        {titre}
        <div className="text-gray-600 text-[15px] leading-relaxed text-center space-y-3 mb-7">
          <p className="text-balance">{texte('Pour ouvrir le Cockpit, un code à six chiffres s’ajoute désormais au mot de passe.')}</p>
          <p className="text-balance">{texte('Il vient d’une application de codes, comme Mots de passe sur l’iPhone, et change toutes les 30 secondes.')}</p>
          <p className="text-balance">{texte('Un mot de passe volé ne suffit plus.')}</p>
        </div>
        {alerte}
        <button
          type="button"
          onClick={() => void commencer()}
          disabled={enCours}
          className="w-full bg-[#111] text-white py-3.5 rounded-xl hover:bg-[#222] transition-all duration-200 disabled:opacity-50 text-[15px] font-medium active:scale-[0.98]"
        >
          {enCours ? 'Préparation…' : 'Configurer le code'}
        </button>
        {pied}
      </div>
    );
  }

  if (etape === 'inscription' && inscription) {
    return (
      <div>
        {titre}
        <ol className="space-y-7 mb-6 text-[15px] text-center">
          <li>
            <p className="font-medium text-[#111] mb-2 text-balance">{ETAPE_1}</p>
            <p className="text-gray-600 text-balance">{texte('Sur l’iPhone, touchez le bouton.')}</p>
            <p className="text-gray-600 text-balance">{texte('Depuis un ordinateur, scannez ce\u00a0code\u00a0QR avec\u00a0l’iPhone.')}</p>
            <a
              href={inscription.uri}
              className="mt-4 flex w-full items-center justify-center rounded-xl border border-black/10 py-3 text-[15px] font-medium text-[#111] hover:bg-gray-50"
            >
              Ajouter sur ce téléphone
            </a>
            {/* eslint-disable-next-line @next/next/no-img-element -- image en data:, rien à optimiser */}
            <img
              src={imageQr(inscription.qr)}
              alt="Code QR à scanner avec l’application de codes"
              width={176}
              height={176}
              className="mx-auto mt-5 h-44 w-44"
            />
            <p className="text-[12px] text-gray-500 mt-3">{texte('Ou saisissez cette clé à la main :')}</p>
            <p className="font-mono text-[13px] text-[#111] mt-1 select-all [overflow-wrap:anywhere]">
              {lignesDeLaCle(inscription.secret).map((ligne) => (
                <span key={ligne} className="block">{ligne}</span>
              ))}
            </p>
          </li>
          <li>
            <p className="font-medium text-[#111] text-balance">{texte('2. Tapez le code qu’elle affiche.')}</p>
          </li>
        </ol>
        {alerte}
        {formulaire}
        {pied}
      </div>
    );
  }

  return (
    <div>
      {titre}
      <p className="text-gray-600 text-[15px] text-center mb-7 text-balance">
        {texte('Tapez le code NFI REPORT affiché par votre application.')}
      </p>
      {alerte}
      {formulaire}
      {pied}
    </div>
  );
}
