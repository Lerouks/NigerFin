'use client';

import { useState, useEffect, useCallback } from 'react';
import * as Sentry from '@sentry/nextjs';
import {
  Loader2, Plus, Pencil, Trash2, Check, X, ChevronLeft, Eye, EyeOff,
  BookOpen,
} from 'lucide-react';
import { useToast } from '@/components/Toast';
import { typographieFr, premierDuMois } from '@/lib/typographie-fr';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { minutesDeLecture } from '@/lib/apprendre/lecture';
import { lireQuiz } from '@/lib/apprendre/quiz';

interface Category {
  id: string;
  slug: string;
  title: string;
  icon: string;
  description: string;
  available: boolean;
  sort_order: number;
  lesson_count: number;
}

interface Lesson {
  id: string;
  category_id: string;
  title: string;
  duration: string;
  access_level: 'free' | 'premium';
  sort_order: number;
  content: string;
  slug: string | null;
  published_at: string | null;
  quiz: unknown;
}

/**
 * Le formulaire d'une leçon. La durée n'est plus saisie : le serveur la calcule
 * sur la longueur du texte. La publication est une date : vide, la leçon reste
 * cachée ; dans le futur, elle paraît seule à cette date (une leçon par
 * semaine, décision du propriétaire du 25/11/2026).
 */
interface FormulaireLecon {
  title: string;
  access_level: string;
  sort_order: number;
  content: string;
  slug: string;
  publie: boolean;
  datePublication: string;
  question: string;
  choix: [string, string, string];
  bonne: number;
  explication: string;
}

const FORMULAIRE_VIDE: FormulaireLecon = {
  title: '', access_level: 'free', sort_order: 0, content: '', slug: '',
  publie: false, datePublication: '', question: '', choix: ['', '', ''], bonne: 0, explication: '',
};

