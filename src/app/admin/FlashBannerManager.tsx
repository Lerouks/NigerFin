'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Loader2, Plus, Trash2, Check, Zap, Eye, EyeOff } from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import {
  BANDEAU_IPHONE, erreurDesFlashs, nettoyerFlashs, partieVisible, type FlashSaisi,
} from '@/components/admin/flash-info';
import { useChangementsNonEnregistres } from '@/components/admin/useChangementsNonEnregistres';

type FlashItem = FlashSaisi;

interface FlashBannerData {
  enabled: boolean;
  items: FlashItem[];
}

type Mesure = (texte: string) => { visible: string; coupe: boolean };

/**
 * Ce qu'un iPhone montre d'un texte dans le bandeau public, mesuré avec la
 * police du site une fois chargée. null tant que la mesure n'est pas prête.
 */
function useMesureBandeauIphone(): Mesure | null {
  const [mesure, setMesure] = useState<Mesure | null>(null);

  useEffect(() => {
    let annule = false;
    const preparer = () => {
      if (annule) return;
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      const famille = getComputedStyle(document.body).fontFamily;
      const { policeLibelle: l, policeTexte: t, libelle } = BANDEAU_IPHONE;
      ctx.font = `${l.graisse} ${l.taille}px ${famille}`;
      const largeurLibelle = ctx.measureText(libelle).width + libelle.length * l.espacement * l.taille;
      const largeurTexte = BANDEAU_IPHONE.largeurEcran - BANDEAU_IPHONE.largeurFixe - largeurLibelle;
      ctx.font = `${t.graisse} ${t.taille}px ${famille}`;
      const largeurDe = (s: string) => ctx.measureText(s).width;
      setMesure(() => (texte: string) => partieVisible(texte, largeurDe, largeurTexte));
    };
    if ('fonts' in document) document.fonts.ready.then(preparer, preparer);
    else preparer();
    return () => { annule = true; };
  }, []);

  return mesure;
}

function ApercuIphone({ id, texte, mesure }: { id: string; texte: string; mesure: Mesure | null }) {
  const propre = texte.trim();
  if (!mesure || !propre) return null;
  const { visible, coupe } = mesure(propre);
  return (
    <p id={id} className="mt-1.5 text-[12px] text-gray-500 leading-snug">
      {coupe ? (
        <>Sur un iPhone, le bandeau affiche&nbsp;: «&#8239;{visible}…&#8239;»</>
      ) : (
        'Entièrement visible sur un iPhone.'
      )}
    </p>
  );
}

