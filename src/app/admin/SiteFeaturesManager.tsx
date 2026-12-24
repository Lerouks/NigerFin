'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Eye, EyeOff, TrendingUp, Check, Rocket, Users } from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';

interface SiteFeaturesData {
  market_ticker_enabled: boolean;
  prelaunch_enabled: boolean;
  waitlist_count: number;
  updated_at: string | null;
}

type FeaturePatch = {
  market_ticker_enabled?: boolean;
  prelaunch_enabled?: boolean;
};

interface SiteFeaturesReponse {
  market_ticker_enabled?: unknown;
  prelaunch_enabled?: unknown;
  waitlist_count?: unknown;
  updated_at?: unknown;
}

/** Le mot à taper avant d'ouvrir le site au public. */
export const MOT_OUVERTURE = 'OUVRIR';

const LECTURE_ILLISIBLE = 'La lecture des réglages du site a échoué. Réessayez.';

/**
 * Les réglages lus, ou null si la réponse ne dit pas clairement où en est le
 * site. Avant le 23/12/2026, une réponse sans valeur devenait « en ligne » :
 * l'écran affirmait alors que le site était ouvert, sans le savoir.
 */
export function lireReglages(reponse: SiteFeaturesReponse | null | undefined): SiteFeaturesData | null {
  if (!reponse) return null;
  if (typeof reponse.prelaunch_enabled !== 'boolean' || typeof reponse.market_ticker_enabled !== 'boolean') return null;
  return {
    market_ticker_enabled: reponse.market_ticker_enabled,
    prelaunch_enabled: reponse.prelaunch_enabled,
    waitlist_count: typeof reponse.waitlist_count === 'number' ? reponse.waitlist_count : 0,
    updated_at: typeof reponse.updated_at === 'string' ? reponse.updated_at : null,
  };
}

/**
 * Ce que fait un toucher sur l'interrupteur du pré-lancement. Ouvrir le site
 * au public demande une confirmation écrite : un toucher accidentel en faisant
 * défiler la page ne doit jamais ouvrir nfireport.com. Le refermer reste
 * immédiat, c'est le geste de prudence.
 */
export function effetDuToucher(preLancementActif: boolean): 'confirmer-ouverture' | 'fermer' {
  return preLancementActif ? 'confirmer-ouverture' : 'fermer';
}

/** La saisie vaut confirmation : le mot OUVRIR, sans tenir compte des majuscules ni des espaces autour. */
export function saisieConfirmeOuverture(saisie: string): boolean {
  return saisie.trim().toUpperCase() === MOT_OUVERTURE;
}