/** « 2026-11-25T14:30 » pour un champ date et heure, à l'heure de l'appareil. */
function versChampDate(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Où en est une leçon : publiée, programmée ou cachée. */
function etatPublication(lesson: Lesson): { libelle: string; classe: string } {
  if (!lesson.published_at) return { libelle: 'Cachée', classe: 'bg-gray-100 text-gray-600' };
  const date = new Date(lesson.published_at);
  if (date.getTime() > Date.now()) {
    return {
      libelle: `Programmée le ${premierDuMois(date.toLocaleDateString('fr-FR', { timeZone: 'Africa/Niamey', day: 'numeric', month: 'short' }))}`,
      classe: 'bg-amber-50 text-amber-800',
    };
  }
  return { libelle: 'Publiée', classe: 'bg-emerald-50 text-emerald-800' };
}

/** Ce qu'un appel raté rapporte : la phrase à afficher et le code du serveur. */
interface Echec {
  message: string;
  statut: number;
}

const ACCESS_LEVELS = [
  { value: 'free', label: 'Gratuit', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'premium', label: 'NFI+', color: 'bg-blue-100 text-blue-700' },
];

// La base garde le nom de l'icône (« PiggyBank ») ; le choix se lit en français.
const ICONS: { value: string; label: string }[] = [
  { value: 'BookOpen', label: 'Livre ouvert' },
  { value: 'TrendingUp', label: 'Courbe en hausse' },
  { value: 'BarChart3', label: 'Histogramme' },
  { value: 'LineChart', label: 'Graphique en courbe' },
  { value: 'Landmark', label: 'Institution' },
  { value: 'PiggyBank', label: 'Tirelire' },
  { value: 'Wallet', label: 'Portefeuille' },
  { value: 'Globe', label: 'Globe' },
  { value: 'Scale', label: 'Balance' },
  { value: 'Coins', label: 'Pièces' },
  { value: 'Building2', label: 'Immeuble' },
  { value: 'Briefcase', label: 'Mallette' },
  { value: 'ShieldCheck', label: 'Bouclier' },
  { value: 'Banknote', label: 'Billet' },
  { value: 'Clock', label: 'Horloge' },
];

export function EducationManager() {
  const { show: showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

  // Echec du chargement d'une liste : distinct de la liste vide, pour ne jamais
  // laisser croire qu'il n'y a aucune categorie alors que l'appel a rate.
  const [erreurCategories, setErreurCategories] = useState<string | null>(null);
  const [horsLigneCategories, setHorsLigneCategories] = useState(false);
  const [chargementLecons, setChargementLecons] = useState(true);
  const [erreurLecons, setErreurLecons] = useState<string | null>(null);
  const [horsLigneLecons, setHorsLigneLecons] = useState(false);

  // Qual H-1 : helper centralise au lieu de catches vides.
  const signalerEchec = useCallback((contexte: string, echec: Echec) => {
    Sentry.captureMessage(`education-${contexte} failed`, {
      level: 'error',
      tags: { context: `education-manager-${contexte}` },
      extra: { statut: echec.statut, message: echec.message },
    });
  }, []);

  // Une ecriture qui echoue doit se voir : Sentry pour nous, message pour lui.
  const echecEcriture = useCallback(
    (contexte: string, echec: Echec) => {
      signalerEchec(contexte, echec);
      showToast(echec.message, 'error');
    },
    [signalerEchec, showToast],
  );

  // Category form
  const [showCatForm, setShowCatForm] = useState(false);
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState({ title: '', slug: '', icon: 'BookOpen', description: '', available: true, sort_order: 0 });

  // Lesson form
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [editLessonId, setEditLessonId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState<FormulaireLecon>(FORMULAIRE_VIDE);

  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchCategories = useCallback(async () => {
    setLoading(true);

    const resultat = await appelAdmin<Category[]>('/api/admin/education/categories');

    if (resultat.ok) {
      setCategories(Array.isArray(resultat.donnees) ? resultat.donnees : []);
      setErreurCategories(null);
      setHorsLigneCategories(false);
    } else {
      setCategories([]);
      setErreurCategories(resultat.message);
      setHorsLigneCategories(resultat.horsLigne);
      signalerEchec('categories-fetch', resultat);
    }

    setLoading(false);
  }, [signalerEchec]);

  const fetchLessons = useCallback(async (categoryId: string) => {
    setChargementLecons(true);

    const resultat = await appelAdmin<Lesson[]>(`/api/admin/education/lessons?category_id=${categoryId}`);

    if (resultat.ok) {
      setLessons(Array.isArray(resultat.donnees) ? resultat.donnees : []);
      setErreurLecons(null);
      setHorsLigneLecons(false);
    } else {
      setLessons([]);
      setErreurLecons(resultat.message);
      setHorsLigneLecons(resultat.horsLigne);
      signalerEchec('lecons-fetch', resultat);
    }

    setChargementLecons(false);
  }, [signalerEchec]);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);
  useEffect(() => { if (selectedCategory) fetchLessons(selectedCategory.id); }, [selectedCategory, fetchLessons]);

  // ── Category CRUD ──
  const handleSaveCategory = async () => {
    setSaving(true);

    const method = editCatId ? 'PUT' : 'POST';
    const body = editCatId ? { id: editCatId, ...catForm } : catForm;
    const resultat = await envoiAdmin('/api/admin/education/categories', method, body);

    if (resultat.ok) {
      resetCatForm();
      fetchCategories();
    } else {
      echecEcriture('categorie-enregistrement', resultat);
    }

    setSaving(false);
  };

  const handleDeleteCategory = async (id: string) => {
    const resultat = await envoiAdmin(`/api/admin/education/categories?id=${id}`, 'DELETE');

    if (resultat.ok) {
      setDeleteConfirm(null);
      if (selectedCategory?.id === id) setSelectedCategory(null);
      fetchCategories();
      showToast(typographieFr('Catégorie mise à la corbeille, avec ses leçons. Vous pouvez tout remettre en place pendant 30 jours, depuis Contenu, Corbeille.'), 'success');
    } else {
      echecEcriture('categorie-suppression', resultat);
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditCatId(cat.id);
    setShowCatForm(true);
    setCatForm({ title: cat.title, slug: cat.slug, icon: cat.icon, description: cat.description || '', available: cat.available, sort_order: cat.sort_order });
  };

  const resetCatForm = () => {
    setEditCatId(null);
    setShowCatForm(false);
    setCatForm({ title: '', slug: '', icon: 'BookOpen', description: '', available: true, sort_order: 0 });
  };

  const toggleCategoryAvailable = async (cat: Category) => {
    const resultat = await envoiAdmin('/api/admin/education/categories', 'PUT', {
      id: cat.id,
      available: !cat.available,
    });

    if (resultat.ok) {
      fetchCategories();
    } else {
      echecEcriture('categorie-visibilite', resultat);
    }
  };

  // ── Lesson CRUD ──
  const handleSaveLesson = async () => {
    if (!selectedCategory) return;
    setSaving(true);

    // La question de fin : les réponses remplies, dans l'ordre, et la bonne parmi elles.
    let quiz: unknown = null;
    if (lessonForm.question.trim()) {
      const remplies = lessonForm.choix.map((texte, i) => ({ texte: texte.trim(), i })).filter((c) => c.texte);
      const bonne = remplies.findIndex((c) => c.i === lessonForm.bonne);
      if (remplies.length < 2 || bonne === -1 || !lessonForm.explication.trim()) {
        showToast('Question de fin incomplète\u00a0: au moins deux réponses, la bonne réponse cochée et une explication.', 'error');
        setSaving(false);
        return;
      }
      quiz = [{ question: lessonForm.question.trim(), choix: remplies.map((c) => c.texte), bonne, explication: lessonForm.explication.trim() }];
    }
    const champs = {
      title: lessonForm.title,
      access_level: lessonForm.access_level,
      sort_order: lessonForm.sort_order,
      content: lessonForm.content,
      slug: lessonForm.slug.trim(),
      published_at: lessonForm.publie && lessonForm.datePublication ? new Date(lessonForm.datePublication).toISOString() : null,
      quiz,
    };
    const method = editLessonId ? 'PUT' : 'POST';
    const body = editLessonId
      ? { id: editLessonId, ...champs }
      : { category_id: selectedCategory.id, ...champs };
    const resultat = await envoiAdmin('/api/admin/education/lessons', method, body);

    if (resultat.ok) {
      resetLessonForm();
      fetchLessons(selectedCategory.id);
      fetchCategories();
    } else {
      echecEcriture('lecon-enregistrement', resultat);
    }

    setSaving(false);
  };

  const handleDeleteLesson = async (id: string) => {
    if (!selectedCategory) return;

    const resultat = await envoiAdmin(`/api/admin/education/lessons?id=${id}`, 'DELETE');

    if (resultat.ok) {
      setDeleteConfirm(null);
      fetchLessons(selectedCategory.id);
      fetchCategories();
      showToast(typographieFr('Leçon mise à la corbeille. Vous pouvez la remettre en place pendant 30 jours, depuis Contenu, Corbeille.'), 'success');
    } else {
      echecEcriture('lecon-suppression', resultat);
    }
  };

  const startEditLesson = (lesson: Lesson) => {
    setEditLessonId(lesson.id);
    setShowLessonForm(true);
    const question = lireQuiz(lesson.quiz)[0];
    setLessonForm({
      title: lesson.title,
      access_level: lesson.access_level,
      sort_order: lesson.sort_order,
      content: lesson.content || '',
      slug: lesson.slug ?? '',
      publie: !!lesson.published_at,
      datePublication: versChampDate(lesson.published_at),
      question: question?.question ?? '',
      choix: [question?.choix[0] ?? '', question?.choix[1] ?? '', question?.choix[2] ?? ''],
      bonne: question?.bonne ?? 0,
      explication: question?.explication ?? '',
    });
  };

  const resetLessonForm = () => {
    setEditLessonId(null);
    setShowLessonForm(false);
    setLessonForm(FORMULAIRE_VIDE);
  };

  const getAccessBadge = (level: string) => {
    const al = ACCESS_LEVELS.find((a) => a.value === level);
    return al || ACCESS_LEVELS[0]!;
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-gray-500 mx-auto" />
      </div>
    );
  }

  // ── Lesson detail view ──
  if (selectedCategory) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              setSelectedCategory(null);
              setLessons([]);
              setErreurLecons(null);
              setChargementLecons(true);
              resetLessonForm();
            }}
            className="flex items-center gap-1.5 text-[13px] text-gray-500 hover:text-black transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Retour aux catégories
          </button>
          <button
            onClick={() => { resetLessonForm(); setShowLessonForm(true); }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ajouter une leçon
          </button>
        </div>

        <div className="bg-white rounded-xl border border-black/6 p-4">
          <h3 className="font-semibold text-sm">{selectedCategory.title}</h3>
          <p className="text-[12px] text-gray-500 mt-0.5">{lessons.length} leçon{lessons.length > 1 ? 's' : ''}</p>
        </div>

        {/* Lesson form */}
        {showLessonForm && (
          <div className="bg-white rounded-xl border border-black/6 p-6">
            <h3 className="text-sm font-semibold mb-4">{editLessonId ? 'Modifier la leçon' : 'Nouvelle leçon'}</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Titre *</label>
                  <input
                    type="text"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    placeholder="Ex.&nbsp;: Introduction à la finance"
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                  />
                </div>
                <div>
                  <label htmlFor="lecon-adresse" className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Adresse</label>
                  <input
                    id="lecon-adresse"
                    type="text"
                    value={lessonForm.slug}
                    onChange={(e) => setLessonForm({ ...lessonForm, slug: e.target.value.toLowerCase() })}
                    placeholder="Déduite du titre si vide"
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Accès</label>
                  <select
                    value={lessonForm.access_level}
                    onChange={(e) => setLessonForm({ ...lessonForm, access_level: e.target.value })}
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden"
                  >
                    {ACCESS_LEVELS.map((al) => (
                      <option key={al.value} value={al.value}>{al.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Ordre</label>
                  <input
                    type="number"
                    value={lessonForm.sort_order}
                    onChange={(e) => setLessonForm({ ...lessonForm, sort_order: parseInt(e.target.value) || 0 })}
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-500 uppercase tracking-wider flex items-center gap-2 mb-1">
                    <input
                      type="checkbox"
                      checked={lessonForm.publie}
                      onChange={(e) => setLessonForm({ ...lessonForm, publie: e.target.checked, datePublication: lessonForm.datePublication || versChampDate(null) })}
                    />
                    Publier le
                  </label>
                  <input
                    type="datetime-local"
                    value={lessonForm.datePublication}
                    disabled={!lessonForm.publie}
                    onChange={(e) => setLessonForm({ ...lessonForm, datePublication: e.target.value })}
                    className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black disabled:opacity-40"
                  />
                </div>
              </div>
              <p className="text-[12px] text-gray-500">
                {lessonForm.publie
                  ? 'Une date future programme la leçon\u00a0: elle paraît seule à cette date, dans l’heure qui suit.'
                  : 'Sans date de publication, la leçon reste cachée au public.'}{' '}
                Durée de lecture calculée&nbsp;: {minutesDeLecture(lessonForm.content)}&nbsp;min.
              </p>
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Contenu</label>
                <textarea
                  value={lessonForm.content}
                  onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })}
                  rows={16}
                  placeholder="Contenu de la leçon…"
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black resize-y"
                />
              </div>
              <fieldset className="rounded-lg border border-black/8 p-4 space-y-2">
                <legend className="px-1 text-[10px] text-gray-500 uppercase tracking-wider">Question de fin (facultative)</legend>
                <input
                  type="text"
                  value={lessonForm.question}
                  onChange={(e) => setLessonForm({ ...lessonForm, question: e.target.value })}
                  placeholder="La question posée au lecteur"
                  aria-label="Question de fin"
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                />
                {lessonForm.choix.map((texte, i) => (
                  <label key={i} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="bonne-reponse"
                      checked={lessonForm.bonne === i}
                      onChange={() => setLessonForm({ ...lessonForm, bonne: i })}
                      aria-label={`La réponse ${'ABC'[i]} est la bonne`}
                    />
                    <span className="w-4 text-gray-500">{'ABC'[i]}</span>
                    <input
                      type="text"
                      value={texte}
                      onChange={(e) => {
                        const choix = [...lessonForm.choix] as [string, string, string];
                        choix[i] = e.target.value;
                        setLessonForm({ ...lessonForm, choix });
                      }}
                      placeholder={i === 2 ? 'Réponse facultative' : 'Réponse'}
                      className="flex-1 border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                    />
                  </label>
                ))}
                <textarea
                  value={lessonForm.explication}
                  onChange={(e) => setLessonForm({ ...lessonForm, explication: e.target.value })}
                  rows={2}
                  placeholder="L’explication affichée après la réponse"
                  aria-label="Explication de la bonne réponse"
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black resize-y"
                />
                <p className="text-[12px] text-gray-500">Cochez la bonne réponse. Laissez la question vide pour ne pas en poser.</p>
              </fieldset>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleSaveLesson}
                  disabled={saving || !lessonForm.title}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors disabled:opacity-30"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Enregistrer
                </button>
                <button onClick={resetLessonForm} className="px-4 py-2.5 text-[13px] text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">
                  Annuler
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lessons list */}
        <div className="bg-white rounded-xl border border-black/6 divide-y divide-black/4">
          {lessons.map((lesson) => (
            <div key={lesson.id} className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-[12px] font-medium text-gray-500 shrink-0">
                  {lesson.sort_order}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium break-words">{lesson.title}</p>
                  <p className="text-[11px] text-gray-500 truncate">
                    {lesson.duration}
                    {lesson.slug ? ` · /apprendre/${selectedCategory.slug}/${lesson.slug}` : ''}
                    {lireQuiz(lesson.quiz).length > 0 ? ' · question de fin' : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${etatPublication(lesson).classe}`}>
                  {etatPublication(lesson).libelle}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${getAccessBadge(lesson.access_level).color}`}>
                  {getAccessBadge(lesson.access_level).label}
                </span>
                <button onClick={() => startEditLesson(lesson)} className="p-1.5 rounded-sm hover:bg-gray-100 text-gray-500 transition-colors" title="Modifier">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {deleteConfirm === lesson.id ? (
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleDeleteLesson(lesson.id)} aria-label={'Confirmer\u00a0: la leçon part à la corbeille'} title={'Confirmer\u00a0: la leçon part à la corbeille'} className="p-1.5 rounded-sm bg-red-100 text-red-700 hover:bg-red-200 transition-colors">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button onClick={() => setDeleteConfirm(null)} aria-label="Annuler" title="Annuler" className="p-1.5 rounded-sm hover:bg-gray-100 text-gray-500 transition-colors">
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setDeleteConfirm(lesson.id)} aria-label="Mettre la leçon à la corbeille" title="Mettre à la corbeille" className="p-1.5 rounded-sm hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
          <EtatListe
            chargement={chargementLecons}
            erreur={erreurLecons}
            horsLigne={horsLigneLecons}
            vide={lessons.length === 0}
            texteVide="Aucune leçon dans cette catégorie"
            onReessayer={() => fetchLessons(selectedCategory.id)}
          />
        </div>
      </div>
    );
  }

  // ── Categories list view ──
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-gray-500">{categories.length} catégorie{categories.length > 1 ? 's' : ''}</p>
        <button
          onClick={() => { resetCatForm(); setShowCatForm(true); }}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Ajouter une catégorie
        </button>
      </div>

      {/* Category form */}
      {showCatForm && (
        <div className="bg-white rounded-xl border border-black/6 p-6">
          <h3 className="text-sm font-semibold mb-4">{editCatId ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</h3>
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Titre *</label>
                <input
                  type="text"
                  value={catForm.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    const slug = editCatId ? catForm.slug : title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                    setCatForm({ ...catForm, title, slug });
                  }}
                  placeholder="Ex.&nbsp;: Les bases de la finance"
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Slug</label>
                <input
                  type="text"
                  value={catForm.slug}
                  onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                  placeholder="bases-finance"
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Ordre</label>
                <input
                  type="number"
                  value={catForm.sort_order}
                  onChange={(e) => setCatForm({ ...catForm, sort_order: parseInt(e.target.value) || 0 })}
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Icône</label>
                <select
                  value={catForm.icon}
                  onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                  className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden"
                >
                  {ICONS.map((ic) => (
                    <option key={ic.value} value={ic.value}>{ic.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catForm.available}
                    onChange={(e) => setCatForm({ ...catForm, available: e.target.checked })}
                    className="rounded-sm border-gray-300"
                  />
                  <span className="text-sm text-gray-700">Visible sur le site</span>
                </label>
              </div>
            </div>
            <div>
              <label className="text-[10px] text-gray-500 uppercase tracking-wider block mb-1">Description</label>
              <textarea
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                rows={2}
                placeholder="Courte description de la catégorie (affichée sur la page du cours)"
                className="w-full border border-black/8 rounded-lg px-3 py-2 text-sm bg-background focus:outline-hidden focus:ring-1 focus:ring-black resize-y"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={handleSaveCategory}
                disabled={saving || !catForm.title || !catForm.slug}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors disabled:opacity-30"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Enregistrer
              </button>
              <button onClick={resetCatForm} className="px-4 py-2.5 text-[13px] text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Categories grid */}
      <div className="bg-white rounded-xl border border-black/6 divide-y divide-black/4">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="flex items-center justify-between p-4 hover:bg-gray-50/50 transition-colors"
          >
            <button
              onClick={() => setSelectedCategory(cat)}
              className="flex items-center gap-3 min-w-0 text-left flex-1"
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${cat.available ? 'bg-[#111] text-white' : 'bg-gray-100 text-gray-500'}`}>
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium break-words">{cat.title}</p>
                <p className="text-[11px] text-gray-500">{cat.lesson_count} leçon{cat.lesson_count > 1 ? 's' : ''} · /{cat.slug}</p>
                {cat.description && <p className="text-[11px] text-gray-500 truncate mt-0.5">{cat.description}</p>}
              </div>
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => toggleCategoryAvailable(cat)}
                className={`p-1.5 rounded-sm transition-colors ${cat.available ? 'text-emerald-600 hover:bg-emerald-50' : 'text-gray-500 hover:bg-gray-100'}`}
                title={cat.available ? 'Visible' : 'Masqué'}
              >
                {cat.available ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => startEditCategory(cat)} className="p-1.5 rounded-sm hover:bg-gray-100 text-gray-500 transition-colors" title="Modifier">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              {deleteConfirm === cat.id ? (
                <div className="flex items-center gap-1">
                  <button onClick={() => handleDeleteCategory(cat.id)} aria-label={'Confirmer\u00a0: la catégorie et ses leçons partent à la corbeille'} title={'Confirmer\u00a0: la catégorie et ses leçons partent à la corbeille'} className="p-1.5 rounded-sm bg-red-100 text-red-700 hover:bg-red-200 transition-colors">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button onClick={() => setDeleteConfirm(null)} aria-label="Annuler" title="Annuler" className="p-1.5 rounded-sm hover:bg-gray-100 text-gray-500 transition-colors">
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button onClick={() => setDeleteConfirm(cat.id)} aria-label="Mettre la catégorie et ses leçons à la corbeille" title="Mettre à la corbeille" className="p-1.5 rounded-sm hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        ))}
        <EtatListe
          chargement={loading}
          erreur={erreurCategories}
          horsLigne={horsLigneCategories}
          vide={categories.length === 0}
          texteVide="Aucune catégorie"
          onReessayer={fetchCategories}
        />
      </div>
    </div>
  );
}
