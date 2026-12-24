'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Plus, Pencil, Trash2, Save, X, Loader2, GripVertical,
  Eye, EyeOff, Building2, ImageIcon,
} from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';

interface Enterprise {
  id: string;
  name: string;
  slug: string | null;
  sector: string;
  description: string;
  logo_url: string | null;
  image_url: string | null;
  display_order: number;
  is_visible: boolean;
  is_featured?: boolean;
  full_name: string | null;
  founded_year: number | null;
  headquarters: string | null;
  employees: string | null;
  revenue: string | null;
  ownership: string | null;
  website: string | null;
  detailed_description: string | null;
  created_at: string;
  updated_at: string;
}

/** Le formulaire : l'ordre peut rester vide pendant la saisie (null), il n'est alors pas envoyé tel quel. */
type FormData = Omit<Enterprise, 'id' | 'created_at' | 'updated_at' | 'display_order'> & {
  display_order: number | null;
};

/**
 * L'ordre envoyé à la création : celui du formulaire, ou la fin de la liste
 * s'il est vide. Avant le 23/12/2026, la fin de la liste écrasait toujours
 * l'ordre tapé.
 */
export function ordreACreer(saisi: number | null, nombreDeFiches: number): number {
  return saisi ?? nombreDeFiches + 1;
}