/** La demande de confirmation avant d'ouvrir le site au public. */
export function ConfirmationOuverture({
  saisie,
  enCours,
  onSaisie,
  onConfirmer,
  onAnnuler,
}: {
  saisie: string;
  enCours: boolean;
  onSaisie: (valeur: string) => void;
  onConfirmer: () => void;
  onAnnuler: () => void;
}) {
  const champ = useRef<HTMLInputElement>(null);
  useEffect(() => {
    champ.current?.focus();
  }, []);
  const pret = saisieConfirmeOuverture(saisie);

  return (
    <form
      aria-labelledby="titre-ouverture-site"
      onSubmit={(e) => {
        e.preventDefault();
        if (pret && !enCours) onConfirmer();
      }}
      className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-left"
    >
      <p id="titre-ouverture-site" className="text-[14px] font-semibold text-red-800 leading-snug">
        Ouvrir nfireport.com à tout le monde maintenant&#8239;?
      </p>
      <p className="mt-1 text-[13px] text-red-700 leading-relaxed">
        Les visiteurs ne verront plus la page d’attente.
      </p>
      <label htmlFor="saisie-ouverture-site" className="mt-3 block text-[13px] text-red-800">
        Pour confirmer, tapez {MOT_OUVERTURE}.
      </label>
      <input
        ref={champ}
        id="saisie-ouverture-site"
        type="text"
        value={saisie}
        onChange={(e) => onSaisie(e.target.value)}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        disabled={enCours}
        className="mt-1.5 w-full max-w-xs px-3 py-2 border border-red-200 rounded-lg text-[14px] bg-white focus:outline-hidden focus:ring-2 focus:ring-red-500"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={!pret || enCours}
          className="min-h-11 px-4 rounded-lg bg-red-600 text-white text-[13px] font-semibold hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Ouvrir le site
        </button>
        <button
          type="button"
          onClick={onAnnuler}
          disabled={enCours}
          className="min-h-11 px-4 rounded-lg border border-black/10 bg-white text-[13px] text-[#111] hover:bg-gray-50 disabled:opacity-50"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}

export function SiteFeaturesManager() {
  // Rien n'est affiché tant que rien n'est lu : un état par défaut aurait
  // affirmé quelque chose du site public sans source.
  const [data, setData] = useState<SiteFeaturesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [erreurChargement, setErreurChargement] = useState<string | null>(null);
  const [horsLigneChargement, setHorsLigneChargement] = useState(false);
  const [confirmationOuverture, setConfirmationOuverture] = useState(false);
  const [saisieOuverture, setSaisieOuverture] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErreurChargement(null);
    setHorsLigneChargement(false);
    const resultat = await appelAdmin<SiteFeaturesReponse>('/api/admin/site-features');
    if (resultat.ok) {
      const lus = lireReglages(resultat.donnees);
      if (lus) setData(lus);
      else setErreurChargement(LECTURE_ILLISIBLE);
    } else {
      setErreurChargement(resultat.message);
      setHorsLigneChargement(resultat.horsLigne);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /** Vrai si le serveur a confirmé le nouveau réglage. */
  const saveFeature = async (patch: FeaturePatch): Promise<boolean> => {
    setSaving(true);
    setError('');
    const resultat = await envoiAdmin<SiteFeaturesReponse>(
      '/api/admin/site-features',
      'PUT',
      patch,
    );
    setSaving(false);
    if (!resultat.ok) {
      setError(resultat.message);
      return false;
    }
    const confirme = lireReglages({ waitlist_count: data?.waitlist_count, ...resultat.donnees });
    if (!confirme) {
      // Le serveur n'a pas dit où en est le site : on relit l'état réel.
      setError("Le serveur n’a pas confirmé le réglage. L’état affiché vient d’être relu.");
      await fetchData();
      return false;
    }
    setData((prev) => ({ ...confirme, waitlist_count: prev?.waitlist_count ?? confirme.waitlist_count }));
    setSavedAt(Date.now());
    window.setTimeout(() => setSavedAt(null), 2500);
    return true;
  };

  const toggleMarketTicker = () => {
    if (!data) return;
    void saveFeature({ market_ticker_enabled: !data.market_ticker_enabled });
  };

  const togglePrelaunch = () => {
    if (!data) return;
    if (effetDuToucher(data.prelaunch_enabled) === 'confirmer-ouverture') {
      setSaisieOuverture('');
      setConfirmationOuverture(true);
      return;
    }
    void saveFeature({ prelaunch_enabled: true });
  };

  const annulerOuverture = () => {
    setConfirmationOuverture(false);
    setSaisieOuverture('');
  };

  const confirmerOuverture = async () => {
    if (!saisieConfirmeOuverture(saisieOuverture)) return;
    if (await saveFeature({ prelaunch_enabled: false })) annulerOuverture();
  };

  if (loading || erreurChargement || !data) {
    return (
      <EtatListe
        chargement={loading}
        erreur={erreurChargement ?? (loading ? null : LECTURE_ILLISIBLE)}
        horsLigne={horsLigneChargement}
        vide={false}
        texteVide=""
        onReessayer={fetchData}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-semibold text-[#111] tracking-tight">Visibilité du site</h2>
        <p className="text-[14px] text-gray-500 mt-2">
          Active ou masque des éléments visibles sur le site public, sans toucher au code.
        </p>
      </div>

      {/* Market ticker toggle */}
      <article className="bg-white border border-black/8 rounded-2xl p-6 shadow-[0_4px_24px_-12px_rgba(0,0,0,0.08)]">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-gold" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-[15px] font-semibold text-[#111] leading-snug">
              Bandeau des marchés sur l’accueil
            </h3>
            <p className="text-[13px] text-gray-600 mt-1 leading-relaxed">
              Ce ruban noir, en haut de la page d’accueil, fait défiler les cours de la BRVM, des devises et des matières premières.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleMarketTicker}
            disabled={saving}
            aria-pressed={data.market_ticker_enabled}
            aria-label="Bandeau des marchés sur l’accueil"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50 ${
              data.market_ticker_enabled ? 'bg-emerald-500' : 'bg-gray-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                data.market_ticker_enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-black/5 flex items-center justify-between gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1.5 text-gray-500">
            {data.market_ticker_enabled ? (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                Visible sur l’accueil
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 text-gray-500" />
                Masqué sur l’accueil
              </>
            )}
          </span>
          {savedAt && (
            <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
              <Check className="w-3.5 h-3.5" />
              Enregistré
            </span>
          )}
        </div>
      </article>

      {/* Mode pré-lancement */}
      <article className="bg-white border border-black/8 rounded-2xl p-6 shadow-[0_4px_24px_-12px_rgba(0,0,0,0.08)]">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center shrink-0">
            <Rocket className="w-5 h-5 text-gold" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-[15px] font-semibold text-[#111] leading-snug">
              Mode pré-lancement
            </h3>
            <p className="text-[13px] text-gray-600 mt-1 leading-relaxed">
              Quand il est actif, le public voit une page «&#8239;Prochainement&#8239;» avec l’inscription à la liste de lancement. Les comptes administrateurs connectés voient le site complet, pour le tester.
            </p>
          </div>
          <button
            type="button"
            onClick={togglePrelaunch}
            disabled={saving || confirmationOuverture}
            aria-pressed={data.prelaunch_enabled}
            aria-label="Mode pré-lancement"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50 ${
              data.prelaunch_enabled ? 'bg-amber-500' : 'bg-gray-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                data.prelaunch_enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {confirmationOuverture && data.prelaunch_enabled && (
          <ConfirmationOuverture
            saisie={saisieOuverture}
            enCours={saving}
            onSaisie={setSaisieOuverture}
            onConfirmer={() => void confirmerOuverture()}
            onAnnuler={annulerOuverture}
          />
        )}

        <div className="mt-4 pt-4 border-t border-black/5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1.5">
            {data.prelaunch_enabled ? (
              <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                <EyeOff className="w-3.5 h-3.5" />
                Site masqué au public (page Prochainement)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-600">
                <Eye className="w-3.5 h-3.5" />
                Site en ligne pour tout le monde
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 text-gray-500">
            <Users className="w-3.5 h-3.5" />
            {data.waitlist_count} inscrit{data.waitlist_count > 1 ? 's' : ''} à la liste
          </span>
        </div>
      </article>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-[13px] text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
