'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Plus, Edit3, Trash2, Eye, Loader2, ArrowLeft, Save, Upload,
  Image as ImageIcon, X, Globe, Lock, AlertTriangle,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { EDITORIAL_ENTRIES, rubriqueDuMenu } from '@/lib/navigation';
import { NOM_DU_SITE } from '@/lib/config';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { libelleAcces, libelleRubrique } from '@/app/admin/lib/libelles-base';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { creditManquant } from '@/lib/credits-photos';
// Même tournure que l'alerte de sortie de page des autres écrans de l'admin.
const OUVRIR_SANS_ENREGISTRER =
  'Vos changements ne sont pas enregistrés. Ouvrir cet article quand même\u202f?';
import { ACCEPT_IMAGES, TEXTE_FORMATS, preparerImage } from '@/components/admin/envoi-image';

const RichTextEditor = dynamic(
  () => import('@/components/RichTextEditor').then(m => ({ default: m.RichTextEditor })),
  { ssr: false, loading: () => <div className="h-64 bg-gray-50 rounded-lg animate-pulse" /> }
);

// ─── Types ──────────────────────────────────────────────────────────────────

interface ArticleRow {
  id: string;
  title: string;
  slug: string;
  category: string;
  sections: string[];
  status: 'draft' | 'published' | 'archived';
  content_type: 'free' | 'premium';
  published_at: string | null;
  created_at: string;
  author_name: string;
  main_image_url: string | null;
}

/** Article complet renvoye par la route quand on demande un seul identifiant. */
interface ArticleDetail {
  id: string;
  title?: string | null;
  subtitle?: string | null;
  slug?: string | null;
  excerpt?: string | null;
  category?: string | null;
  sections?: string[] | null;
  content_type?: string | null;
  author_name?: string | null;
  main_image_url?: string | null;
  main_image_alt?: string | null;
  main_image_caption?: string | null;
  main_image_source?: string | null;
  body?: string | null;
  read_time?: number | null;
  tags?: string[] | null;
  seo_title?: string | null;
  seo_description?: string | null;
  status?: string | null;
  published_at?: string | null;
}

/** Ce que la route renvoie apres un enregistrement. */
interface ArticleEnregistre {
  id: string;
  slug: string;
  status: string;
  published_at?: string | null;
}

interface ArticleForm {
  id?: string;
  title: string;
  subtitle: string;
  slug: string;
  excerpt: string;
  category: string;
  sections: string[];
  content_type: string;
  author_name: string;
  main_image_url: string;
  main_image_alt: string;
  main_image_caption: string;
  main_image_source: string;
  body: string;
  read_time: number;
  tags: string[];
  seo_title: string;
  seo_description: string;
  status: string;
  published_at: string;
}

const EMPTY_FORM: ArticleForm = {
  title: '',
  subtitle: '',
  slug: '',
  excerpt: '',
  category: 'economie',
  sections: ['economie'],
  content_type: 'free',
  // La signature par défaut : la marque s'écrit en capitales (décision du 23/11/2026).
  author_name: NOM_DU_SITE,
  main_image_url: '',
  main_image_alt: '',
  main_image_caption: '',
  main_image_source: '',
  body: '',
  read_time: 3,
  tags: [],
  seo_title: '',
  seo_description: '',
  status: 'draft',
  published_at: '',
};

/** Rubrique proposée à la rédaction pour une clé d'article : Entreprises est rangée dans Niger. */
const rubriqueDeRedaction = (cle: string) => (cle === 'entreprises' ? rubriqueDuMenu(cle) : cle);

/**
 * Sections assignables a un article, DERIVEES de la source unique navigation.ts
 * (drapeau isEditorial).
 *
 * « Marches » redevient un choix de redaction le 04/12/2026, sous le libelle
 * Bourse : la rubrique a sa page, /bourse, et la meme cle en base.
 */
const SECTIONS = EDITORIAL_ENTRIES.map((entry) => ({
  value: entry.key,
  label: entry.label,
}));

const CONTENT_TYPES = [
  { value: 'free', label: 'Gratuit', icon: Globe, color: 'text-green-600' },
  { value: 'premium', label: 'NFI+', icon: Lock, color: 'text-amber-600' },
];

// ─── Statut, accès, enregistrement ──────────────────────────────────────────

/**
 * Ce que fait un enregistrement : garder le statut, publier, ou retirer du
 * site. Avant le 23/12/2026, « Sauvegarder brouillon » renvoyait le statut en
 * cours : sur un article publié, les changements partaient aussitôt en ligne,
 * et rien ne permettait de le repasser en brouillon.
 */
