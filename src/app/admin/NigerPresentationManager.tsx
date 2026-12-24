'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Loader2, Save, MapPin, Upload, Eye, EyeOff, ChevronDown, ChevronUp,
  Globe, Pickaxe,
} from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { ACCEPT_IMAGES, TEXTE_FORMATS, preparerImage } from '@/components/admin/envoi-image';

interface Presentation {
  map_image_url: string;
  map_image_alt: string;
  intro_title: string;
  intro_text: string;
}

interface Fact {
  id: string;
  fact_key: string;
  label: string;
  value: string;
  category: string;
  display_order: number;
  is_visible: boolean;
}

interface Region {
  id: string;
  name: string;
  capital: string;
  population: number;
  area_km2: string;
  economic_activities: string[];
  natural_resources: string[];
  security_level: string;
  security_note: string;
  is_visible: boolean;
}

interface Resource {
  id: string;
  name: string;
  type: string;
  location_name: string;
  estimated_production: string;
  production_unit: string;
  operating_companies: string[];
  economic_importance: string;
  importance_description: string;
  is_visible: boolean;
}

interface DonneesNiger {
  presentation?: Presentation | null;
  facts?: Fact[] | null;
  regions?: Region[] | null;
  resources?: Resource[] | null;
}

type SubTab = 'presentation' | 'facts' | 'regions' | 'resources';

const SUB_TABS: { id: SubTab; label: string; icon: typeof MapPin }[] = [
  { id: 'presentation', label: 'Présentation', icon: MapPin },
  { id: 'facts', label: 'Données clés', icon: Globe },
  { id: 'regions', label: 'Régions', icon: MapPin },
  { id: 'resources', label: 'Ressources', icon: Pickaxe },
];