export function FlashBannerManager() {
  const [data, setData] = useState<FlashBannerData>({ enabled: false, items: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  // Echec du chargement de la liste, distinct d'une liste vraiment vide.
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const mesure = useMesureBandeauIphone();

  useChangementsNonEnregistres(dirty);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErreurListe(null);
    const resultat = await appelAdmin<{ enabled?: boolean; items?: FlashItem[] }>('/api/admin/flash-banner');
    if (resultat.ok) {
      const recu = resultat.donnees ?? {};
      setData({ enabled: recu.enabled === true, items: Array.isArray(recu.items) ? recu.items : [] });
      setHorsLigne(false);
    } else {
      // On ne touche pas aux données déjà affichées : un échec n'efface rien.
      setErreurListe(resultat.message);
      setHorsLigne(resultat.horsLigne);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Dernière saisie à l'écran : une réponse d'enregistrement ne l'écrase que
  // si rien n'a été tapé, ajouté ou retiré pendant l'envoi.
  const saisieRef = useRef(data.items);
  useEffect(() => { saisieRef.current = data.items; }, [data.items]);

  const handleToggle = async () => {
    setSaving(true);
    setError('');
    const resultat = await envoiAdmin('/api/admin/flash-banner', 'PUT', { enabled: !data.enabled });
    if (resultat.ok) {
      setData((prev) => ({ ...prev, enabled: !prev.enabled }));
    } else {
      setError(resultat.message);
    }
    setSaving(false);
  };

  const handleSave = async () => {
    const refus = erreurDesFlashs(data.items);
    if (refus) {
      setError(refus);
      return;
    }
    setSaving(true);
    setError('');
    const envoyes = data.items;
    const items = nettoyerFlashs(envoyes);
    const resultat = await envoiAdmin('/api/admin/flash-banner', 'PUT', { items });
    if (resultat.ok) {
      // Saisie changée pendant l'envoi : elle reste à l'écran, signalée comme
      // non enregistrée, au lieu d'être remplacée par la version envoyée.
      if (saisieRef.current === envoyes) {
        setData((prev) => ({ ...prev, items }));
        setDirty(false);
      }
    } else {
      setError(resultat.message);
    }
    setSaving(false);
  };

  const updateItem = (index: number, field: keyof FlashItem, value: string) => {
    setData((prev) => {
      const items = [...prev.items];
      const current = items[index];
      if (!current) return prev;
      items[index] = { ...current, [field]: value };
      return { ...prev, items };
    });
    setDirty(true);
  };

  const addItem = () => {
    setData((prev) => ({
      ...prev,
      items: [...prev.items, { tag: 'INFO', text: '' }],
    }));
    setDirty(true);
  };

  const removeItem = (index: number) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
    setDirty(true);
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-gray-500 mx-auto" aria-hidden="true" />
        <span className="sr-only">Chargement…</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toggle + header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Zap className="w-5 h-5 text-gold" aria-hidden="true" />
          <h3 className="text-sm font-semibold">Bandeau Flash</h3>
        </div>
        {/* Tant que la lecture a échoué, on ignore si le bandeau est visible :
            afficher un état inventé serait pire que ne rien afficher. */}
        {erreurListe === null && (
        <button
          type="button"
          onClick={handleToggle}
          disabled={saving}
          aria-pressed={data.enabled}
          aria-label="Bandeau flash visible sur l’accueil"
          className={`flex items-center gap-2 min-h-11 px-4 rounded-lg text-[13px] transition-all ${
            data.enabled
              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : data.enabled ? (
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {data.enabled ? 'Visible' : 'Masqué'}
        </button>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-[13px]">
          {error}
        </div>
      )}

      {/* Chargement en échec, ou liste vraiment vide */}
      <EtatListe
        chargement={false}
        erreur={erreurListe}
        horsLigne={horsLigne}
        vide={data.items.length === 0}
        texteVide="Aucun flash info"
        onReessayer={fetchData}
      />

      {/* Items list : sur téléphone, l'étiquette et la corbeille, puis le
          message en pleine largeur. */}
      {erreurListe === null && data.items.length > 0 && (
      <div className="bg-white rounded-xl border border-black/6 divide-y divide-black/4">
        {data.items.map((item, index) => {
          const idTag = `flash-etiquette-${index}`;
          const idTexte = `flash-texte-${index}`;
          const idApercu = `flash-apercu-${index}`;
          return (
            <div key={index} className="p-4 flex flex-wrap sm:flex-nowrap gap-3 items-start">
              <div className="w-28 shrink-0">
                <label htmlFor={idTag} className="text-[12px] text-gray-500 block mb-1">Étiquette</label>
                <input
                  id={idTag}
                  type="text"
                  value={item.tag}
                  onChange={(e) => updateItem(index, 'tag', e.target.value)}
                  placeholder="MARCHÉS"
                  maxLength={40}
                  className="w-full border border-black/8 rounded-lg px-2.5 py-1.5 text-[12px] font-bold uppercase bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                />
              </div>
              <div className="order-last sm:order-none basis-full sm:basis-0 sm:flex-1 min-w-0">
                <label htmlFor={idTexte} className="text-[12px] text-gray-500 block mb-1">Message</label>
                <input
                  id={idTexte}
                  type="text"
                  value={item.text}
                  onChange={(e) => updateItem(index, 'text', e.target.value)}
                  placeholder="Texte du flash info…"
                  maxLength={500}
                  aria-describedby={mesure && item.text.trim() ? idApercu : undefined}
                  aria-invalid={item.text.trim() === '' && error !== '' ? true : undefined}
                  className="w-full border border-black/8 rounded-lg px-3 py-1.5 text-[13px] bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                />
                <ApercuIphone id={idApercu} texte={item.text} mesure={mesure} />
              </div>
              <button
                type="button"
                onClick={() => removeItem(index)}
                className="ml-auto sm:ml-0 sm:mt-5 inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors shrink-0"
                title="Supprimer"
                aria-label="Supprimer ce flash"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
      )}

      {/* Actions : indisponibles tant que la liste n'a pas pu être chargée,
          pour ne pas enregistrer par-dessus des flashs qu'on n'a pas lus. */}
      {erreurListe === null && (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={addItem}
          className="flex items-center gap-1.5 min-h-11 px-4 bg-white border border-black/6 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Ajouter un flash
        </button>
        {dirty && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 min-h-11 px-4 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors disabled:opacity-30"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
            Enregistrer
          </button>
        )}
      </div>
      )}
    </div>
  );
}