export type ModeEnregistrement = 'enregistrer' | 'publier' | 'brouillon';

export function statutApres(mode: ModeEnregistrement, statutActuel: string): string {
  if (mode === 'publier') return 'published';
  if (mode === 'brouillon') return 'draft';
  return statutActuel || 'draft';
}

/** Le bouton qui enregistre sans changer le statut dit ce qu'il fait vraiment. */
export function libelleEnregistrer(statut: string): string {
  return statut === 'published' || statut === 'archived' ? 'Enregistrer les modifications' : 'Enregistrer le brouillon';
}

export function messageApresEnregistrement(mode: ModeEnregistrement, statutFinal: string): string {
  if (mode === 'publier') return 'Article publié.';
  if (mode === 'brouillon') return 'Article retiré du site. Il reste dans vos brouillons.';
  if (statutFinal === 'published') return 'Modifications enregistrées et mises en ligne.';
  if (statutFinal === 'archived') return 'Modifications enregistrées.';
  return 'Brouillon enregistré.';
}

export function libelleStatut(statut: string): string {
  return statut === 'published' ? 'Publié' : statut === 'archived' ? 'Archivé' : 'Brouillon';
}

function couleursStatut(statut: string): { pastille: string; point: string } {
  if (statut === 'published') return { pastille: 'bg-green-100 text-green-700', point: 'bg-green-500' };
  if (statut === 'archived') return { pastille: 'bg-gray-100 text-gray-600', point: 'bg-gray-400' };
  return { pastille: 'bg-amber-100 text-amber-700', point: 'bg-amber-500' };
}

export type FiltreArticles = 'all' | 'published' | 'draft' | 'archived';

export function filtrerArticles<T extends { status: string }>(articles: T[], filtre: FiltreArticles): T[] {
  return filtre === 'all' ? articles : articles.filter((a) => a.status === filtre);
}

const LIBELLES_FILTRES: Record<FiltreArticles, string> = {
  all: 'Tous',
  published: 'Publiés',
  draft: 'Brouillons',
  archived: 'Archivés',
};

export const CONFIRMER_DEPUBLICATION = 'Retirer cet article du site\u202f? Il restera dans vos brouillons.';
export const CONFIRMER_CHANGEMENT_ADRESSE =
  'Les liens déjà partagés vers cet article ne fonctionneront plus. Changer quand même\u202f?';

