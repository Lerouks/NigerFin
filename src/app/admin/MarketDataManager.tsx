'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Loader2, Plus, Pencil, Trash2, Check, X, TrendingUp, TrendingDown, RefreshCw,
} from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { useFenetreModale } from '@/hooks/useFenetreModale';
import {
  lireValeurDeCours, valeurAEnvoyer, variationAffichee, VALEUR_ILLISIBLE,
} from '@/components/admin/valeur-de-cours';

interface MarketEntry {
  id: string;
  name: string;
  symbol: string;
  type: 'currency' | 'commodity' | 'index' | 'crypto';
  /** null : donnée indisponible (aucune source fiable, migration 00027). */
  value: number | null;
  change: number | null;
  change_percent: number | null;
  unit: string;
  source: string;
  description: string;
  education_link: string;
  updated_at: string;
  created_at: string;
}

interface SyncItemResult {
  symbol: string;
  status: 'updated' | 'skipped' | 'error';
  value?: number;
  error?: string;
}

interface SyncResponse {
  summary?: { updated: number; errors: number };
  results?: SyncItemResult[];
}

interface FailedItem {
  symbol: string;
  name: string;
  unit: string;
  manualValue: string;
  /** 'error' : la source a échoué ; 'skipped' : la source n'est pas branchée, ce n'est pas un échec. */
  status: 'error' | 'skipped';
}

/**
 * Les symboles à proposer à la saisie manuelle après une synchronisation, en
 * deux groupes : les échecs, et les sources non branchées, qui ne sont pas des
 * échecs. Un symbole sans ligne dans la liste ne peut pas être saisi : il est
 * écarté.
 */
export function symbolesASaisir(
  resultats: SyncItemResult[],
  lignes: Pick<MarketEntry, 'symbol' | 'name' | 'unit'>[],
): FailedItem[] {
  const items: FailedItem[] = [];
  for (const r of resultats) {
    if (r.status !== 'error' && r.status !== 'skipped') continue;
    const ligne = lignes.find((e) => e.symbol === r.symbol);
    if (!ligne) continue;
    items.push({ symbol: r.symbol, name: ligne.name || r.symbol, unit: ligne.unit || '', manualValue: '', status: r.status });
  }
  return items;
}

const TYPES = [
  { value: 'currency', label: 'Devise' },
  { value: 'commodity', label: 'Matière première' },
  { value: 'index', label: 'Indice' },
  { value: 'crypto', label: 'Cryptomonnaie' },
];

const emptyForm = {
  name: '',
  symbol: '',
  type: 'currency' as 'currency' | 'commodity' | 'index' | 'crypto',
  value: '',
  unit: '',
  source: '',
  description: '',
  education_link: '',
};

/** Check if a string is a valid number (allowing partial input like "1," or "1."). */
function isValidNumberInput(input: string): boolean {
  if (input === '' || input === '-') return true;
  return /^-?\d*[.,]?\d*$/.test(input);
}

