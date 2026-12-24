'use client';

import { useState, useEffect, useCallback } from 'react';
import * as Sentry from '@sentry/nextjs';
import { Save, Plus, Trash2, GripVertical, FileText, Loader2 } from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';

interface LegalSection {
  id: string;
  page_slug: string;
  heading: string;
  text: string;
  display_order: number;
  updated_at: string;
}

const PAGES = [
  { slug: 'mentions-legales', label: 'Mentions légales', route: '/mentions-legales' },
  { slug: 'confidentialite', label: 'Confidentialité', route: '/confidentialite' },
  { slug: 'cgu', label: 'CGU', route: '/cgu' },
  { slug: 'cgv', label: 'CGV', route: '/cgv' },
  { slug: 'cookies', label: 'Cookies', route: '/cookies' },
  { slug: 'publicite', label: 'Publicité', route: '/publicite' },
  { slug: 'about', label: 'À propos', route: '/about' },
  { slug: 'contact', label: 'Contact', route: '/contact' },
];

const TEXTE_VIDE = 'Aucune section pour cette page. Cliquez sur « Ajouter une section » pour commencer.';

export function LegalSectionsManager() {
  const [activeSlug, setActiveSlug] = useState('mentions-legales');
  const [sections, setSections] = useState<LegalSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Echec du chargement de la liste : distinct de la liste vide, pour ne jamais
  // laisser croire que la page n'a aucune section alors que l'appel a rate.
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);

  const activePage = PAGES.find((p) => p.slug === activeSlug)!;

  const fetchSections = useCallback(async (slug: string) => {
    setLoading(true);
    setMessage(null);
    setErreurListe(null);
    setHorsLigne(false);

    const resultat = await appelAdmin<LegalSection[]>(`/api/admin/legal-sections?page=${slug}`);

    if (resultat.ok) {
      setSections(Array.isArray(resultat.donnees) ? resultat.donnees : []);
    } else {
      setSections([]);
      setErreurListe(resultat.message);
      setHorsLigne(resultat.horsLigne);
      Sentry.captureMessage('legal-sections-fetch failed', {
        level: 'error',
        tags: { context: 'legal-sections-fetch' },
        extra: { slug, statut: resultat.statut },
      });
    }

    setLoading(false);
  }, []);

  useEffect(() => { fetchSections(activeSlug); }, [activeSlug, fetchSections]);

  const handleFieldChange = (id: string, field: 'heading' | 'text', value: string) => {
    setSections((prev) => prev.map((s) => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    const resultat = await envoiAdmin('/api/admin/legal-sections', 'PUT', {
      sections: sections.map((s, i) => ({ ...s, display_order: i + 1 })),
    });

    // La route écrit toutes les sections d'un seul geste : en cas d'échec, son
    // message dit que rien n'a été enregistré, et les modifications restent à
    // l'écran pour un nouvel essai.
    if (resultat.ok) {
      await fetchSections(activeSlug);
      setMessage({ type: 'success', text: 'Sections enregistrées.' });
    } else {
      setMessage({ type: 'error', text: resultat.message });
      Sentry.captureMessage('legal-sections-save failed', {
        level: 'error',
        tags: { context: 'legal-sections-save' },
        extra: { slug: activeSlug, statut: resultat.statut },
      });
    }

    setSaving(false);
  };

  const handleAdd = async () => {
    setAdding(true);
    setMessage(null);

    const resultat = await envoiAdmin<LegalSection>('/api/admin/legal-sections', 'POST', {
      page_slug: activeSlug,
      heading: 'Nouvelle section',
      text: '',
      display_order: sections.length + 1,
    });

    if (resultat.ok) {
      // La nouvelle section s'ajoute à la liste affichée, sans la relire :
      // relire effaçait les modifications pas encore enregistrées.
      const creee = resultat.donnees;
      if (creee && typeof creee.id === 'string') {
        setSections((prev) => [...prev, creee]);
      } else {
        await fetchSections(activeSlug);
      }
      setMessage({ type: 'success', text: 'Section ajoutée.' });
    } else {
      setMessage({ type: 'error', text: resultat.message });
      Sentry.captureMessage('legal-sections-add failed', {
        level: 'error',
        tags: { context: 'legal-sections-add' },
        extra: { slug: activeSlug, statut: resultat.statut },
      });
    }

    setAdding(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Mettre cette section à la corbeille\u202f? Vous pourrez l’y remettre en place pendant 30\u00a0jours, depuis Contenu, Corbeille.')) return;
    setDeletingId(id);
    setMessage(null);

    const resultat = await envoiAdmin('/api/admin/legal-sections', 'DELETE', { id });

    if (resultat.ok) {
      // Retirée de la liste affichée, sans la relire : les modifications des
      // autres sections, pas encore enregistrées, restent à l'écran.
      setSections((prev) => prev.filter((s) => s.id !== id));
      setMessage({ type: 'success', text: 'Section mise à la corbeille.' });
    } else {
      setMessage({ type: 'error', text: resultat.message });
      Sentry.captureMessage('legal-sections-delete failed', {
        level: 'error',
        tags: { context: 'legal-sections-delete' },
        extra: { slug: activeSlug, statut: resultat.statut },
      });
    }

    setDeletingId(null);
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= sections.length) return;
    const newSections = [...sections];
    const a = newSections[index];
    const b = newSections[newIndex];
    if (!a || !b) return;
    newSections[index] = b;
    newSections[newIndex] = a;
    setSections(newSections);
  };

  return (
    <div className="space-y-6">
      {/* Page selector */}
      <div>
        <h2 className="text-lg font-bold">Pages éditables</h2>
        <p className="text-[13px] text-gray-500 mb-3">Sélectionnez une page pour modifier ses sections.</p>
        <div className="flex gap-2 flex-wrap">
          {PAGES.map((page) => (
            <button
              key={page.slug}
              onClick={() => setActiveSlug(page.slug)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] transition-all ${
                activeSlug === page.slug
                  ? 'bg-[#111] text-white'
                  : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              {page.label}
            </button>
          ))}
        </div>
      </div>

      {/* Header for active page */}
      {/* Les boutons passent sous le titre quand la place manque (iPhone SE, 24/12/2026). */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{activePage.label}</h3>
          <p className="text-[12px] text-gray-500">
            Page publique&nbsp;: <span className="font-mono">{activePage.route}</span>
            {sections.length === 0 && !loading && !erreurListe && (
              <span className="ml-2 text-amber-600">· Aucune section (contenu vide)</span>
            )}
          </p>
          {activePage.slug === 'contact' && (
            // La page Contact lit chaque coordonnée par son intitulé
            // (src/app/contact/coordonnees.ts) : un intitulé renommé fait
            // revenir la coordonnée écrite dans le code.
            <p className="text-[12px] text-gray-500 mt-1 max-w-prose">
              Chaque intitulé (Adresse, E-mail, Téléphone, Horaires) commande une ligne de la page Contact&nbsp;: gardez-les tels quels. Les horaires s’écrivent «&#8239;Jour&nbsp;: horaire | Jour&nbsp;: horaire&#8239;».
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleAdd}
            disabled={adding}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] whitespace-nowrap bg-white border border-black/6 hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Ajouter une section
          </button>
          <button
            onClick={handleSave}
            disabled={saving || sections.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] whitespace-nowrap bg-[#111] text-white hover:bg-[#333] transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Sauvegarder
          </button>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div className={`px-4 py-3 rounded-lg text-[13px] ${
          message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {message.text}
        </div>
      )}

      {/* Sections */}
      {loading || erreurListe || sections.length === 0 ? (
        <EtatListe
          chargement={loading}
          erreur={erreurListe}
          horsLigne={horsLigne}
          vide={sections.length === 0}
          texteVide={TEXTE_VIDE}
          onReessayer={() => fetchSections(activeSlug)}
        />
      ) : (
      <div className="space-y-4">
        {sections.map((section, index) => (
          <div key={section.id} className="bg-white rounded-xl border border-black/6 p-4 sm:p-5">
            {/* Sur téléphone, flèches et corbeille passent au-dessus des champs, qui prennent
                toute la largeur : à côté, le contenu n'avait que 126 px sur iPhone SE (24/12/2026). */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start">
              {/* Reorder controls */}
              <div className="col-start-1 row-start-1 flex items-center gap-1 sm:flex-col sm:pt-1">
                <GripVertical className="w-4 h-4 text-gray-300" />
                <button
                  type="button"
                  onClick={() => moveSection(index, -1)}
                  disabled={index === 0}
                  className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg text-[16px] text-gray-500 hover:text-black hover:bg-gray-50 disabled:opacity-30"
                  title="Monter"
                  aria-label="Monter la section"
                >
                  <span aria-hidden="true">&uarr;</span>
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(index, 1)}
                  disabled={index === sections.length - 1}
                  className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg text-[16px] text-gray-500 hover:text-black hover:bg-gray-50 disabled:opacity-30"
                  title="Descendre"
                  aria-label="Descendre la section"
                >
                  <span aria-hidden="true">&darr;</span>
                </button>
              </div>

              {/* Fields */}
              <div className="col-span-2 row-start-2 min-w-0 space-y-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                <div>
                  <label htmlFor={`titre-${section.id}`} className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">
                    Titre de la section
                  </label>
                  <input
                    id={`titre-${section.id}`}
                    type="text"
                    value={section.heading}
                    onChange={(e) => handleFieldChange(section.id, 'heading', e.target.value)}
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-2 focus:ring-black/10"
                  />
                </div>
                <div>
                  <label htmlFor={`contenu-${section.id}`} className="text-[11px] text-gray-500 uppercase tracking-wider block mb-1">
                    Contenu
                  </label>
                  <textarea
                    id={`contenu-${section.id}`}
                    value={section.text}
                    onChange={(e) => handleFieldChange(section.id, 'text', e.target.value)}
                    rows={4}
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-2 focus:ring-black/10 resize-y"
                  />
                </div>
              </div>

              {/* Delete */}
              <button
                onClick={() => handleDelete(section.id)}
                disabled={deletingId === section.id}
                className="col-start-2 row-start-1 justify-self-end sm:col-start-3 shrink-0 inline-flex items-center justify-center min-h-11 min-w-11 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                title="Mettre à la corbeille"
                aria-label="Mettre la section à la corbeille"
              >
                {deletingId === section.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