function PastilleStatut({ statut, taille = 'petite' }: { statut: string; taille?: 'petite' | 'moyenne' }) {
  const couleurs = couleursStatut(statut);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ${couleurs.pastille} ${
      taille === 'moyenne' ? 'px-2.5 py-1 text-[12px] font-medium' : 'px-2 py-0.5 text-[11px]'
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${couleurs.point}`} aria-hidden="true" />
      {libelleStatut(statut)}
    </span>
  );
}

function PastilleAcces({ type }: { type: string }) {
  return (
    <span className={`text-[11px] px-2 py-0.5 rounded ${
      type === 'premium' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'
    }`}>
      {libelleAcces(type)}
    </span>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export function ArticlesManager() {
  const [articles, setArticles] = useState<ArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ArticleForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filter, setFilter] = useState<FiltreArticles>('all');
  // L'adresse d'un article publié ne se change qu'après confirmation.
  const [adresseDeverrouillee, setAdresseDeverrouillee] = useState(false);
  const [tagInput, setTagInput] = useState('');
  // Banniere de la vue liste : suppression, ouverture d'un article.
  const [messageListe, setMessageListe] = useState('');
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigneListe, setHorsLigneListe] = useState(false);
  // « Article qui monte » au Cockpit et la palette de commandes ouvrent un
  // article par son identifiant : /admin/contenu/articles?article=<id>.
  // Avant le 23/12/2026, le lien n'ouvrait que la liste.
  // Une fois l'article pris en compte, l'adresse redevient celle de la liste :
  // un nouveau choix dans la palette, même du même article, change l'adresse et
  // relance l'ouverture (avant le 24/12/2026, seul le premier lien d'une visite
  // ouvrait l'article, Next.js gardant la page montée).
  const router = useRouter();
  const pathname = usePathname();
  const articleDemande = useSearchParams().get('article');
  const articleDemandeTraite = useRef<string | null>(null);
  // Le formulaire tel qu'il a été ouvert ou enregistré, et l'état en cours :
  // un lien ne remplace pas sans confirmation un article modifié.
  const formOuvert = useRef<string>(JSON.stringify(EMPTY_FORM));
  const etatEdition = useRef<{ editing: boolean; form: ArticleForm }>({ editing: false, form: EMPTY_FORM });
  // L'éditeur de texte ne lit son contenu qu'à sa création : il est recréé à
  // chaque article ouvert, sinon un article ouvert par la palette pendant une
  // édition garderait à l'écran le texte du précédent.
  const [cleEditeur, setCleEditeur] = useState(0);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    const resultat = await appelAdmin<ArticleRow[]>('/api/admin/articles');
    if (resultat.ok) {
      setArticles(Array.isArray(resultat.donnees) ? resultat.donnees : []);
      setErreurListe(null);
      setHorsLigneListe(false);
    } else {
      // Sans cette branche, la liste affichait « Aucun article » alors que la
      // base en contenait huit et que la route repondait une erreur.
      setErreurListe(resultat.message);
      setHorsLigneListe(resultat.horsLigne);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchArticles(); }, [fetchArticles]);
  useEffect(() => { etatEdition.current = { editing, form }; }, [editing, form]);

  const slugify = (text: string) =>
    text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const handleNew = () => {
    formOuvert.current = JSON.stringify(EMPTY_FORM);
    setCleEditeur((c) => c + 1);
    setForm(EMPTY_FORM);
    setEditing(true);
    setAdresseDeverrouillee(false);
    setError('');
    setSuccess('');
  };

  const handleEdit = async (article: ArticleRow) => {
    setError('');
    setSuccess('');
    setMessageListe('');
    // Fetch full article data with body via specific endpoint
    const resultat = await appelAdmin<ArticleDetail | null>(`/api/admin/articles?id=${article.id}`);
    if (!resultat.ok) {
      // On reste sur la liste : le message doit donc s'afficher ici.
      setMessageListe(resultat.message);
      return;
    }
    const full = resultat.donnees;
    if (!full) {
      setMessageListe('Cet article n’existe plus.');
      return;
    }

    const ouvert: ArticleForm = {
      id: full.id,
      title: full.title || '',
      subtitle: full.subtitle || '',
      slug: full.slug || '',
      excerpt: full.excerpt || '',
      // Un ancien article Entreprises s'ouvre classé Niger, où ses articles sont
      // rangés depuis le 01/12/2026 : la case Niger est cochée et décochable, au
      // lieu d'une rubrique cachée qu'on ne pouvait plus retirer. « marches »
      // reste tel quel : c'est la clé de la rubrique Bourse (04/12/2026).
      category: rubriqueDeRedaction(full.category || 'economie'),
      sections: [...new Set((full.sections || [full.category || 'economie']).map(rubriqueDeRedaction))],
      content_type: full.content_type || 'free',
      author_name: full.author_name || NOM_DU_SITE,
      main_image_url: full.main_image_url || '',
      main_image_alt: full.main_image_alt || '',
      main_image_caption: full.main_image_caption || '',
      main_image_source: full.main_image_source || '',
      body: full.body || '',
      read_time: full.read_time || 3,
      tags: full.tags || [],
      seo_title: full.seo_title || '',
      seo_description: full.seo_description || '',
      status: full.status || 'draft',
      published_at: full.published_at ? full.published_at.slice(0, 16) : '',
    };
    formOuvert.current = JSON.stringify(ouvert);
    setCleEditeur((c) => c + 1);
    setForm(ouvert);
    setTagInput('');
    setAdresseDeverrouillee(false);
    setEditing(true);
  };

  // L'article demandé par le lien s'ouvre une fois la liste chargée. handleEdit
  // le relit par son identifiant : il s'ouvre même hors de la liste, et un
  // identifiant inconnu affiche « Cet article n’existe plus. ».
  useEffect(() => {
    if (!articleDemande) { articleDemandeTraite.current = null; return; }
    if (loading || articleDemandeTraite.current === articleDemande) return;
    articleDemandeTraite.current = articleDemande;
    router.replace(pathname, { scroll: false });
    const { editing: enCours, form: actuel } = etatEdition.current;
    if (enCours && JSON.stringify(actuel) !== formOuvert.current && !window.confirm(OUVRIR_SANS_ENREGISTRER)) return;
    const ouvert = articles.find((a) => a.id === articleDemande);
    void handleEdit(ouvert ?? ({ id: articleDemande } as ArticleRow));
  }, [articleDemande, loading, articles, router, pathname]);

  const handleSave = async (mode: ModeEnregistrement = 'enregistrer') => {
    if (!form.title.trim()) { setError('Indiquez le titre de l’article.'); return; }
    const statut = statutApres(mode, form.status);
    // Chaque photo d'un article publié porte son crédit ; un brouillon s'enregistre toujours.
    if (statut === 'published') {
      const manque = creditManquant(form);
      if (manque) { setError(manque); return; }
    }
    if (mode === 'brouillon' && !confirm(CONFIRMER_DEPUBLICATION)) return;
    setSaving(true);
    setError('');
    setSuccess('');

    const slug = form.slug || slugify(form.title);
    const sections = form.sections.length > 0 ? form.sections : ['economie'];
    const payload = {
      ...form,
      slug,
      category: sections[0],
      sections,
      status: statut,
      published_at: mode === 'publier' && !form.published_at ? new Date().toISOString() : form.published_at || null,
    };

    const methode = form.id ? 'PUT' : 'POST';
    const resultat = await envoiAdmin<ArticleEnregistre>('/api/admin/articles', methode, payload);
    if (!resultat.ok) { setError(resultat.message); setSaving(false); return; }

    const enregistre = resultat.donnees;
    if (!enregistre?.id) {
      setError('Le serveur n’a pas confirmé l’enregistrement. Revenez à la liste pour vérifier avant de recommencer.');
      setSaving(false);
      return;
    }

    setSuccess(messageApresEnregistrement(mode, enregistre.status));
    setAdresseDeverrouillee(false);
    const apres: ArticleForm = {
      ...form,
      id: enregistre.id,
      slug: enregistre.slug,
      status: enregistre.status,
      published_at: enregistre.published_at || '',
    };
    formOuvert.current = JSON.stringify(apres);
    setForm(apres);
    fetchArticles();
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Mettre cet article à la corbeille\u202f? Vous pourrez l’y remettre en place pendant 30\u00a0jours, depuis Contenu, Corbeille. Ses commentaires et ses j’aime restent en place et le retrouvent s’il revient\u00a0; s’il n’en revient pas, ils sont supprimés avec lui.')) return;
    setMessageListe('');
    const resultat = await envoiAdmin(`/api/admin/articles?id=${id}`, 'DELETE');
    if (!resultat.ok) {
      // Le message du serveur se suffit : il dit aussi quand la suppression a
      // peut-être eu lieu malgré une réponse perdue.
      setMessageListe(resultat.message);
      return;
    }
    fetchArticles();
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Vidé pour qu'un même fichier, choisi à nouveau après un échec, reparte.
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError('');
    // Réduite dans le navigateur si besoin : au-delà de 4 Mo, Vercel coupe l'envoi.
    const preparee = await preparerImage(file);
    if (!preparee.ok) {
      setError(preparee.message);
      setUploading(false);
      return;
    }
    const formData = new FormData();
    formData.append('file', preparee.fichier);
    // Un envoi de fichier n'est jamais rejoue tout seul : pas de doublon d'image.
    const resultat = await appelAdmin<{ url?: string }>('/api/admin/upload', {
      method: 'POST',
      body: formData,
      tentatives: 1,
    });
    if (!resultat.ok) {
      setError(`L’image n’a pas pu être envoyée. ${resultat.message}`);
      setUploading(false);
      return;
    }
    const adresse = resultat.donnees?.url;
    if (!adresse) {
      setError('L’image a été envoyée, mais le site n’a pas renvoyé son adresse. Réessayez.');
      setUploading(false);
      return;
    }
    setForm((f) => ({ ...f, main_image_url: adresse }));
    setUploading(false);
  };

  const handleAddTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !form.tags.includes(tag)) {
      setForm((f) => ({ ...f, tags: [...f.tags, tag] }));
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }));
  };

  // ─── Editor View ──────────────────────────────────────────────────────────

  const adresseVerrouillee = Boolean(form.id) && form.status === 'published' && !adresseDeverrouillee;

  if (editing) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => { setEditing(false); setError(''); setSuccess(''); }}
            className="flex items-center gap-2 min-h-11 text-[13px] text-gray-500 hover:text-black transition-colors">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Retour
          </button>
          <div className="flex flex-wrap gap-2">
            {/* Sur un article publié, enregistrer garde le statut publié : le
                bouton le dit, et « Publier » n'a plus d'objet. */}
            <button type="button" onClick={() => handleSave('enregistrer')} disabled={saving}
              className={`flex items-center gap-2 min-h-11 px-4 rounded-lg text-[13px] disabled:opacity-50 ${
                form.status === 'published'
                  ? 'bg-[#111] text-white hover:bg-[#333]'
                  : 'bg-white border border-black/8 hover:bg-gray-50'
              }`}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Save className="w-3.5 h-3.5" aria-hidden="true" />}
              {libelleEnregistrer(form.status)}
            </button>
            {form.status !== 'published' && (
              <button type="button" onClick={() => handleSave('publier')} disabled={saving}
                className="flex items-center gap-2 min-h-11 px-4 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] disabled:opacity-50">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Globe className="w-3.5 h-3.5" aria-hidden="true" />}
                Publier
              </button>
            )}
          </div>
        </div>

        {error && <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{error}</div>}
        {success && <div role="status" className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-700">{success}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main content column */}
          <div className="lg:col-span-2 space-y-4">
            {/* Title */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Titre *</label>
              <input type="text" value={form.title}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  title: e.target.value,
                  slug: f.id ? f.slug : slugify(e.target.value),
                }))}
                className="w-full px-4 py-3 border border-black/8 rounded-lg text-lg focus:outline-hidden focus:ring-2 focus:ring-black bg-white"
                placeholder="Titre de l’article"
              />
            </div>

            {/* Subtitle */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Sous-titre</label>
              <input type="text" value={form.subtitle}
                onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                className="w-full px-4 py-2.5 border border-black/8 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-black bg-white"
                placeholder="Sous-titre (optionnel)"
              />
            </div>

            {/* Excerpt */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Extrait</label>
              <textarea value={form.excerpt}
                onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                rows={2}
                className="w-full px-4 py-2.5 border border-black/8 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-black bg-white resize-none"
                placeholder="Court résumé de l’article…"
              />
            </div>

            {/* Main Image */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Image principale</label>
              {form.main_image_url ? (
                <div className="relative rounded-lg overflow-hidden border border-black/8 bg-gray-50">
                  {/* Entière, comme sur le site : un aperçu rogné cachait un sujet coupé. */}
                  <Image src={form.main_image_url} alt={form.main_image_alt || form.title} width={1200} height={800} className="w-full h-auto max-h-80 object-contain bg-gray-50" unoptimized />
                  <button type="button" onClick={() => setForm((f) => ({ ...f, main_image_url: '' }))}
                    aria-label="Retirer l’image"
                    className="group/retirer absolute top-0 right-0 inline-flex items-center justify-center min-h-11 min-w-11">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/60 text-white group-hover/retirer:bg-black/80">
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-black/10 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black">
                  {uploading ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin text-gray-500" aria-hidden="true" />
                      <span className="sr-only">Envoi de l’image en cours…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-gray-500 mb-2" aria-hidden="true" />
                      <span className="text-sm text-gray-500">Choisir une image</span>
                      <span className="text-[11px] text-gray-500 mt-1">{TEXTE_FORMATS}</span>
                    </>
                  )}
                  <input type="file" accept={ACCEPT_IMAGES} onChange={handleImageUpload} disabled={uploading} className="sr-only" />
                </label>
              )}
              <input type="text" value={form.main_image_alt}
                onChange={(e) => setForm((f) => ({ ...f, main_image_alt: e.target.value }))}
                className="w-full px-3 py-2 border border-black/8 rounded-lg text-[12px] focus:outline-hidden bg-white mt-2"
                placeholder="Texte alternatif de l’image (SEO)"
              />
              <input type="text" value={form.main_image_caption}
                onChange={(e) => setForm((f) => ({ ...f, main_image_caption: e.target.value }))}
                className="w-full px-3 py-2 border border-black/8 rounded-lg text-[12px] focus:outline-hidden bg-white mt-2"
                placeholder="Légende de l’image (optionnel, visible sous l’image)"
              />
              <input type="text" value={form.main_image_source}
                onChange={(e) => setForm((f) => ({ ...f, main_image_source: e.target.value }))}
                className="w-full px-3 py-2 border border-black/8 rounded-lg text-[12px] focus:outline-hidden bg-white mt-2"
                placeholder="Crédit de la photo, obligatoire pour publier (ex. Reuters, AFP, DR)"
              />
            </div>

            {/* Body (Rich Text Editor) */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Contenu de l’article</label>
              <RichTextEditor
                key={cleEditeur}
                content={form.body}
                onChange={(html) => setForm((f) => ({ ...f, body: html }))}
                onImageUpload={async (file) => {
                  setError('');
                  const preparee = await preparerImage(file);
                  if (!preparee.ok) {
                    setError(preparee.message);
                    throw new Error(preparee.message);
                  }
                  const formData = new FormData();
                  formData.append('file', preparee.fichier);
                  const resultat = await appelAdmin<{ url?: string }>('/api/admin/upload', {
                    method: 'POST',
                    body: formData,
                    tentatives: 1,
                  });
                  // L'editeur avale l'erreur qu'on lui leve : on l'affiche donc
                  // aussi dans la banniere, sinon l'echec resterait invisible.
                  if (!resultat.ok) {
                    const message = `L’image n’a pas pu être envoyée. ${resultat.message}`;
                    setError(message);
                    throw new Error(message);
                  }
                  const adresse = resultat.donnees?.url;
                  if (!adresse) {
                    const message = 'L’image a été envoyée, mais le site n’a pas renvoyé son adresse. Réessayez.';
                    setError(message);
                    throw new Error(message);
                  }
                  return adresse;
                }}
              />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Status */}
            <div className="bg-white border border-black/6 rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-500 mb-2">Statut</p>
              <PastilleStatut statut={form.status} taille="moyenne" />
              {form.id && form.status === 'published' && (
                <>
                  <a href={`/articles/${form.slug}`} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 min-h-11 mt-1 text-[12px] text-blue-600 hover:underline">
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" /> Voir l’article
                  </a>
                  <button type="button" onClick={() => handleSave('brouillon')} disabled={saving}
                    className="w-full min-h-11 mt-1 px-3 rounded-lg border border-black/8 text-[13px] text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                    Repasser en brouillon
                  </button>
                </>
              )}
            </div>

            {/* Slug */}
            <div className="bg-white border border-black/6 rounded-xl p-4">
              <label htmlFor="adresse-article" className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Adresse de l’article</label>
              <div className="flex items-center gap-1 text-[12px] text-gray-500 mb-1">/articles/</div>
              {/* Publiée, l'adresse a pu être partagée : la changer casse ces
                  liens (aucune redirection n'existe). Elle se déverrouille
                  donc après confirmation. */}
              <input id="adresse-article" type="text" value={form.slug}
                readOnly={adresseVerrouillee}
                aria-describedby={adresseVerrouillee ? 'adresse-article-note' : undefined}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                className={`w-full px-3 py-2 border border-black/8 rounded-lg text-[13px] focus:outline-hidden font-mono ${
                  adresseVerrouillee ? 'bg-gray-50 text-gray-600' : 'bg-white'
                }`}
              />
              {adresseVerrouillee && (
                <>
                  <p id="adresse-article-note" className="mt-1.5 text-[11px] text-gray-500">
                    L’article est en ligne&nbsp;: son adresse a pu être partagée.
                  </p>
                  <button type="button"
                    onClick={() => { if (confirm(CONFIRMER_CHANGEMENT_ADRESSE)) setAdresseDeverrouillee(true); }}
                    className="mt-1 min-h-11 px-3 rounded-lg border border-black/8 text-[12px] text-gray-700 hover:bg-gray-50">
                    Changer l’adresse
                  </button>
                </>
              )}
            </div>

            {/* Sections (multi-select) */}
            <div className="bg-white border border-black/6 rounded-xl p-4">
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-2">Sections</label>
              <div className="space-y-1.5">
                {SECTIONS.map((s) => {
                  const checked = form.sections.includes(s.value);
                  return (
                    <label key={s.value} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      checked ? 'bg-gray-100' : 'hover:bg-gray-50'
                    }`}>
                      <input type="checkbox" checked={checked}
                        onChange={() => {
                          setForm((f) => {
                            const next = checked
                              ? f.sections.filter((v) => v !== s.value)
                              : [...f.sections, s.value];
                            return { ...f, sections: next, category: next[0] || 'economie' };
                          });
                        }}
                        className="w-4 h-4 rounded-sm border-gray-300 text-black focus:ring-black" />
                      <span className="text-sm">{s.label}</span>
                    </label>
                  );
                })}
              </div>
              {form.sections.length === 0 && (
                <p className="text-[11px] text-red-500 mt-2">Sélectionnez au moins une section.</p>
              )}
            </div>

            {/* Content type */}
            <div className="bg-white border border-black/6 rounded-xl p-4">
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-2">Niveau d’accès</label>
              <div className="space-y-1.5">
                {CONTENT_TYPES.map((ct) => (
                  <label key={ct.value} className={`flex items-center gap-2.5 min-h-11 px-3 rounded-lg cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black ${
                    form.content_type === ct.value ? 'bg-gray-100' : 'hover:bg-gray-50'
                  }`}>
                    <input type="radio" name="content_type" value={ct.value} checked={form.content_type === ct.value}
                      onChange={(e) => setForm((f) => ({ ...f, content_type: e.target.value }))}
                      className="sr-only" />
                    <ct.icon className={`w-4 h-4 ${ct.color}`} aria-hidden="true" />
                    <span className="text-sm">{ct.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Author & Read time */}
            <div className="bg-white border border-black/6 rounded-xl p-4 space-y-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Auteur</label>
                <input type="text" value={form.author_name}
                  onChange={(e) => setForm((f) => ({ ...f, author_name: e.target.value }))}
                  className="w-full px-3 py-2 border border-black/8 rounded-lg text-sm focus:outline-hidden bg-white"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Temps de lecture (min)</label>
                <input type="number" value={form.read_time} min={1}
                  onChange={(e) => setForm((f) => ({ ...f, read_time: parseInt(e.target.value) || 3 }))}
                  className="w-full px-3 py-2 border border-black/8 rounded-lg text-sm focus:outline-hidden bg-white"
                />
              </div>
            </div>

            {/* Tags */}
            <div className="bg-white border border-black/6 rounded-xl p-4">
              <label className="text-[11px] uppercase tracking-wider text-gray-500 block mb-1.5">Tags</label>
              <div className="flex gap-1.5 flex-wrap mb-2">
                {form.tags.map((tag) => (
                  <span key={tag} className="flex items-center gap-0.5 pl-2.5 bg-gray-100 text-[12px] rounded-full">
                    #{tag}
                    <button type="button" onClick={() => handleRemoveTag(tag)}
                      aria-label={`Retirer le tag ${tag}`}
                      className="inline-flex items-center justify-center min-h-11 min-w-11 -my-2 text-gray-500 hover:text-red-500">
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input type="text" value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(); } }}
                  className="flex-1 px-3 py-1.5 border border-black/8 rounded-lg text-[12px] focus:outline-hidden bg-white"
                  placeholder="Ajouter un tag…"
                />
                <button type="button" onClick={handleAddTag}
                  aria-label="Ajouter le tag"
                  className="min-h-11 min-w-11 px-2.5 bg-gray-100 text-gray-600 rounded-lg text-[16px] hover:bg-gray-200">
                  <span aria-hidden="true">+</span>
                </button>
              </div>
            </div>

            {/* SEO */}
            <div className="bg-white border border-black/6 rounded-xl p-4 space-y-3">
              <p className="text-[11px] uppercase tracking-wider text-gray-500">SEO</p>
              <div>
                <label className="text-[11px] text-gray-500 block mb-1">Titre SEO</label>
                <input type="text" value={form.seo_title}
                  onChange={(e) => setForm((f) => ({ ...f, seo_title: e.target.value }))}
                  className="w-full px-3 py-2 border border-black/8 rounded-lg text-[12px] focus:outline-hidden bg-white"
                  placeholder="Laisser vide pour utiliser le titre"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-500 block mb-1">Description SEO</label>
                <textarea value={form.seo_description}
                  onChange={(e) => setForm((f) => ({ ...f, seo_description: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 border border-black/8 rounded-lg text-[12px] focus:outline-hidden bg-white resize-none"
                  placeholder="Laisser vide pour utiliser l’extrait"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── Articles List View ───────────────────────────────────────────────────

  const filteredArticles = filtrerArticles(articles, filter);
  const dateDeLigne = (a: ArticleRow) =>
    new Date(a.published_at || a.created_at).toLocaleDateString('fr-FR', { timeZone: 'Africa/Niamey' });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'published', 'draft', 'archived'] as const).map((f) => {
            const nombre = filtrerArticles(articles, f).length;
            return (
              <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
                className={`min-h-11 px-3 rounded-lg text-[13px] whitespace-nowrap transition-all ${
                  filter === f ? 'bg-[#111] text-white' : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
                }`}>
                {LIBELLES_FILTRES[f]} ({nombre})
              </button>
            );
          })}
        </div>
        <button type="button" onClick={handleNew}
          className="flex items-center gap-2 min-h-11 px-4 bg-[#111] text-white rounded-lg text-[13px] hover:bg-[#333] transition-colors">
          <Plus className="w-4 h-4" aria-hidden="true" /> Nouvel article
        </button>
      </div>

      {messageListe && (
        <div role="alert" className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
          {messageListe}
        </div>
      )}

      <EtatListe
        chargement={loading}
        erreur={erreurListe}
        horsLigne={horsLigneListe}
        vide={filteredArticles.length === 0}
        texteVide={articles.length === 0 ? 'Aucun article' : 'Aucun article dans ce filtre'}
        actionVide={articles.length === 0 ? (
          <button type="button" onClick={handleNew}
            className="min-h-11 px-4 bg-[#111] text-white rounded-lg text-sm hover:bg-[#333]">
            Créer le premier article
          </button>
        ) : undefined}
        onReessayer={fetchArticles}
      />

      {/* Un tableau sur ordinateur, une carte par article sur téléphone et
          tablette. Avant le 23/12/2026, le tableau seul était coupé sur
          iPhone : les boutons Modifier, Voir et Corbeille restaient hors
          d'atteinte. */}
      {!loading && !erreurListe && filteredArticles.length > 0 && (
        <>
          <div className="hidden lg:block bg-white rounded-xl border border-black/6 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-black/4">
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Article</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Sections</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Statut</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Accès</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Date</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredArticles.map((a) => (
                  <tr key={a.id} className="border-b border-black/3 last:border-0 hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Vignette article={a} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium line-clamp-1">{a.title}</p>
                          <p className="text-[11px] text-gray-500 font-mono">/articles/{a.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Sections article={a} />
                    </td>
                    <td className="px-4 py-3">
                      <PastilleStatut statut={a.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PastilleAcces type={a.content_type} />
                    </td>
                    <td className="px-4 py-3 text-[12px] text-gray-500 whitespace-nowrap">{dateDeLigne(a)}</td>
                    <td className="px-4 py-3">
                      <ActionsArticle article={a} onModifier={() => handleEdit(a)} onSupprimer={() => handleDelete(a.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="lg:hidden space-y-2">
            {filteredArticles.map((a) => (
              <li key={a.id} className="bg-white rounded-xl border border-black/6 p-4">
                <div className="flex items-start gap-3">
                  <Vignette article={a} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium break-words">{a.title}</p>
                    <p className="text-[11px] text-gray-500 font-mono truncate">/articles/{a.slug}</p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-gray-500">
                  <PastilleStatut statut={a.status} />
                  <PastilleAcces type={a.content_type} />
                  <span className="whitespace-nowrap">{dateDeLigne(a)}</span>
                </div>
                <div className="mt-2">
                  <Sections article={a} />
                </div>
                <div className="mt-3">
                  <ActionsArticle article={a} pleineLargeur onModifier={() => handleEdit(a)} onSupprimer={() => handleDelete(a.id)} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ─── Morceaux de la liste ───────────────────────────────────────────────────

function Vignette({ article }: { article: ArticleRow }) {
  return article.main_image_url ? (
    <Image src={article.main_image_url} alt="" width={48} height={32} className="w-12 h-8 rounded-sm object-cover shrink-0" unoptimized />
  ) : (
    <div className="w-12 h-8 rounded-sm bg-gray-100 flex items-center justify-center shrink-0" aria-hidden="true">
      <ImageIcon className="w-4 h-4 text-gray-300" />
    </div>
  );
}

/** Les rubriques nommées comme dans le menu (« Bourse », « Économie »), jamais la clé brute. */
function Sections({ article }: { article: ArticleRow }) {
  return (
    <div className="flex flex-wrap gap-1">
      {(article.sections || [article.category]).map((s) => (
        <span key={s} className="text-[11px] text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded-sm">{libelleRubrique(s)}</span>
      ))}
    </div>
  );
}

/** Modifier, voir et mettre à la corbeille : des cibles de 44 px, nommées pour VoiceOver. */
function ActionsArticle({ article, pleineLargeur = false, onModifier, onSupprimer }: {
  article: ArticleRow;
  pleineLargeur?: boolean;
  onModifier: () => void;
  onSupprimer: () => void;
}) {
  const base = 'inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 rounded-lg text-[13px] transition-colors';
  const largeur = pleineLargeur ? 'flex-1 px-3 border border-black/8' : '';
  return (
    <div className={`flex gap-1.5 ${pleineLargeur ? 'w-full' : ''}`}>
      <button type="button" onClick={onModifier} title="Modifier" aria-label="Modifier l’article"
        className={`${base} ${largeur} text-gray-600 hover:bg-gray-100`}>
        <Edit3 className="w-4 h-4 text-gray-500" aria-hidden="true" />
        {pleineLargeur && 'Modifier'}
      </button>
      {article.status === 'published' && (
        <a href={`/articles/${article.slug}`} target="_blank" rel="noopener noreferrer"
          title="Voir" aria-label="Voir l’article sur le site"
          className={`${base} ${largeur} text-gray-600 hover:bg-gray-100`}>
          <Eye className="w-4 h-4 text-gray-500" aria-hidden="true" />
          {pleineLargeur && 'Voir'}
        </a>
      )}
      <button type="button" onClick={onSupprimer} title="Mettre à la corbeille" aria-label="Mettre l’article à la corbeille"
        className={`${base} ${largeur} text-red-600 hover:bg-red-50`}>
        <Trash2 className="w-4 h-4 text-red-400" aria-hidden="true" />
        {pleineLargeur && 'Corbeille'}
      </button>
    </div>
  );
}