/** La valeur d'un cours dans la liste : « Indisponible » quand la base n'en a pas, jamais 0. */
function valeurLisible(valeur: number | null): string {
  if (valeur === null || valeur === undefined) return 'Indisponible';
  return Number(valeur).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function MarketDataManager() {
  const [entries, setEntries] = useState<MarketEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [filterType, setFilterType] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{ updated: number; errors: number } | null>(null);
  const [failedItems, setFailedItems] = useState<FailedItem[]>([]);
  const [showFailedPopup, setShowFailedPopup] = useState(false);
  const [savingManual, setSavingManual] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    setFailedItems([]);
    setError('');
    const resultat = await envoiAdmin<SyncResponse>('/api/admin/sync-market-data', 'POST');
    if (resultat.ok) {
      setSyncResult(resultat.donnees.summary ?? null);
      fetchData();

      // Les symboles à saisir à la main : échecs et sources non branchées, à part.
      const failed = symbolesASaisir(resultat.donnees.results ?? [], entries);

      if (failed.length > 0) {
        setFailedItems(failed);
        setShowFailedPopup(true);
      }
    } else {
      setError(resultat.message);
    }
    setSyncing(false);
  };

  const handleManualUpdate = (symbol: string, value: string) => {
    setFailedItems((prev) =>
      prev.map((item) => item.symbol === symbol ? { ...item, manualValue: value } : item)
    );
  };

  const submitManualValues = async () => {
    const toUpdate = failedItems.filter((item) => item.manualValue.trim() !== '');
    if (toUpdate.length === 0) {
      setShowFailedPopup(false);
      return;
    }

    setSavingManual(true);
    setError('');
    let updatedCount = 0;
    const echecs: string[] = [];
    let dernierMessage = '';

    for (const item of toUpdate) {
      const entry = entries.find((e) => e.symbol === item.symbol);
      if (!entry) continue;

      const valeur = lireValeurDeCours(item.manualValue);
      if (valeur === null) {
        echecs.push(`${entry.name || item.symbol} (${item.manualValue})`);
        dernierMessage = VALEUR_ILLISIBLE;
        continue;
      }
      const resultat = await envoiAdmin('/api/admin/market-data', 'PUT', {
        id: entry.id,
        value: valeur,
      });
      if (resultat.ok) {
        updatedCount++;
      } else {
        echecs.push(`${entry.name || item.symbol} (${item.manualValue})`);
        dernierMessage = resultat.message;
      }
    }

    setSavingManual(false);
    setShowFailedPopup(false);
    setFailedItems([]);
    if (echecs.length > 0) {
      const debut = echecs.length === 1
        ? "Une valeur n’a pas pu être enregistrée"
        : `${echecs.length} valeurs n’ont pas pu être enregistrées`;
      setError(`${debut}\u00a0: ${echecs.join(', ')}. ${dernierMessage}`);
    }
    if (updatedCount > 0) {
      setSyncResult((prev) => prev ? {
        ...prev,
        updated: prev.updated + updatedCount,
        errors: Math.max(0, prev.errors - updatedCount),
      } : { updated: updatedCount, errors: 0 });
      fetchData();
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    const resultat = await appelAdmin<MarketEntry[]>('/api/admin/market-data');
    if (resultat.ok) {
      setEntries(Array.isArray(resultat.donnees) ? resultat.donnees : []);
      setErreurListe(null);
      setHorsLigne(false);
    } else {
      setErreurListe(resultat.message);
      setHorsLigne(resultat.horsLigne);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSave = async () => {
    setError('');
    const enCours = editId ? entries.find((e) => e.id === editId) : undefined;
    const valeur = valeurAEnvoyer(form.value, enCours?.value, !editId);
    if (!valeur.ok) {
      setError(valeur.message);
      return;
    }
    setSaving(true);
    const { value: _saisie, ...reste } = form;
    const payload = valeur.valeur === undefined ? reste : { ...reste, value: valeur.valeur };
    const body = editId ? { id: editId, ...payload } : payload;
    const resultat = await envoiAdmin('/api/admin/market-data', editId ? 'PUT' : 'POST', body);
    if (resultat.ok) {
      setEditId(null);
      setShowCreate(false);
      setForm(emptyForm);
      fetchData();
    } else {
      setError(resultat.message);
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    setError('');
    const resultat = await envoiAdmin(`/api/admin/market-data?id=${id}`, 'DELETE');
    if (resultat.ok) {
      setDeleteConfirm(null);
      fetchData();
    } else {
      setError(resultat.message);
    }
  };

  const startEdit = (entry: MarketEntry) => {
    setEditId(entry.id);
    setShowCreate(false);
    setError('');
    setForm({
      name: entry.name,
      symbol: entry.symbol,
      type: entry.type,
      // Une valeur indisponible s'ouvre vide, jamais « null » ni 0.
      value: entry.value === null || entry.value === undefined ? '' : String(entry.value).replace('.', ','),
      unit: entry.unit || '',
      source: entry.source || '',
      description: entry.description || '',
      education_link: entry.education_link || '',
    });
  };

  const cancelEdit = () => {
    setEditId(null);
    setShowCreate(false);
    setError('');
    setForm(emptyForm);
  };

  const startCreate = () => {
    setEditId(null);
    setShowCreate(true);
    setError('');
    setForm(emptyForm);
  };

  const filtered = filterType
    ? entries.filter((e) => e.type === filterType)
    : entries;

  const getTypeLabel = (t: string) => TYPES.find((x) => x.value === t)?.label || t;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilterType('')}
            className={`px-3 py-2 rounded-lg text-[13px] transition-all ${
              !filterType ? 'bg-[#111] text-white' : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
            }`}
          >
            Tous ({entries.length})
          </button>
          {TYPES.map((t) => {
            const count = entries.filter((e) => e.type === t.value).length;
            return (
              <button
                key={t.value}
                onClick={() => setFilterType(t.value)}
                className={`px-3 py-2 rounded-lg text-[13px] transition-all ${
                  filterType === t.value ? 'bg-[#111] text-white' : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {t.label} ({count})
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-[13px] hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Synchronisation…' : 'Actualiser les cours'}
          </button>
          <button
            onClick={startCreate}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        </div>
      </div>

      {/* Sync result */}
      {syncResult && (
        <div className={`${syncResult.errors > 0 && syncResult.updated === 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'} border px-4 py-3 rounded-lg text-[13px] flex items-center justify-between`}>
          <span>
            {syncResult.updated > 0 && `${syncResult.updated} cours mis à jour`}
            {syncResult.updated > 0 && syncResult.errors > 0 && ' · '}
            {syncResult.errors > 0 && `${syncResult.errors} erreur(s)`}
            {syncResult.updated === 0 && syncResult.errors === 0 && 'Aucune donnée mise à jour'}
          </span>
          <button
            type="button"
            onClick={() => setSyncResult(null)}
            aria-label="Fermer"
            className="inline-flex items-center justify-center min-h-11 min-w-11 -my-2 -mr-2 opacity-50 hover:opacity-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Error message : dans le formulaire quand il est ouvert, pour rester sous les yeux. */}
      {error && !showCreate && !editId && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-[13px]">
          {error}
        </div>
      )}

      {/* Create form */}
      {showCreate && (
        <div className="bg-white rounded-xl border border-black/6 p-6">
          <h3 className="text-sm font-semibold mb-4">Nouvelle donnée de marché</h3>
          <MarketForm
            form={form}
            setForm={setForm}
            onSave={handleSave}
            onCancel={cancelEdit}
            saving={saving}
            erreur={error}
          />
        </div>
      )}

      {/* Liste : un tableau sur ordinateur, une carte par cours sur téléphone
          et tablette. Avant le 23/12/2026, le tableau seul était coupé sur
          iPhone : Source, Mis à jour et les boutons d'action restaient hors
          d'atteinte. */}
      <EtatListe
        chargement={loading}
        erreur={erreurListe}
        horsLigne={horsLigne}
        vide={filtered.length === 0}
        texteVide="Aucune donnée de marché"
        onReessayer={fetchData}
      />

      {!loading && !erreurListe && filtered.length > 0 && (
        <>
          <div className="hidden lg:block bg-white rounded-xl border border-black/6 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-black/4">
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Nom</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Type</th>
                  <th className="text-right text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Valeur</th>
                  <th className="text-right text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Variation</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Source</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Mis à jour</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => (
                  editId === entry.id ? (
                    <tr key={entry.id} className="bg-blue-50/50">
                      <td colSpan={7} className="px-4 py-4">
                        <MarketForm
                          form={form}
                          setForm={setForm}
                          onSave={handleSave}
                          onCancel={cancelEdit}
                          saving={saving}
                          erreur={error}
                        />
                      </td>
                    </tr>
                  ) : (
                    <tr key={entry.id} className="border-b border-black/3 last:border-0 hover:bg-gray-50/50">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium">{entry.name}</p>
                        <p className="text-[11px] text-gray-500">{entry.symbol}</p>
                      </td>
                      <td className="px-4 py-3">
                        <PastilleType type={entry.type} libelle={getTypeLabel(entry.type)} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`text-sm font-medium tabular-nums ${entry.value === null ? 'text-gray-500' : ''}`}>
                          {valeurLisible(entry.value)}
                        </span>
                        {entry.unit && entry.value !== null && (
                          <span className="text-[11px] text-gray-500 ml-1">{entry.unit}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Variation changePercent={entry.change_percent} />
                      </td>
                      <td className="px-4 py-3 text-[12px] text-gray-500">{entry.source || '-'}</td>
                      <td className="px-4 py-3 text-[11px] text-gray-500 whitespace-nowrap">
                        {dateDeMiseAJour(entry.updated_at) ?? '-'}
                      </td>
                      <td className="px-4 py-3">
                        <ActionsCours
                          nom={entry.name}
                          confirmation={deleteConfirm === entry.id}
                          onModifier={() => startEdit(entry)}
                          onDemanderSuppression={() => setDeleteConfirm(entry.id)}
                          onConfirmerSuppression={() => handleDelete(entry.id)}
                          onAnnulerSuppression={() => setDeleteConfirm(null)}
                        />
                      </td>
                    </tr>
                  )
                ))}
              </tbody>
            </table>
          </div>

          <ul className="lg:hidden space-y-2">
            {filtered.map((entry) => (
              <li key={entry.id}>
                {editId === entry.id ? (
                  <div className="bg-blue-50/50 rounded-xl border border-black/6 p-4">
                    <MarketForm
                      form={form}
                      setForm={setForm}
                      onSave={handleSave}
                      onCancel={cancelEdit}
                      saving={saving}
                      erreur={error}
                    />
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-black/6 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium break-words">{entry.name}</p>
                        <p className="text-[11px] text-gray-500">{entry.symbol}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-sm font-medium tabular-nums ${entry.value === null ? 'text-gray-500' : ''}`}>
                          {valeurLisible(entry.value)}
                          {entry.unit && entry.value !== null && (
                            <span className="text-[11px] text-gray-500 ml-1">{entry.unit}</span>
                          )}
                        </p>
                        <Variation changePercent={entry.change_percent} />
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
                      <PastilleType type={entry.type} libelle={getTypeLabel(entry.type)} />
                      <span>Source&nbsp;: {entry.source || '-'}</span>
                      {dateDeMiseAJour(entry.updated_at) && (
                        <span className="whitespace-nowrap">Mis à jour le {dateDeMiseAJour(entry.updated_at)}</span>
                      )}
                    </div>
                    <div className="mt-3">
                      <ActionsCours
                        nom={entry.name}
                        pleineLargeur
                        confirmation={deleteConfirm === entry.id}
                        onModifier={() => startEdit(entry)}
                        onDemanderSuppression={() => setDeleteConfirm(entry.id)}
                        onConfirmerSuppression={() => handleDelete(entry.id)}
                        onAnnulerSuppression={() => setDeleteConfirm(null)}
                      />
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Saisie manuelle après une synchronisation : les échecs, puis les
          sources non branchées, qui ne sont pas des échecs. */}
      {showFailedPopup && failedItems.length > 0 && (
        <SaisieManuelle
          items={failedItems}
          enCours={savingManual}
          onSaisie={handleManualUpdate}
          onValider={submitManualValues}
          onFermer={() => setShowFailedPopup(false)}
        />
      )}
    </div>
  );
}

function dateDeMiseAJour(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('fr-FR', {
    timeZone: 'Africa/Niamey',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function PastilleType({ type, libelle }: { type: MarketEntry['type']; libelle: string }) {
  return (
    <span className={`text-[11px] px-2 py-1 rounded ${
      type === 'currency' ? 'bg-blue-100 text-blue-700' :
      type === 'commodity' ? 'bg-amber-100 text-amber-700' :
      type === 'crypto' ? 'bg-orange-100 text-orange-700' :
      'bg-purple-100 text-purple-700'
    }`}>
      {libelle}
    </span>
  );
}

/** La variation mesurée, ou un tiret quand elle ne l'a pas été. */
function Variation({ changePercent }: { changePercent: number | null }) {
  const variation = variationAffichee(changePercent);
  if (!variation) {
    return (
      <span className="text-[12px] text-gray-500">
        <span aria-hidden="true">-</span>
        <span className="sr-only">Variation non mesurée</span>
      </span>
    );
  }
  const Icone = variation.sens === 'baisse' ? TrendingDown : TrendingUp;
  const couleur =
    variation.sens === 'hausse' ? 'text-emerald-600' : variation.sens === 'baisse' ? 'text-red-500' : 'text-gray-500';
  return (
    <span className={`inline-flex items-center justify-end gap-1 text-[12px] tabular-nums ${couleur}`}>
      {variation.sens !== 'stable' && <Icone className="w-3 h-3" aria-hidden="true" />}
      {variation.texte}
    </span>
  );
}

/** Modifier et supprimer un cours : des cibles de 44 px, nommées pour VoiceOver. */
function ActionsCours({
  nom, confirmation, pleineLargeur = false,
  onModifier, onDemanderSuppression, onConfirmerSuppression, onAnnulerSuppression,
}: {
  nom: string;
  confirmation: boolean;
  pleineLargeur?: boolean;
  onModifier: () => void;
  onDemanderSuppression: () => void;
  onConfirmerSuppression: () => void;
  onAnnulerSuppression: () => void;
}) {
  const base = 'inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 px-3 rounded-lg text-[13px] transition-colors';
  const largeur = pleineLargeur ? 'flex-1 border border-black/8' : '';
  if (confirmation) {
    return (
      <div className={`flex items-center gap-1.5 ${pleineLargeur ? 'w-full' : ''}`}>
        <button
          type="button"
          onClick={onConfirmerSuppression}
          aria-label={`Confirmer la suppression de ${nom}`}
          title="Confirmer"
          className={`${base} ${pleineLargeur ? 'flex-1' : ''} bg-red-100 text-red-700 hover:bg-red-200`}
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          {pleineLargeur && 'Supprimer'}
        </button>
        <button
          type="button"
          onClick={onAnnulerSuppression}
          aria-label="Annuler la suppression"
          title="Annuler"
          className={`${base} ${largeur} text-gray-600 hover:bg-gray-100`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
          {pleineLargeur && 'Annuler'}
        </button>
      </div>
    );
  }
  return (
    <div className={`flex items-center gap-1.5 ${pleineLargeur ? 'w-full' : ''}`}>
      <button
        type="button"
        onClick={onModifier}
        aria-label={`Modifier ${nom}`}
        title="Modifier"
        className={`${base} ${largeur} text-gray-600 hover:bg-gray-100`}
      >
        <Pencil className="w-4 h-4" aria-hidden="true" />
        {pleineLargeur && 'Modifier'}
      </button>
      <button
        type="button"
        onClick={onDemanderSuppression}
        aria-label={`Supprimer ${nom}`}
        title="Supprimer"
        className={`${base} ${largeur} text-gray-600 hover:bg-red-50 hover:text-red-600`}
      >
        <Trash2 className="w-4 h-4" aria-hidden="true" />
        {pleineLargeur && 'Supprimer'}
      </button>
    </div>
  );
}

function GroupeSaisie({ titre, note, items, onSaisie }: {
  titre: string;
  note?: string;
  items: FailedItem[];
  onSaisie: (symbol: string, value: string) => void;
}) {
  return (
    <section aria-label={titre}>
      <h4 className="text-[13px] font-semibold text-gray-700">{titre}</h4>
      {note && <p className="text-[12px] text-gray-500 mt-0.5">{note}</p>}
      <div className="mt-2 space-y-3">
        {items.map((item) => (
          <div key={item.symbol} className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <label htmlFor={`saisie-${item.symbol}`} className="text-sm font-medium truncate block">{item.name}</label>
              <p className="text-[11px] text-gray-500">{item.symbol}</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                id={`saisie-${item.symbol}`}
                type="text"
                inputMode="decimal"
                value={item.manualValue}
                onChange={(e) => {
                  if (isValidNumberInput(e.target.value)) onSaisie(item.symbol, e.target.value);
                }}
                placeholder="Valeur"
                className="w-32 border border-black/8 rounded-lg px-3 py-2 text-sm text-right bg-background focus:outline-hidden focus:ring-1 focus:ring-black tabular-nums"
              />
              {item.unit && (
                <span className="text-[11px] text-gray-500 w-10">{item.unit}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** La fenêtre de saisie manuelle qui suit une synchronisation. */
function SaisieManuelle({ items, enCours, onSaisie, onValider, onFermer }: {
  items: FailedItem[];
  enCours: boolean;
  onSaisie: (symbol: string, value: string) => void;
  onValider: () => void;
  onFermer: () => void;
}) {
  const fenetre = useRef<HTMLDivElement>(null);
  useFenetreModale(fenetre, true, onFermer);
  const echecs = items.filter((i) => i.status === 'error');
  const nonBranchees = items.filter((i) => i.status === 'skipped');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onFermer} aria-hidden="true" />
      <div
        ref={fenetre}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-saisie-manuelle"
        tabIndex={-1}
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain focus:outline-hidden"
      >
        <div className="px-6 py-4 border-b border-black/6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 id="titre-saisie-manuelle" className="text-base font-semibold">Saisie manuelle des cours</h3>
              <p className="text-[12px] text-gray-500 mt-0.5">Saisissez seulement des valeurs vérifiées.</p>
            </div>
            <button
              type="button"
              onClick={onFermer}
              aria-label="Fermer"
              className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg hover:bg-gray-100 text-gray-500"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="px-6 py-4 space-y-5 max-h-[60vh] overflow-y-auto">
          {echecs.length > 0 && (
            <GroupeSaisie titre="Données non récupérées" items={echecs} onSaisie={onSaisie} />
          )}
          {nonBranchees.length > 0 && (
            <GroupeSaisie
              titre="Sources non branchées"
              note="Ces sources ne sont pas reliées au site&nbsp;: ce n’est pas un échec."
              items={nonBranchees}
              onSaisie={onSaisie}
            />
          )}
        </div>
        <div className="px-6 py-4 border-t border-black/6 flex gap-2 justify-end">
          <button
            type="button"
            onClick={onFermer}
            className="min-h-11 px-4 text-[13px] text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Ignorer
          </button>
          <button
            type="button"
            onClick={onValider}
            disabled={enCours || items.every((i) => !i.manualValue.trim())}
            className="flex items-center gap-1.5 min-h-11 px-4 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors disabled:opacity-30"
          >
            {enCours ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
            Valider
          </button>
        </div>
      </div>
    </div>
  );
}

function MarketForm({ form, setForm, onSave, onCancel, saving, erreur }: {
  form: typeof emptyForm;
  setForm: (f: typeof emptyForm) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  erreur?: string;
}) {
  const update = (key: string, value: string | number) => {
    setForm({ ...form, [key]: value });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Nom *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            placeholder="Ex.&nbsp;: EUR/XOF"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
          />
        </div>
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Symbole *</label>
          <input
            type="text"
            value={form.symbol}
            onChange={(e) => update('symbol', e.target.value)}
            placeholder="Ex.&nbsp;: EUR/XOF"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
          />
        </div>
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Type *</label>
          <select
            value={form.type}
            onChange={(e) => update('type', e.target.value)}
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden"
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Valeur</label>
          <input
            type="text"
            inputMode="decimal"
            value={form.value}
            onChange={(e) => {
              if (isValidNumberInput(e.target.value)) update('value', e.target.value);
            }}
            placeholder="Ex.&nbsp;: 655,96"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black tabular-nums"
          />
          <p className="text-[10px] text-gray-500 mt-1">La variation sera calculée automatiquement (virgule ou point accepté)</p>
        </div>
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Unité</label>
          <input
            type="text"
            value={form.unit}
            onChange={(e) => update('unit', e.target.value)}
            placeholder="Ex.&nbsp;: FCFA, USD, pts"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
          />
        </div>
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Source</label>
          <input
            type="text"
            value={form.source}
            onChange={(e) => update('source', e.target.value)}
            placeholder="Ex.&nbsp;: BCEAO"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Description pédagogique</label>
          <input
            type="text"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            placeholder="Ex.&nbsp;: Indice regroupant les plus grandes capitalisations d’une place boursière"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
          />
        </div>
        <div>
          <label className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">Lien éducation</label>
          <input
            type="text"
            value={form.education_link}
            onChange={(e) => update('education_link', e.target.value)}
            placeholder="Ex.&nbsp;: /apprendre/bases-finance"
            className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
          />
          <p className="text-[10px] text-gray-500 mt-1">Lien vers la page éducation correspondante</p>
        </div>
      </div>
      {erreur && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-[13px]">
          {erreur}
        </div>
      )}
      <div className="flex gap-2 pt-2">
        <button
          onClick={onSave}
          disabled={saving || !form.name || !form.symbol}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors disabled:opacity-30"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          Enregistrer
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2.5 text-[13px] text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}