/** Ce qu'un champ d'ordre tapé veut dire : un entier, ou rien (null) s'il est vide ou illisible. */
export function lireOrdre(valeur: string): number | null {
  if (valeur.trim() === '') return null;
  const n = Number.parseInt(valeur, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const SECTORS = [
  'Mines & Ressources',
  'Pétrole & Énergie',
  'Électricité & Énergie',
  'Télécommunications',
  'Banque & Finance',
  'Agriculture & Agroalimentaire',
  'Transport & Logistique',
  'BTP & Infrastructures',
  'Commerce & Distribution',
  'Industrie',
  'Services',
  'Autre',
];

const emptyForm: FormData = {
  name: '',
  slug: null,
  sector: '',
  description: '',
  logo_url: null,
  image_url: null,
  // Vide : la fiche créée va en fin de liste (ordreACreer).
  display_order: null,
  is_visible: true,
  is_featured: false,
  full_name: null,
  founded_year: null,
  headquarters: null,
  employees: null,
  revenue: null,
  ownership: null,
  website: null,
  detailed_description: null,
};

export function StrategicEnterprisesManager() {
  const [items, setItems] = useState<Enterprise[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<FormData>({ ...emptyForm });
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [erreurAction, setErreurAction] = useState('');

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setErreurListe(null);
    setHorsLigne(false);
    const resultat = await appelAdmin<Enterprise[]>('/api/admin/strategic-enterprises');
    if (resultat.ok) {
      setItems(Array.isArray(resultat.donnees) ? resultat.donnees : []);
    } else {
      setErreurListe(resultat.message);
      setHorsLigne(resultat.horsLigne);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const handleCreate = async () => {
    if (!form.name || !form.sector) return;
    setSaving(true);
    setErreurAction('');
    const resultat = await envoiAdmin<{ avertissement?: string }>('/api/admin/strategic-enterprises', 'POST', {
      ...form,
      display_order: ordreACreer(form.display_order, items.length),
    });
    if (resultat.ok) {
      setShowCreate(false);
      setForm({ ...emptyForm });
      // La fiche est créée ; seule la vedette a pu échouer : le serveur le dit.
      const avertissement = resultat.donnees?.avertissement;
      if (typeof avertissement === 'string' && avertissement) setErreurAction(avertissement);
      await fetchItems();
    } else {
      setErreurAction(resultat.message);
    }
    setSaving(false);
  };

  const handleUpdate = async () => {
    if (!editingId || !form.name || !form.sector) return;
    setSaving(true);
    setErreurAction('');
    // Un ordre vidé n'est pas envoyé : la fiche garde le sien.
    const { display_order, ...reste } = form;
    const resultat = await envoiAdmin('/api/admin/strategic-enterprises', 'PUT', {
      id: editingId,
      ...reste,
      ...(display_order === null ? {} : { display_order }),
    });
    if (resultat.ok) {
      setEditingId(null);
      setForm({ ...emptyForm });
      await fetchItems();
    } else {
      setErreurAction(resultat.message);
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    setErreurAction('');
    const resultat = await envoiAdmin(`/api/admin/strategic-enterprises?id=${id}`, 'DELETE');
    if (resultat.ok) {
      setDeleteConfirm(null);
      await fetchItems();
    } else {
      setErreurAction(resultat.message);
    }
    setSaving(false);
  };

  const handleToggleVisibility = async (item: Enterprise) => {
    setErreurAction('');
    const resultat = await envoiAdmin('/api/admin/strategic-enterprises', 'PUT', {
      id: item.id,
      is_visible: !item.is_visible,
    });
    if (resultat.ok) {
      await fetchItems();
    } else {
      setErreurAction(resultat.message);
    }
  };

  const startEdit = (item: Enterprise) => {
    setEditingId(item.id);
    setShowCreate(false);
    setForm({
      name: item.name,
      slug: item.slug,
      sector: item.sector,
      description: item.description,
      logo_url: item.logo_url,
      image_url: item.image_url,
      display_order: item.display_order,
      is_visible: item.is_visible,
      is_featured: item.is_featured ?? false,
      full_name: item.full_name,
      founded_year: item.founded_year,
      headquarters: item.headquarters,
      employees: item.employees,
      revenue: item.revenue,
      ownership: item.ownership,
      website: item.website,
      detailed_description: item.detailed_description,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setShowCreate(false);
    setForm({ ...emptyForm });
  };

  // ─── Form UI (shared between create & edit) ─────────────────────────────

  const renderForm = (onSubmit: () => void, submitLabel: string) => (
    <div className="bg-white border border-black/6 rounded-xl p-6 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Nom *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Ex.&nbsp;: SOMAÏR"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Secteur *</label>
          <select
            value={form.sector}
            onChange={(e) => setForm({ ...form, sector: e.target.value })}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900 bg-white"
          >
            <option value="">Choisir un secteur</option>
            {SECTORS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Nom complet</label>
          <input
            type="text"
            value={form.full_name || ''}
            onChange={(e) => setForm({ ...form, full_name: e.target.value || null })}
            placeholder="Ex.&nbsp;: Société des mines de l’Aïr"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Adresse de la fiche</label>
          <input
            type="text"
            value={form.slug || ''}
            onChange={(e) => setForm({ ...form, slug: e.target.value || null })}
            placeholder="Créée à partir du nom si vide"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
      </div>

      <div>
        <label className="block text-[13px] font-medium text-gray-700 mb-1">Description courte</label>
        <textarea
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={2}
          placeholder="Résumé court affiché dans la liste…"
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900 resize-none"
        />
      </div>

      <div>
        <label className="block text-[13px] font-medium text-gray-700 mb-1">Description détaillée</label>
        <textarea
          value={form.detailed_description || ''}
          onChange={(e) => setForm({ ...form, detailed_description: e.target.value || null })}
          rows={4}
          placeholder="Description complète affichée sur la page de l’entreprise…"
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900 resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Siège social</label>
          <input
            type="text"
            value={form.headquarters || ''}
            onChange={(e) => setForm({ ...form, headquarters: e.target.value || null })}
            placeholder="Ex.&nbsp;: Niamey, Niger"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Année de fondation</label>
          <input
            type="number"
            value={form.founded_year || ''}
            onChange={(e) => setForm({ ...form, founded_year: parseInt(e.target.value) || null })}
            placeholder="Ex.&nbsp;: 1968"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Employés</label>
          <input
            type="text"
            value={form.employees || ''}
            onChange={(e) => setForm({ ...form, employees: e.target.value || null })}
            placeholder="Ex.&nbsp;: environ 1&#8239;500"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Actionnariat</label>
          <input
            type="text"
            value={form.ownership || ''}
            onChange={(e) => setForm({ ...form, ownership: e.target.value || null })}
            placeholder="Ex.&nbsp;: État du Niger, 100&nbsp;%"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Chiffre d’affaires</label>
          <input
            type="text"
            value={form.revenue || ''}
            onChange={(e) => setForm({ ...form, revenue: e.target.value || null })}
            placeholder="Ex.&nbsp;: 150&nbsp;milliards de&nbsp;FCFA"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Site web</label>
          <input
            type="url"
            value={form.website || ''}
            onChange={(e) => setForm({ ...form, website: e.target.value || null })}
            placeholder="https://…"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Adresse du logo</label>
          <input
            type="url"
            value={form.logo_url || ''}
            onChange={(e) => setForm({ ...form, logo_url: e.target.value || null })}
            placeholder="https://…"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Adresse de l’image (bannière)</label>
          <input
            type="url"
            value={form.image_url || ''}
            onChange={(e) => setForm({ ...form, image_url: e.target.value || null })}
            placeholder="https://…"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1">Ordre d’affichage</label>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={form.display_order ?? ''}
            onChange={(e) => setForm({ ...form, display_order: lireOrdre(e.target.value) })}
            placeholder={editingId ? 'Inchangé si vide' : 'En fin de liste si vide'}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[14px] focus:outline-hidden focus:ring-2 focus:ring-gray-900"
          />
        </div>
        <div className="flex items-end pb-1 gap-6 flex-wrap">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_visible}
              onChange={(e) => setForm({ ...form, is_visible: e.target.checked })}
              className="w-4 h-4 rounded-sm border-gray-300"
            />
            <span className="text-[13px] text-gray-700">Visible sur le site</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_featured ?? false}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
              className="w-4 h-4 rounded-sm border-gray-300 accent-[#8a8e95]"
            />
            <span className="text-[13px] text-gray-700">Vedette de l’atlas (une seule à la fois)</span>
          </label>
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <button
          onClick={onSubmit}
          disabled={saving || !form.name || !form.sector}
          className="flex items-center gap-2 px-4 py-2 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] disabled:opacity-50 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {submitLabel}
        </button>
        <button
          onClick={cancelEdit}
          className="flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-[13px] hover:bg-gray-50 transition-colors"
        >
          <X className="w-4 h-4" />
          Annuler
        </button>
      </div>
    </div>
  );

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building2 className="w-5 h-5 text-gray-500" />
          <div>
            <h2 className="text-lg font-bold text-gray-900">Entreprises stratégiques</h2>
            <p className="text-[13px] text-gray-500">
              {erreurListe
                ? 'Liste indisponible pour le moment'
                : items.length === 0
                  ? 'Aucune entreprise affichée sur la page Entreprises'
                  : `${items.length} entreprise${items.length > 1 ? 's' : ''}, affichée${items.length > 1 ? 's' : ''} sur la page Entreprises`}
            </p>
          </div>
        </div>
        {!showCreate && !editingId && (
          <button
            onClick={() => { setShowCreate(true); setForm({ ...emptyForm, display_order: items.length + 1 }); }}
            className="flex items-center gap-2 px-4 py-2 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        )}
      </div>

      {/* Échec d'une écriture : créer, modifier, supprimer, masquer */}
      {erreurAction && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-[13px] text-red-700">
          {erreurAction}
        </div>
      )}

      {/* Create form */}
      {showCreate && renderForm(handleCreate, 'Créer')}

      {/* Chargement, échec du chargement, ou liste vraiment vide */}
      {(loading || erreurListe !== null || (items.length === 0 && !showCreate)) && (
        <EtatListe
          chargement={loading}
          erreur={erreurListe}
          horsLigne={horsLigne}
          vide={items.length === 0}
          texteVide="Aucune entreprise stratégique"
          actionVide={
            <p className="text-gray-500 text-[13px]">Touchez «&#8239;Ajouter&#8239;» pour commencer.</p>
          }
          onReessayer={fetchItems}
        />
      )}

      {/* List */}
      {!loading && !erreurListe && items.map((item) => (
        <div key={item.id}>
          {editingId === item.id ? (
            renderForm(handleUpdate, 'Enregistrer')
          ) : (
            // Sur téléphone, les boutons passent sur une ligne à eux, sous la fiche : sur une seule
            // ligne, il ne restait rien au nom sur iPhone SE (24/12/2026).
            <div className={`bg-white border border-black/6 rounded-xl p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-start gap-3 sm:gap-4 transition-opacity ${!item.is_visible ? 'opacity-60' : ''}`}>
              {/* Drag handle + order */}
              <div className="flex flex-col items-center gap-1 pt-1">
                <GripVertical className="w-4 h-4 text-gray-300" />
                <span className="text-[11px] text-gray-500 font-mono">{item.display_order}</span>
              </div>

              {/* Logo or placeholder */}
              <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center shrink-0 overflow-hidden">
                {item.logo_url ? (
                  <Image src={item.logo_url} alt={item.name} width={48} height={48} className="w-full h-full object-contain p-1" />
                ) : (
                  <Building2 className="w-6 h-6 text-gray-300" />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h3 className="text-[15px] font-semibold text-gray-900 break-words min-w-0">{item.name}</h3>
                  {item.is_featured && (
                    <span className="px-2 py-0.5 bg-[#8a8e95]/15 text-[#5f636b] text-[11px] font-bold rounded-full uppercase tracking-wider">
                      Vedette
                    </span>
                  )}
                  <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-[11px] rounded-full whitespace-nowrap">
                    {item.sector}
                  </span>
                  {!item.is_visible && (
                    <span className="px-2 py-0.5 bg-red-50 text-red-500 text-[11px] rounded-full">Masqué</span>
                  )}
                </div>
                <p className="text-[13px] text-gray-500 line-clamp-2">{item.description}</p>
                {item.image_url && (
                  <div className="flex items-center gap-1 mt-1 text-[11px] text-gray-500">
                    <ImageIcon className="w-3 h-3" />
                    Image configurée
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex w-full sm:w-auto items-center justify-end gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleVisibility(item)}
                  title={item.is_visible ? 'Masquer' : 'Afficher'}
                  aria-label={item.is_visible ? 'Masquer la fiche sur le site' : 'Afficher la fiche sur le site'}
                  className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  {item.is_visible ? <Eye className="w-4 h-4" aria-hidden="true" /> : <EyeOff className="w-4 h-4" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  title="Modifier"
                  aria-label="Modifier l’entreprise"
                  className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
                {deleteConfirm === item.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={saving}
                      className="min-h-11 px-3 bg-red-500 text-white rounded-lg text-[13px] hover:bg-red-600 disabled:opacity-50"
                    >
                      Supprimer
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm(null)}
                      className="min-h-11 px-3 border border-gray-200 text-gray-600 rounded-lg text-[13px] hover:bg-gray-50"
                    >
                      Non
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(item.id)}
                    aria-label="Mettre la fiche à la corbeille"
                    title="Mettre à la corbeille"
                    className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