export function NigerPresentationManager() {
  const [subTab, setSubTab] = useState<SubTab>('presentation');
  const [presentation, setPresentation] = useState<Presentation>({
    map_image_url: '',
    map_image_alt: 'Carte du Niger',
    intro_title: 'République du Niger',
    intro_text: '',
  });
  const [facts, setFacts] = useState<Fact[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(null);
    const resultat = await appelAdmin<DonneesNiger | null>('/api/admin/niger-presentation');
    if (resultat.ok) {
      const donnees = resultat.donnees;
      if (donnees?.presentation) setPresentation(donnees.presentation);
      if (donnees?.facts) setFacts(donnees.facts);
      if (donnees?.regions) setRegions(donnees.regions);
      if (donnees?.resources) setResources(donnees.resources);
      setHorsLigne(false);
    } else {
      setErreur(resultat.message);
      setHorsLigne(resultat.horsLigne);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    const resultat = await envoiAdmin('/api/admin/niger-presentation', 'PUT', {
      presentation, facts, regions, resources,
    });
    if (resultat.ok) {
      setMessage('Sauvegarde réussie');
      setTimeout(() => setMessage(''), 3000);
    } else {
      setMessage(resultat.message);
    }
    setSaving(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setMessage('');
    // Réduite dans le navigateur si besoin : au-delà de 4 Mo, Vercel coupe l'envoi.
    const preparee = await preparerImage(file);
    if (!preparee.ok) {
      setMessage(preparee.message);
      setUploading(false);
      return;
    }
    const formData = new FormData();
    formData.append('file', preparee.fichier);
    // Un envoi de fichier n'est jamais rejoué tout seul : cela créerait un doublon.
    const resultat = await appelAdmin<{ url?: string } | null>('/api/admin/upload', {
      method: 'POST',
      body: formData,
      tentatives: 1,
    });
    if (!resultat.ok) {
      setMessage(resultat.message);
    } else {
      const url = resultat.donnees?.url;
      if (url) {
        setPresentation((prev) => ({ ...prev, map_image_url: url }));
      } else {
        setMessage("L’image n’a pas pu être envoyée\u00a0: le serveur n’a renvoyé aucune adresse.");
      }
    }
    setUploading(false);
  };

  if (loading || erreur) {
    return (
      <EtatListe
        chargement={loading}
        erreur={erreur}
        horsLigne={horsLigne}
        vide={false}
        texteVide="Aucune donnée"
        onReessayer={() => { void charger(); }}
      />
    );
  }

  const visibleCounts = {
    facts: facts.filter((f) => f.is_visible).length,
    regions: regions.filter((r) => r.is_visible).length,
    resources: resources.filter((r) => r.is_visible).length,
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Section Niger</h2>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] disabled:opacity-50 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Sauvegarder tout
        </button>
      </div>

      {message && (
        <div className={`px-4 py-2 rounded-lg text-[13px] ${message.includes('réussie') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {message}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-2 flex-wrap">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] transition-all ${
                subTab === tab.id
                  ? 'bg-[#111] text-white'
                  : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
              {tab.id !== 'presentation' && (
                <span className={`text-[10px] ml-1 ${subTab === tab.id ? 'text-white/60' : 'text-gray-500'}`}>
                  {visibleCounts[tab.id as keyof typeof visibleCounts]}/{
                    tab.id === 'facts' ? facts.length :
                    tab.id === 'regions' ? regions.length :
                    resources.length
                  }
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Presentation tab */}
      {subTab === 'presentation' && (
        <PresentationEditor
          presentation={presentation}
          setPresentation={setPresentation}
          uploading={uploading}
          onImageUpload={handleImageUpload}
        />
      )}

      {/* Facts tab */}
      {subTab === 'facts' && (
        <FactsEditor facts={facts} setFacts={setFacts} />
      )}

      {/* Regions tab */}
      {subTab === 'regions' && (
        <RegionsEditor regions={regions} setRegions={setRegions} />
      )}

      {/* Resources tab */}
      {subTab === 'resources' && (
        <ResourcesEditor resources={resources} setResources={setResources} />
      )}
    </div>
  );
}

/* ─── Visibility Toggle ─────────────────────────────────────────────── */

function VisibilityToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
        visible
          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          : 'bg-red-50 text-red-500 hover:bg-red-100'
      }`}
      title={visible ? 'Visible - cliquer pour masquer' : 'Masqué - cliquer pour afficher'}
    >
      {visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
      {visible ? 'Visible' : 'Masqué'}
    </button>
  );
}

/* ─── Presentation Editor ────────────────────────────────────────────── */

function PresentationEditor({
  presentation, setPresentation, uploading, onImageUpload,
}: {
  presentation: Presentation;
  setPresentation: (fn: (p: Presentation) => Presentation) => void;
  uploading: boolean;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-black/6 p-6 space-y-5">
      <h3 className="text-sm font-semibold">Carte et introduction</h3>

      <div>
        <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-2">Image de la carte</label>
        <div className="flex gap-4 items-start">
          <div className="flex-1">
            <input
              type="text"
              value={presentation.map_image_url}
              onChange={(e) => setPresentation((prev) => ({ ...prev, map_image_url: e.target.value }))}
              placeholder="Adresse de l’image"
              className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:border-black/15"
            />
            <div className="mt-2">
              <label className="flex items-center gap-2 min-h-11 px-3 bg-gray-100 hover:bg-gray-200 rounded-lg text-[12px] cursor-pointer transition-colors w-fit has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                {uploading ? 'Envoi en cours…' : 'Envoyer une image'}
                <input type="file" accept={ACCEPT_IMAGES} onChange={onImageUpload} disabled={uploading} className="sr-only" />
              </label>
              <p className="mt-1 text-[11px] text-gray-500">{TEXTE_FORMATS}</p>
            </div>
          </div>
          {presentation.map_image_url && (
            <div className="w-24 h-20 rounded-lg overflow-hidden bg-gray-100 border border-black/6 shrink-0">
              <Image src={presentation.map_image_url} alt="Carte du Niger" width={96} height={80} className="w-full h-full object-contain" unoptimized />
            </div>
          )}
        </div>
      </div>

      <div>
        <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-2">Texte alternatif de la carte</label>
        <input
          type="text"
          value={presentation.map_image_alt}
          onChange={(e) => setPresentation((prev) => ({ ...prev, map_image_alt: e.target.value }))}
          className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:border-black/15"
        />
      </div>

      <div>
        <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-2">Titre</label>
        <input
          type="text"
          value={presentation.intro_title}
          onChange={(e) => setPresentation((prev) => ({ ...prev, intro_title: e.target.value }))}
          className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:border-black/15"
        />
      </div>

      <div>
        <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-2">Texte d’introduction</label>
        <textarea
          value={presentation.intro_text}
          onChange={(e) => setPresentation((prev) => ({ ...prev, intro_text: e.target.value }))}
          rows={5}
          className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:border-black/15 resize-y"
        />
      </div>
    </div>
  );
}

/* ─── Facts Editor ───────────────────────────────────────────────────── */

function FactsEditor({ facts, setFacts }: { facts: Fact[]; setFacts: (f: Fact[]) => void }) {
  const update = (id: string, field: string, value: string | number | boolean) => {
    setFacts(facts.map((f) => (f.id === id ? { ...f, [field]: value } : f)));
  };

  const toggleAll = (visible: boolean) => {
    setFacts(facts.map((f) => ({ ...f, is_visible: visible })));
  };

  return (
    <div className="bg-white rounded-xl border border-black/6 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Données clés</h3>
          <p className="text-[12px] text-gray-500 mt-0.5">Modifiez les labels, valeurs et visibilité des données affichées.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => toggleAll(true)} className="text-[11px] px-2 py-1 rounded-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
            Tout afficher
          </button>
          <button onClick={() => toggleAll(false)} className="text-[11px] px-2 py-1 rounded-sm bg-red-50 text-red-500 hover:bg-red-100">
            Tout masquer
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {facts.map((fact) => (
          <div
            key={fact.id}
            className={`grid grid-cols-12 gap-3 items-center p-3 rounded-lg border transition-colors ${
              fact.is_visible ? 'bg-background border-black/4' : 'bg-red-50/30 border-red-100/50'
            }`}
          >
            <div className="col-span-1">
              <VisibilityToggle
                visible={fact.is_visible}
                onToggle={() => update(fact.id, 'is_visible', !fact.is_visible)}
              />
            </div>
            <div className="col-span-2">
              <span className="text-[10px] uppercase tracking-wider text-gray-500">{fact.fact_key}</span>
            </div>
            <div className="col-span-3">
              <input
                type="text"
                value={fact.label}
                onChange={(e) => update(fact.id, 'label', e.target.value)}
                className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden focus:border-black/15"
                placeholder="Label"
              />
            </div>
            <div className="col-span-3">
              <input
                type="text"
                value={fact.value}
                onChange={(e) => update(fact.id, 'value', e.target.value)}
                className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden focus:border-black/15"
                placeholder="Valeur"
              />
            </div>
            <div className="col-span-2">
              <select
                value={fact.category}
                onChange={(e) => update(fact.id, 'category', e.target.value)}
                className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[12px] bg-white focus:outline-hidden"
              >
                <option value="general">Général</option>
                <option value="economie">Économie</option>
                <option value="demographie">Démographie</option>
                <option value="geographie">Géographie</option>
              </select>
            </div>
            <div className="col-span-1">
              <input
                type="number"
                value={fact.display_order}
                onChange={(e) => update(fact.id, 'display_order', parseInt(e.target.value) || 0)}
                className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[12px] bg-white focus:outline-hidden text-center"
                title="Ordre"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Regions Editor ─────────────────────────────────────────────────── */

function RegionsEditor({ regions, setRegions }: { regions: Region[]; setRegions: (r: Region[]) => void }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const update = (id: string, field: string, value: string | number | boolean | string[]) => {
    setRegions(regions.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const toggleAll = (visible: boolean) => {
    setRegions(regions.map((r) => ({ ...r, is_visible: visible })));
  };

  const SECURITY_LABELS: Record<string, string> = {
    stable: 'Stable',
    moderate: 'Modéré',
    elevated: 'Vigilance',
    critical: 'Critique',
  };

  return (
    <div className="bg-white rounded-xl border border-black/6 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Régions du Niger</h3>
          <p className="text-[12px] text-gray-500 mt-0.5">Gérez les informations et la visibilité de chaque région.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => toggleAll(true)} className="text-[11px] px-2 py-1 rounded-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
            Tout afficher
          </button>
          <button onClick={() => toggleAll(false)} className="text-[11px] px-2 py-1 rounded-sm bg-red-50 text-red-500 hover:bg-red-100">
            Tout masquer
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {regions.map((region) => {
          const isExpanded = expandedId === region.id;
          return (
            <div
              key={region.id}
              className={`rounded-lg border transition-colors ${
                !region.is_visible ? 'bg-red-50/30 border-red-100/50' : 'bg-background border-black/4'
              }`}
            >
              {/* Row header */}
              <div className="flex items-center gap-3 px-4 py-3">
                <VisibilityToggle
                  visible={region.is_visible}
                  onToggle={() => update(region.id, 'is_visible', !region.is_visible)}
                />
                <div className="flex-1 min-w-0">
                  <span className="text-[13px] font-medium">{region.name}</span>
                  <span className="text-[11px] text-gray-500 ml-2">Capitale&nbsp;: {region.capital}</span>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded ${
                  region.security_level === 'stable' ? 'bg-emerald-50 text-emerald-700' :
                  region.security_level === 'moderate' ? 'bg-amber-50 text-amber-700' :
                  region.security_level === 'elevated' ? 'bg-orange-50 text-orange-700' :
                  region.security_level === 'critical' ? 'bg-red-50 text-red-700' :
                  'bg-gray-50 text-gray-600'
                }`}>
                  {SECURITY_LABELS[region.security_level] || region.security_level}
                </span>
                <button
                  onClick={() => setExpandedId(isExpanded ? null : region.id)}
                  className="p-1.5 rounded-sm hover:bg-gray-200 text-gray-500 transition-colors"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {/* Expanded edit form */}
              {isExpanded && (
                <div className="px-4 pb-4 space-y-3 border-t border-black/4 pt-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Nom</label>
                      <input
                        type="text"
                        value={region.name}
                        onChange={(e) => update(region.id, 'name', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Capitale</label>
                      <input
                        type="text"
                        value={region.capital}
                        onChange={(e) => update(region.id, 'capital', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Population</label>
                      <input
                        type="number"
                        value={region.population}
                        onChange={(e) => update(region.id, 'population', parseInt(e.target.value) || 0)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Superficie (km²)</label>
                      <input
                        type="text"
                        value={region.area_km2}
                        onChange={(e) => update(region.id, 'area_km2', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Niveau de sécurité</label>
                      <select
                        value={region.security_level}
                        onChange={(e) => update(region.id, 'security_level', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      >
                        <option value="stable">Stable</option>
                        <option value="moderate">Modéré</option>
                        <option value="elevated">Vigilance</option>
                        <option value="critical">Critique</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Note sécurité</label>
                      <input
                        type="text"
                        value={region.security_note}
                        onChange={(e) => update(region.id, 'security_note', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Activités économiques (séparées par virgule)</label>
                      <input
                        type="text"
                        value={region.economic_activities.join(', ')}
                        onChange={(e) => update(region.id, 'economic_activities', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Ressources naturelles (séparées par virgule)</label>
                      <input
                        type="text"
                        value={region.natural_resources.join(', ')}
                        onChange={(e) => update(region.id, 'natural_resources', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {regions.length === 0 && (
        <p className="text-center py-8 text-sm text-gray-500">Aucune région</p>
      )}
    </div>
  );
}

/* ─── Resources Editor ───────────────────────────────────────────────── */

function ResourcesEditor({ resources, setResources }: { resources: Resource[]; setResources: (r: Resource[]) => void }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const update = (id: string, field: string, value: string | boolean | string[]) => {
    setResources(resources.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const toggleAll = (visible: boolean) => {
    setResources(resources.map((r) => ({ ...r, is_visible: visible })));
  };

  const IMPORTANCE_LABELS: Record<string, string> = {
    critique: 'Critique',
    majeure: 'Majeure',
    moderee: 'Modérée',
  };

  // Le type tel qu'on le lit : « petrole » est le code enregistré, « Pétrole » le mot.
  const TYPES_DE_RESSOURCE: Record<string, string> = {
    uranium: 'Uranium',
    petrole: 'Pétrole',
    or: 'Or',
    charbon: 'Charbon',
    autre: 'Autre',
  };

  return (
    <div className="bg-white rounded-xl border border-black/6 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Ressources stratégiques</h3>
          <p className="text-[12px] text-gray-500 mt-0.5">Gérez les ressources naturelles et leur visibilité.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => toggleAll(true)} className="text-[11px] px-2 py-1 rounded-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
            Tout afficher
          </button>
          <button onClick={() => toggleAll(false)} className="text-[11px] px-2 py-1 rounded-sm bg-red-50 text-red-500 hover:bg-red-100">
            Tout masquer
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {resources.map((res) => {
          const isExpanded = expandedId === res.id;
          return (
            <div
              key={res.id}
              className={`rounded-lg border transition-colors ${
                !res.is_visible ? 'bg-red-50/30 border-red-100/50' : 'bg-background border-black/4'
              }`}
            >
              <div className="flex items-center gap-3 px-4 py-3">
                <VisibilityToggle
                  visible={res.is_visible}
                  onToggle={() => update(res.id, 'is_visible', !res.is_visible)}
                />
                <div className="flex-1 min-w-0">
                  <span className="text-[13px] font-medium">{res.name}</span>
                  <span className="text-[11px] text-gray-500 ml-2">{res.location_name}</span>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded border font-medium ${
                  res.economic_importance === 'critique' ? 'bg-red-50 text-red-700 border-red-100' :
                  res.economic_importance === 'majeure' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                  'bg-blue-50 text-blue-700 border-blue-100'
                }`}>
                  {IMPORTANCE_LABELS[res.economic_importance] || res.economic_importance}
                </span>
                <span className="text-[11px] text-gray-500">{TYPES_DE_RESSOURCE[res.type] || res.type}</span>
                <button
                  onClick={() => setExpandedId(isExpanded ? null : res.id)}
                  className="p-1.5 rounded-sm hover:bg-gray-200 text-gray-500 transition-colors"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {isExpanded && (
                <div className="px-4 pb-4 space-y-3 border-t border-black/4 pt-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Nom</label>
                      <input
                        type="text"
                        value={res.name}
                        onChange={(e) => update(res.id, 'name', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Type</label>
                      <select
                        value={res.type}
                        onChange={(e) => update(res.id, 'type', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      >
                        {Object.entries(TYPES_DE_RESSOURCE).map(([code, libelle]) => (
                          <option key={code} value={code}>{libelle}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Localisation</label>
                      <input
                        type="text"
                        value={res.location_name}
                        onChange={(e) => update(res.id, 'location_name', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Importance</label>
                      <select
                        value={res.economic_importance}
                        onChange={(e) => update(res.id, 'economic_importance', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      >
                        <option value="critique">Critique</option>
                        <option value="majeure">Majeure</option>
                        <option value="moderee">Modérée</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Production estimée</label>
                      <input
                        type="text"
                        value={res.estimated_production}
                        onChange={(e) => update(res.id, 'estimated_production', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Unité production</label>
                      <input
                        type="text"
                        value={res.production_unit}
                        onChange={(e) => update(res.id, 'production_unit', e.target.value)}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Entreprises (séparées par virgule)</label>
                      <input
                        type="text"
                        value={res.operating_companies.join(', ')}
                        onChange={(e) => update(res.id, 'operating_companies', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                        className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-gray-500 block mb-1">Description importance</label>
                    <textarea
                      value={res.importance_description}
                      onChange={(e) => update(res.id, 'importance_description', e.target.value)}
                      rows={2}
                      className="w-full border border-black/8 rounded-sm px-2 py-1.5 text-[13px] bg-white focus:outline-hidden resize-y"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {resources.length === 0 && (
        <p className="text-center py-8 text-sm text-gray-500">Aucune ressource</p>
      )}
    </div>
  );
}
