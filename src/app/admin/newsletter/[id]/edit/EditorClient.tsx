'use client';

import { useState, useTransition, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Save, Eye, Send, Trash2, Calendar, Mail } from 'lucide-react';
import { MiniRichTextEditor } from '@/components/admin/MiniRichTextEditor';
import { AssetUploader } from '@/components/admin/AssetUploader';
import { ArticlePicker } from '@/components/admin/ArticlePicker';
import type { NewsletterIssueRow, NewsletterAudience, NewsletterStatus } from '@/lib/newsletter/issues';
import type { NewsletterIssue } from '@/emails/types';
import { FormSection, Field, RepeatableSection } from './EditorFormParts';
import { EditorDiscoverSection } from './EditorDiscoverSection';
import { envoiAdmin } from '@/app/admin/lib/appel-admin';
import { dateDuMail } from '@/emails/brief/jour';
import { briefVide, type BriefContenu } from '@/emails/brief/types';
import { souder } from '@/lib/soudure-lignes';
import { EditorBrief } from './EditorBrief';
import { ApercuParAdresse } from '@/app/admin/lib/ApercuParAdresse';

interface EditorClientProps {
  issue: NewsletterIssueRow;
}

/** Ce que les routes d'administration renvoient quand tout va bien. */
type ReponseNumero = { issue?: NewsletterIssueRow } | null;

/** Le numéro renvoyé par le serveur, sans écraser ce que l'admin a tapé dans la ligne du numéro depuis l'appel. */
const garderLaSaisie = (numero: NewsletterIssueRow, s: NewsletterIssueRow): NewsletterIssueRow =>
  ({ ...numero, subject: s.subject, preheader: s.preheader, audience: s.audience, slug: s.slug, scheduled_at: s.scheduled_at });
type ReponseTest = { sentTo?: string } | null;
type ReponseEnvoi = { recipientsCount?: number; refuses?: number; dejaEnvoye?: boolean } | null;

/** L'envoi répond une fois le numéro parti : la mise à jour de la liste chez Resend peut prendre quelques minutes. */
const DELAI_ENVOI_MS = 290_000;

const STATUTS: Record<NewsletterStatus, string> = {
  draft: 'Brouillon',
  scheduled: 'Programmé',
  sending: 'Envoi non terminé',
  sent: 'Envoyé',
  cancelled: 'Annulé',
};

export function EditorClient({ issue: initialIssue }: EditorClientProps) {
  const router = useRouter();
  const [issue, setIssue] = useState<NewsletterIssueRow>(initialIssue);
  const [content, setContent] = useState<NewsletterIssue>(initialIssue.content);
  const [pending, startTransition] = useTransition();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [messageEstUnEchec, setMessageEstUnEchec] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  // « Modifications non enregistrées » : l'écran diffère de ce qui est enregistré. Calculé, et non plus posé
  // par un effet qui se rallumait dès que l'enregistrement renvoyait le numéro (19/12/2026).
  const [enregistre, setEnregistre] = useState({ issue: initialIssue, content: initialIssue.content });
  // La page se recharge après un envoi : le numéro prend son nouveau statut, sans toucher à ce qui a été tapé.
  const [initialVu, setInitialVu] = useState(initialIssue);
  if (initialVu !== initialIssue) {
    setInitialVu(initialIssue);
    setIssue(garderLaSaisie(initialIssue, issue));
  }
  const dirty = content !== enregistre.content
    || issue.subject !== enregistre.issue.subject
    || (issue.preheader ?? '') !== (enregistre.issue.preheader ?? '')
    || issue.audience !== enregistre.issue.audience
    // Au jour près : la base réécrit la même heure sous une autre forme (« +00:00 » au lieu de « Z »).
    || issue.scheduled_at?.slice(0, 10) !== enregistre.issue.scheduled_at?.slice(0, 10)
    || issue.slug !== enregistre.issue.slug;

  const patchContent = useCallback((partial: Partial<NewsletterIssue>) => {
    setContent((c) => ({ ...c, ...partial }));
  }, []);
  // Le Relevé changé à partir de son dernier état : une photo qui arrive après l'envoi
  // n'efface pas ce qui a été tapé entre-temps.
  const patchBrief = useCallback((modifier: (b: BriefContenu) => BriefContenu) => {
    setContent((c) => (c.brief ? { ...c, brief: modifier(c.brief) } : c));
  }, []);

  /** Lance une action, affiche `pendant`, puis la phrase rendue par l'action (null : elle a déjà affiché son échec). */
  const agir = useCallback((action: () => Promise<string | null>, { pendant = null, reste = false }: { pendant?: string | null; reste?: boolean } = {}) => {
    setSaveMessage(pendant);
    setMessageEstUnEchec(false);
    startTransition(async () => {
      const message = await action();
      if (message === null) return;
      setSaveMessage(message);
      if (!reste) setTimeout(() => setSaveMessage((m) => (m === message ? null : m)), 4000);
    });
  }, []);

  const echouer = useCallback((message: string): null => {
    setMessageEstUnEchec(true);
    setSaveMessage(message);
    return null;
  }, []);

  /** Enregistre ce qui est à l'écran, avec un nouveau statut éventuel. Faux si le serveur a refusé (le message est affiché). */
  const enregistrer = useCallback(async (statut?: NewsletterStatus): Promise<boolean> => {
    // Ce qui part au serveur, pour reconnaître ce qui bouge pendant l'enregistrement.
    const issueEnvoye = issue;
    const contenuEnvoye = content;
    const resultat = await envoiAdmin<ReponseNumero>(`/api/admin/newsletter/${issue.id}`, 'PATCH', {
      subject: issue.subject,
      preheader: issue.preheader,
      audience: issue.audience,
      slug: issue.slug,
      // Le mail lit l'objet et le texte d'aperçu dans le contenu ; l'admin les tape dans
      // la ligne du numéro. Sans cette copie, l'aperçu gris de la boîte de réception
      // restait vide (corrigé le 14/12/2026).
      content: { ...content, subject: issue.subject, preheader: issue.preheader ?? '' },
      scheduled_at: issue.scheduled_at,
      ...(statut ? { status: statut } : {}),
    });
    if (!resultat.ok) {
      echouer(resultat.message);
      return false;
    }
    const numero = resultat.donnees?.issue;
    if (!numero) {
      echouer("Le serveur n’a pas renvoyé le numéro enregistré. Rechargez la page pour vérifier ce qui a été gardé.");
      return false;
    }
    // Une frappe ou une photo arrivée pendant l'enregistrement reste à l'écran : la réponse ne remplace
    // que ce qui n'a pas bougé, et le reste est signalé « non enregistré » (19/12/2026).
    setEnregistre({ issue: numero, content: numero.content });
    setIssue((s) => (s === issueEnvoye ? numero : garderLaSaisie(numero, s)));
    setContent((c) => (c === contenuEnvoye ? numero.content : c));
    return true;
  }, [issue, content, echouer]);

  const save = () => agir(async () => ((await enregistrer()) ? 'Enregistré ✓' : null));

  // Le test et l'envoi partent de la version enregistrée : ce qui est à l'écran est donc enregistré d'abord (20/12/2026).
  const sendTest = () => agir(async () => {
    if (dirty && !(await enregistrer())) return null;
    const resultat = await envoiAdmin<ReponseTest>(`/api/admin/newsletter/${issue.id}/test`, 'POST', { to: testEmail || undefined });
    if (!resultat.ok) return echouer(resultat.message);
    return `Test envoyé à ${resultat.donnees?.sentTo ?? 'votre adresse'} ✓`;
  });

  // La date et le statut partent ensemble : avant, « Programmer » sans « Enregistrer » laissait le numéro
  // sans date, et il ne partait jamais (20/12/2026).
  const programmer = () => agir(async () => ((await enregistrer('scheduled')) ? 'Programmé ✓' : null));
  const deprogrammer = () => agir(async () => ((await enregistrer('draft')) ? 'Programmation annulée\u00a0: le numéro est redevenu un brouillon.' : null));

  const envoyer = () => {
    const question = issue.status === 'sending'
      ? "Reprendre l’envoi\u202f? Seule la partie qui n’est pas encore partie sera envoyée."
      : "Envoyer maintenant à toute l’audience choisie\u202f? Cette action est irréversible.";
    if (!confirm(question)) return;
    agir(async () => {
      if (dirty && !(await enregistrer())) return null;
      const resultat = await envoiAdmin<ReponseEnvoi>(`/api/admin/newsletter/${issue.id}/send`, 'POST', undefined, DELAI_ENVOI_MS);
      router.refresh();
      if (!resultat.ok) return echouer(resultat.message);
      const { recipientsCount = 0, refuses = 0, dejaEnvoye = false } = resultat.donnees ?? {};
      if (dejaEnvoye) return "Ce numéro était déjà parti\u00a0: rien n’a été renvoyé.";
      const s = (n: number) => (n > 1 ? 's' : '');
      return `Envoyé à ${recipientsCount} destinataire${s(recipientsCount)} ✓${refuses ? ` (${refuses} adresse${s(refuses)} refusée${s(refuses)} par Resend)` : ''}`;
    }, { pendant: 'Envoi en cours, gardez cette page ouverte…', reste: true });
  };

  const deleteIssue = useCallback(() => {
    if (!confirm('Mettre ce brouillon à la corbeille\u202f? Vous pourrez l’y remettre en place pendant 30\u00a0jours, depuis Contenu, Corbeille.')) return;
    setSaveMessage(null);
    setMessageEstUnEchec(false);
    startTransition(async () => {
      const resultat = await envoiAdmin(`/api/admin/newsletter/${issue.id}`, 'DELETE');
      if (!resultat.ok) {
        setMessageEstUnEchec(true);
        setSaveMessage(resultat.message);
        return;
      }
      router.push('/admin/newsletter');
    });
  }, [issue.id, router]);

  return (
    <div className="min-h-screen bg-muted">
      <header className="sticky top-0 z-20 border-b border-foreground/10 bg-white shadow-xs">
        <div className={`mx-auto flex ${content.brief ? 'max-w-7xl' : 'max-w-5xl'} flex-wrap items-center gap-3 px-6 py-3`}>
          <Link href="/admin/newsletter" className="text-xs text-foreground/55 hover:text-foreground">← Retour</Link>
          <span className="text-xs font-bold uppercase tracking-wider text-gold">N°{String(issue.number).padStart(2, '0')}</span>
          <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold">{STATUTS[issue.status]}</span>
          <span className="ml-auto" />
          {saveMessage ? (
            <span
              role={messageEstUnEchec ? 'alert' : undefined}
              className={messageEstUnEchec ? 'text-xs font-semibold text-red-700' : 'text-xs text-foreground/70'}
            >
              {souder(saveMessage, 32)}
            </span>
          ) : null}
          {dirty ? <span className="text-xs italic text-amber-700">Modifications non enregistrées</span> : null}
          <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted">
            <Eye className="h-3.5 w-3.5" /> Aperçu
          </button>
          <button type="button" onClick={save} disabled={pending} className="inline-flex items-center gap-1 rounded-md bg-foreground px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
            <Save className="h-3.5 w-3.5" /> {pending ? '…' : 'Enregistrer'}
          </button>
        </div>
      </header>

      {/* Le Relevé NFI (le Brief NFI du 14/12/2026, renommé le 19/12) a son propre formulaire ; les barres du haut et du bas restent les mêmes. */}
      {content.brief ? (
        <EditorBrief issue={issue} setIssue={setIssue} content={content} brief={content.brief} patchContent={patchContent} patchBrief={patchBrief} />
      ) : <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        {issue.status === 'draft' ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-white p-4 text-sm">
            <span className="text-foreground/70">Ce brouillon a encore l’ancien gabarit.</span>
            <button type="button" onClick={() => patchContent({ brief: briefVide() })} className="rounded-md bg-foreground px-3 py-1.5 text-xs font-semibold text-white">
              Passer au gabarit du Relevé NFI
            </button>
          </div>
        ) : null}
        {/* META */}
        <FormSection title="Métadonnées">
          <Field label="Sujet de l’email">
            <input
              type="text"
              value={issue.subject}
              onChange={(e) => setIssue((s) => ({ ...s, subject: e.target.value }))}
              maxLength={200}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Pré-en-tête (preview gris dans la boîte de réception)">
            <input
              type="text"
              value={issue.preheader ?? ''}
              onChange={(e) => setIssue((s) => ({ ...s, preheader: e.target.value }))}
              maxLength={200}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Accroche éditoriale (cover, ~80 chars)" hint="Affichée dans la cover sous le wordmark NFI REPORT">
            <input
              type="text"
              value={content.coverHeadline ?? ''}
              onChange={(e) => patchContent({ coverHeadline: e.target.value })}
              maxLength={120}
              placeholder="Cette semaine&nbsp;: l’or pulvérise son record, la BRVM se réveille."
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Type d’édition">
              <select
                value={content.editionType ?? 'standard'}
                onChange={(e) => patchContent({ editionType: e.target.value as 'standard' | 'special' | 'flash' })}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              >
                <option value="standard">Standard</option>
                <option value="special">Édition spéciale</option>
                <option value="flash">Flash exclusif</option>
              </select>
            </Field>
            <Field label="Audience">
              <select
                value={issue.audience}
                onChange={(e) => setIssue((s) => ({ ...s, audience: e.target.value as NewsletterAudience }))}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              >
                <option value="premium">NFI+ uniquement</option>
                <option value="free">Lecteurs gratuits</option>
                <option value="all">Tous les abonnés</option>
              </select>
            </Field>
            <Field label="Slug (URL archive)">
              <input
                type="text"
                value={issue.slug}
                onChange={(e) => setIssue((s) => ({ ...s, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-') }))}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm font-mono"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date affichée dans l’éd." hint="Auto-rempli au lundi prochain à la création">
              <input
                type="text"
                value={content.issueDateLabel}
                onChange={(e) => patchContent({ issueDateLabel: e.target.value })}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Prochain numéro (footer)">
              <input
                type="text"
                value={content.nextIssueLabel ?? ''}
                onChange={(e) => patchContent({ nextIssueLabel: e.target.value })}
                placeholder="Lundi 18 mai · 7h GMT"
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
          </div>
          <Field label="Temps de lecture (min)">
            <input
              type="number"
              min={1}
              max={60}
              value={content.readTimeMinutes ?? 7}
              onChange={(e) => patchContent({ readTimeMinutes: Number(e.target.value) })}
              className="w-32 rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
        </FormSection>

        {/* EDITO NOTE */}
        <FormSection title="Mot du rédacteur (optionnel)">
          <p className="text-xs text-foreground/55">{"Ouverture chaleureuse de la newsletter. S’affiche entre la cover et la citation."}</p>
          <Field label="Eyebrow (petit titre or)">
            <input
              type="text"
              value={content.editoNote?.eyebrow ?? ''}
              onChange={(e) => patchContent({ editoNote: { ...(content.editoNote ?? { body: '' }), eyebrow: e.target.value } })}
              placeholder="Bonjour"
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Texte du mot" hint="Gras, italique, lien autorisés">
            <MiniRichTextEditor
              value={content.editoNote?.body ?? ''}
              onChange={(html) => patchContent({ editoNote: { ...(content.editoNote ?? { body: '' }), body: html } })}
              placeholder="Bienvenue dans cette édition…"
              rows={6}
            />
          </Field>
          <Field label="Signature (en italique or sous le mot)">
            <input
              type="text"
              value={content.editoNote?.signature ?? ''}
              onChange={(e) => patchContent({ editoNote: { ...(content.editoNote ?? { body: '' }), signature: e.target.value } })}
              placeholder="La rédaction NFI REPORT"
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
        </FormSection>

        {/* INTRO */}
        <FormSection title="Introduction">
          <Field label="Eyebrow (petit titre or au-dessus)">
            <input
              type="text"
              value={content.intro.eyebrow ?? ''}
              onChange={(e) => patchContent({ intro: { ...content.intro, eyebrow: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Titre principal">
            <input
              type="text"
              value={content.intro.heading}
              onChange={(e) => patchContent({ intro: { ...content.intro, heading: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-base font-semibold"
            />
          </Field>
          <Field label="Paragraphe d’intro (avec lettrine or auto)" hint="Gras, italique, lien autorisés">
            <MiniRichTextEditor
              value={content.intro.paragraph}
              onChange={(html) => patchContent({ intro: { ...content.intro, paragraph: html } })}
              placeholder="Pendant que le cours de l’or atteint un nouveau record…"
            />
          </Field>
          <RepeatableSection
            label="Au sommaire"
            items={content.intro.summary ?? []}
            onAdd={() => patchContent({
              intro: { ...content.intro, summary: [...(content.intro.summary ?? []), { number: String((content.intro.summary?.length ?? 0) + 1).padStart(2, '0'), label: '' }] },
            })}
            onRemove={(idx) => patchContent({
              intro: { ...content.intro, summary: (content.intro.summary ?? []).filter((_, i) => i !== idx) },
            })}
            renderItem={(item, idx) => (
              <div className="grid grid-cols-[80px_1fr] gap-2">
                <input
                  type="text"
                  value={item.number}
                  onChange={(e) => patchContent({
                    intro: {
                      ...content.intro,
                      summary: (content.intro.summary ?? []).map((it, i) => i === idx ? { ...it, number: e.target.value } : it),
                    },
                  })}
                  className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-mono"
                />
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => patchContent({
                    intro: {
                      ...content.intro,
                      summary: (content.intro.summary ?? []).map((it, i) => i === idx ? { ...it, label: e.target.value } : it),
                    },
                  })}
                  className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm"
                />
              </div>
            )}
          />
        </FormSection>

        {/* MARKET */}
        <FormSection title="Tableau de bord marchés">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gold/40 bg-gold/5 p-3">
            <input
              type="checkbox"
              checked={!!content.market.autoSync}
              onChange={(e) => patchContent({ market: { ...content.market, autoSync: e.target.checked } })}
              className="mt-1 h-4 w-4 accent-foreground"
            />
            <div className="flex-1 text-sm">
              <span className="font-semibold text-foreground">Synchroniser automatiquement avec les vraies données du site</span>
              <p className="mt-0.5 text-xs text-foreground/60">{"Si activé, le tableau ci-dessous est ignoré\u00a0: la newsletter prend les valeurs vivantes depuis la table market_data du dashboard admin (BRVM, EUR/XOF, USD/XOF, Or, Brent, Uranium). Recommandé."}</p>
            </div>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Titre du tableau">
              <input
                type="text"
                value={content.market.title ?? ''}
                onChange={(e) => patchContent({ market: { ...content.market, title: e.target.value } })}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Source (BCEAO, BRVM, …), ignorée si la mise à jour automatique est active">
              <input
                type="text"
                value={content.market.source ?? ''}
                onChange={(e) => patchContent({ market: { ...content.market, source: e.target.value } })}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
                disabled={content.market.autoSync}
              />
            </Field>
          </div>
          <Field label="Légende">
            <input
              type="text"
              value={content.market.caption ?? ''}
              onChange={(e) => patchContent({ market: { ...content.market, caption: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <RepeatableSection
            label="Lignes du tableau"
            items={content.market.rows}
            onAdd={() => patchContent({ market: { ...content.market, rows: [...content.market.rows, { label: '', value: '', changePercent: 0 }] } })}
            onRemove={(idx) => patchContent({ market: { ...content.market, rows: content.market.rows.filter((_, i) => i !== idx) } })}
            renderItem={(row, idx) => (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input
                  placeholder="Nom (ex.&nbsp;: BRVM Composite)"
                  value={row.label}
                  onChange={(e) => patchContent({ market: { ...content.market, rows: content.market.rows.map((r, i) => i === idx ? { ...r, label: e.target.value } : r) } })}
                  className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm"
                />
                <input
                  placeholder="Valeur"
                  value={row.value}
                  onChange={(e) => patchContent({ market: { ...content.market, rows: content.market.rows.map((r, i) => i === idx ? { ...r, value: e.target.value } : r) } })}
                  className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-mono"
                />
                <input
                  placeholder="Unité (pts, USD, %)"
                  value={row.unit ?? ''}
                  onChange={(e) => patchContent({ market: { ...content.market, rows: content.market.rows.map((r, i) => i === idx ? { ...r, unit: e.target.value } : r) } })}
                  className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Variation %"
                  value={row.changePercent}
                  onChange={(e) => patchContent({ market: { ...content.market, rows: content.market.rows.map((r, i) => i === idx ? { ...r, changePercent: Number(e.target.value) } : r) } })}
                  className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-mono"
                />
              </div>
            )}
          />
        </FormSection>

        {/* NIGER KPI */}
        <FormSection title="Niger en chiffres (bloc KPI noir, optionnel)">
          <p className="text-xs text-foreground/55">Trois indicateurs clés (croissance, inflation, dette) pour cadrer toute analyse Niger.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Eyebrow (petit titre or)">
              <input
                type="text"
                value={content.nigerKpi?.eyebrow ?? ''}
                onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), eyebrow: e.target.value } })}
                placeholder="Niger en chiffres"
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Titre">
              <input
                type="text"
                value={content.nigerKpi?.title ?? ''}
                onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), title: e.target.value } })}
                placeholder="L’économie nigérienne, en un coup d’œil"
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
          </div>
          <Field label="Légende">
            <input
              type="text"
              value={content.nigerKpi?.caption ?? ''}
              onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), caption: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <RepeatableSection
            label="Indicateurs (3 idéalement)"
            items={content.nigerKpi?.items ?? []}
            onAdd={() => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: [...(content.nigerKpi?.items ?? []), { label: '', value: '' }] } })}
            onRemove={(idx) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: (content.nigerKpi?.items ?? []).filter((_, i) => i !== idx) } })}
            renderItem={(it, idx) => (
              <div className="space-y-2">
                <input
                  placeholder="Label (ex.&nbsp;: Croissance PIB 2026)"
                  value={it.label}
                  onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: (content.nigerKpi?.items ?? []).map((x, i) => i === idx ? { ...x, label: e.target.value } : x) } })}
                  className="w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-semibold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="Valeur (ex.&nbsp;: +6,2)"
                    value={it.value}
                    onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: (content.nigerKpi?.items ?? []).map((x, i) => i === idx ? { ...x, value: e.target.value } : x) } })}
                    className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-mono"
                  />
                  <input
                    placeholder="Unité (%, FCFA, $)"
                    value={it.unit ?? ''}
                    onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: (content.nigerKpi?.items ?? []).map((x, i) => i === idx ? { ...x, unit: e.target.value } : x) } })}
                    className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm"
                  />
                </div>
                <input
                  placeholder="Précision / delta (ex.&nbsp;: projection FMI · article IV)"
                  value={it.delta ?? ''}
                  onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: (content.nigerKpi?.items ?? []).map((x, i) => i === idx ? { ...x, delta: e.target.value } : x) } })}
                  className="w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm"
                />
                <input
                  placeholder="Source (ex.&nbsp;: FMI, avril 2026)"
                  value={it.source ?? ''}
                  onChange={(e) => patchContent({ nigerKpi: { ...(content.nigerKpi ?? { items: [] }), items: (content.nigerKpi?.items ?? []).map((x, i) => i === idx ? { ...x, source: e.target.value } : x) } })}
                  className="w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm italic text-foreground/70"
                />
              </div>
            )}
          />
        </FormSection>

        {/* HEADLINES */}
        <FormSection title="Analyses (cartes principales)">
          <p className="text-xs text-foreground/55">Idéalement 1 à 3 analyses, structurées en 3 angles&nbsp;: ce qui se passe, ce que ça veut dire, pourquoi ça compte.</p>
          <RepeatableSection
            label="Analyses"
            items={content.headlines}
            onAdd={() => patchContent({ headlines: [...content.headlines, { title: '', whatHappening: '', whatItMeans: '', whyCare: '' }] })}
            onRemove={(idx) => patchContent({ headlines: content.headlines.filter((_, i) => i !== idx) })}
            renderItem={(h, idx) => (
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <input placeholder="Eyebrow (ex.&nbsp;: Analyse · Industrie)" value={h.eyebrow ?? ''} onChange={(e) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, eyebrow: e.target.value } : x) })} className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm" />
                  <input placeholder="Emoji (🪙 📈 🌾)" value={h.emoji ?? ''} onChange={(e) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, emoji: e.target.value } : x) })} className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm" />
                  <input placeholder="Numéro section (III, IV)" value={h.sectionNumeral ?? ''} onChange={(e) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, sectionNumeral: e.target.value } : x) })} className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-mono" />
                </div>
                <input placeholder="Titre de l’analyse" value={h.title} onChange={(e) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, title: e.target.value } : x) })} className="w-full rounded-sm border border-foreground/15 bg-white px-3 py-2 text-base font-semibold" />
                <Field label="Ce qui se passe" hint="Gras/italique/lien">
                  <MiniRichTextEditor value={h.whatHappening} onChange={(html) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, whatHappening: html } : x) })} />
                </Field>
                <Field label="Ce que ça veut dire" hint="Gras/italique/lien">
                  <MiniRichTextEditor value={h.whatItMeans} onChange={(html) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, whatItMeans: html } : x) })} />
                </Field>
                <Field label="Pourquoi ça compte" hint="Gras/italique/lien">
                  <MiniRichTextEditor value={h.whyCare} onChange={(html) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, whyCare: html } : x) })} />
                </Field>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input placeholder="Texte du bouton CTA" value={h.ctaLabel ?? ''} onChange={(e) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, ctaLabel: e.target.value } : x) })} className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm" />
                  <ArticlePicker
                    value={h.ctaUrl}
                    onChange={(url) => patchContent({ headlines: content.headlines.map((x, i) => i === idx ? { ...x, ctaUrl: url } : x) })}
                    placeholder="URL article du site ou recherche…"
                  />
                </div>
              </div>
            )}
          />
        </FormSection>

        {/* QUOTE */}
        <FormSection title="Citation de la semaine (optionnel)">
          <Field label="Texte de la citation">
            <textarea
              value={content.quote?.text ?? ''}
              onChange={(e) => patchContent({ quote: { ...(content.quote ?? { text: '', author: '' }), text: e.target.value } })}
              rows={3}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Auteur">
              <input
                type="text"
                value={content.quote?.author ?? ''}
                onChange={(e) => patchContent({ quote: { ...(content.quote ?? { text: '', author: '' }), author: e.target.value } })}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Rôle (optionnel)">
              <input
                type="text"
                value={content.quote?.role ?? ''}
                onChange={(e) => patchContent({ quote: { ...(content.quote ?? { text: '', author: '' }), role: e.target.value } })}
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
          </div>
          <AssetUploader
            label="Photo de l’auteur (optionnel, ronde dans la newsletter)"
            value={content.quote?.authorPhotoUrl}
            onChange={(url) => patchContent({ quote: { ...(content.quote ?? { text: '', author: '' }), authorPhotoUrl: url } })}
          />
          <AssetUploader
            label="Visuel finalisé du post du lundi (optionnel, remplace le rendu texte)"
            value={content.quote?.postImageUrl}
            onChange={(url) => patchContent({ quote: { ...(content.quote ?? { text: '', author: '' }), postImageUrl: url } })}
          />
        </FormSection>

        {/* DIGEST */}
        <FormSection title="Digest de la semaine (optionnel)">
          <Field label="Titre">
            <input
              type="text"
              value={content.digest?.title ?? ''}
              onChange={(e) => patchContent({ digest: { ...(content.digest ?? { items: [] }), title: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <RepeatableSection
            label="Items"
            items={content.digest?.items ?? []}
            onAdd={() => patchContent({ digest: { ...(content.digest ?? { items: [] }), items: [...(content.digest?.items ?? []), { title: '', body: '' }] } })}
            onRemove={(idx) => patchContent({ digest: { ...(content.digest ?? { items: [] }), items: (content.digest?.items ?? []).filter((_, i) => i !== idx) } })}
            renderItem={(it, idx) => (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-[60px_1fr]">
                  <input placeholder="🌾" value={it.emoji ?? ''} onChange={(e) => patchContent({ digest: { ...(content.digest ?? { items: [] }), items: (content.digest?.items ?? []).map((x, i) => i === idx ? { ...x, emoji: e.target.value } : x) } })} className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm" />
                  <input placeholder="Titre" value={it.title} onChange={(e) => patchContent({ digest: { ...(content.digest ?? { items: [] }), items: (content.digest?.items ?? []).map((x, i) => i === idx ? { ...x, title: e.target.value } : x) } })} className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-semibold" />
                </div>
                <MiniRichTextEditor
                  value={it.body}
                  onChange={(html) => patchContent({ digest: { ...(content.digest ?? { items: [] }), items: (content.digest?.items ?? []).map((x, i) => i === idx ? { ...x, body: html } : x) } })}
                />
              </div>
            )}
          />
        </FormSection>

        {/* RADAR */}
        <FormSection title="Sur notre radar (optionnel)">
          <Field label="Titre">
            <input
              type="text"
              value={content.radar?.title ?? ''}
              onChange={(e) => patchContent({ radar: { ...(content.radar ?? { items: [] }), title: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <RepeatableSection
            label="Items"
            items={content.radar?.items ?? []}
            onAdd={() => patchContent({ radar: { ...(content.radar ?? { items: [] }), items: [...(content.radar?.items ?? []), { title: '' }] } })}
            onRemove={(idx) => patchContent({ radar: { ...(content.radar ?? { items: [] }), items: (content.radar?.items ?? []).filter((_, i) => i !== idx) } })}
            renderItem={(it, idx) => (
              <div className="space-y-2">
                <input placeholder="Titre" value={it.title} onChange={(e) => patchContent({ radar: { ...(content.radar ?? { items: [] }), items: (content.radar?.items ?? []).map((x, i) => i === idx ? { ...x, title: e.target.value } : x) } })} className="w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-semibold" />
                <input placeholder="Indication courte" value={it.hint ?? ''} onChange={(e) => patchContent({ radar: { ...(content.radar ?? { items: [] }), items: (content.radar?.items ?? []).map((x, i) => i === idx ? { ...x, hint: e.target.value } : x) } })} className="w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm" />
                <ArticlePicker
                  value={it.url}
                  onChange={(url) => patchContent({ radar: { ...(content.radar ?? { items: [] }), items: (content.radar?.items ?? []).map((x, i) => i === idx ? { ...x, url } : x) } })}
                  placeholder="URL (article ou source externe)…"
                />
              </div>
            )}
          />
        </FormSection>

        {/* IMAGE D'ILLUSTRATION (chart) */}
        <FormSection title="Image / graphique d’illustration (optionnel)">
          <Field label="Titre du graphique">
            <input
              type="text"
              value={content.chart?.title ?? ''}
              onChange={(e) => patchContent({ chart: { ...(content.chart ?? { title: '', imageUrl: '', imageAlt: '' }), title: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <AssetUploader
            label="Image (PNG/JPG/SVG)"
            value={content.chart?.imageUrl}
            onChange={(url) => patchContent({ chart: { ...(content.chart ?? { title: '', imageUrl: '', imageAlt: '' }), imageUrl: url ?? '' } })}
          />
          <Field label="Légende">
            <input
              type="text"
              value={content.chart?.caption ?? ''}
              onChange={(e) => patchContent({ chart: { ...(content.chart ?? { title: '', imageUrl: '', imageAlt: '' }), caption: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Source (ex.&nbsp;: LBMA, données mensuelles)">
            <input
              type="text"
              value={content.chart?.source ?? ''}
              onChange={(e) => patchContent({ chart: { ...(content.chart ?? { title: '', imageUrl: '', imageAlt: '' }), source: e.target.value } })}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
        </FormSection>

        {/* TOOLS PROMO */}
        <FormSection title="Simulateurs NFI+ (promo, optionnel)">
          <p className="text-xs text-foreground/55">Met en avant vos simulateurs/calculateurs financiers pour fidéliser et convertir.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Eyebrow (petit titre or)">
              <input
                type="text"
                value={content.toolsPromo?.eyebrow ?? ''}
                onChange={(e) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), eyebrow: e.target.value } })}
                placeholder="Vos simulateurs NFI+"
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Titre principal">
              <input
                type="text"
                value={content.toolsPromo?.title ?? ''}
                onChange={(e) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), title: e.target.value } })}
                placeholder="Mettez vos analyses en chiffres"
                className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
              />
            </Field>
          </div>
          <Field label="Description courte">
            <textarea
              value={content.toolsPromo?.caption ?? ''}
              onChange={(e) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), caption: e.target.value } })}
              rows={2}
              className="w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-sm"
            />
          </Field>
          <RepeatableSection
            label="Simulateurs mis en avant"
            items={content.toolsPromo?.items ?? []}
            onAdd={() => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), items: [...(content.toolsPromo?.items ?? []), { title: '', description: '', url: '' }] } })}
            onRemove={(idx) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), items: (content.toolsPromo?.items ?? []).filter((_, i) => i !== idx) } })}
            renderItem={(it, idx) => (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-[80px_1fr]">
                  <input
                    placeholder="📈"
                    value={it.emoji ?? ''}
                    onChange={(e) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), items: (content.toolsPromo?.items ?? []).map((x, i) => i === idx ? { ...x, emoji: e.target.value } : x) } })}
                    className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-base"
                  />
                  <input
                    placeholder="Nom du simulateur"
                    value={it.title}
                    onChange={(e) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), items: (content.toolsPromo?.items ?? []).map((x, i) => i === idx ? { ...x, title: e.target.value } : x) } })}
                    className="rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm font-semibold"
                  />
                </div>
                <input
                  placeholder="1 ligne d’accroche (ex.&nbsp;: Mensualités, coût total, capacité d’endettement)"
                  value={it.description}
                  onChange={(e) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), items: (content.toolsPromo?.items ?? []).map((x, i) => i === idx ? { ...x, description: e.target.value } : x) } })}
                  className="w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-sm"
                />
                <ArticlePicker
                  value={it.url}
                  onChange={(url) => patchContent({ toolsPromo: { ...(content.toolsPromo ?? { items: [] }), items: (content.toolsPromo?.items ?? []).map((x, i) => i === idx ? { ...x, url: url ?? '' } : x) } })}
                  placeholder="Adresse du simulateur (ex.&nbsp;: nfireport.com/simulateurs/emprunt)"
                />
              </div>
            )}
          />
        </FormSection>

        {/* DISCOVER (autres rubriques du site) - extrait dans EditorDiscoverSection.tsx (QUAL-H4) */}
        <EditorDiscoverSection content={content} patchContent={patchContent} />

      </main>}

      {/* Barre d'envoi : collée au bas de l'écran sur ordinateur, dans la colonne du contenu ;
          sur téléphone et tablette, rangée en fin de page. Sur téléphone, fixée, elle prenait
          près de la moitié de l'écran (14/12/2026). Fixée à toute la largeur, elle passait sous
          le menu de gauche de l'admin sur ordinateur, et sous son menu du bas sur tablette, qui
          cachait « Envoyer » (contrôle des écrans dans le vrai cadre de l'admin, 20/12/2026). */}
      <footer className="border-t border-foreground/10 bg-white shadow-lg lg:sticky lg:bottom-0 lg:z-20">
        <div className={`mx-auto flex ${content.brief ? 'max-w-7xl' : 'max-w-5xl'} flex-wrap items-center gap-3 px-6 py-3`}>
          {issue.envoi_erreur ? (
            <p role="alert" className="w-full text-sm font-semibold text-red-700">{souder(`Dernier envoi\u00a0: ${issue.envoi_erreur}`, 32)}</p>
          ) : null}
          <input
            type="email"
            aria-label="Adresse qui reçoit le test"
            placeholder="Adresse du test (vide&nbsp;: la vôtre)"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="w-full rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-base sm:w-72"
          />
          <button type="button" onClick={sendTest} disabled={pending} className="inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50">
            <Mail className="h-3.5 w-3.5" /> Envoi test
          </button>
          <span className="ml-auto" />
          {issue.status === 'draft' || issue.status === 'scheduled' ? (
            <>
              {/* Sur un petit téléphone, « vers 8 h à Niamey » passe sous la date au lieu d'écraser
                  le champ, qui gardait « 07/01/20 » (contrôle des écrans, 20/12/2026). */}
              <label className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground/70">
                <span className="whitespace-nowrap">Départ le</span>
                {/* Le site passe une fois par jour, à 7 h GMT : seul le jour se choisit. */}
                <input
                  type="date"
                  value={issue.scheduled_at?.slice(0, 10) ?? ''}
                  onChange={(e) => {
                    const jour = e.target.value;
                    setIssue((s) => ({ ...s, scheduled_at: jour ? `${jour}T07:00:00.000Z` : null }));
                    // La date en haut du mail suit le départ : c'est elle qui dit si le numéro porte la citation du lundi.
                    if (jour && content.brief) patchContent({ issueDateLabel: dateDuMail(jour) });
                  }}
                  className="min-w-40 rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-base text-foreground"
                />
                <span className="whitespace-nowrap">vers 8&nbsp;h à Niamey</span>
              </label>
              <button type="button" onClick={programmer} disabled={pending || !issue.scheduled_at || (issue.status === 'scheduled' && !dirty)} className="inline-flex items-center gap-1 rounded-md bg-gold px-3 py-1.5 text-sm font-semibold text-primary disabled:opacity-50">
                <Calendar className="h-3.5 w-3.5" /> {issue.status === 'scheduled' ? 'Programmé' : 'Programmer'}
              </button>
            </>
          ) : null}
          {issue.status === 'scheduled' ? (
            <button type="button" onClick={deprogrammer} disabled={pending} className="inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50">
              Annuler la programmation
            </button>
          ) : null}
          <button
            type="button"
            onClick={envoyer}
            disabled={pending || issue.status === 'sent' || issue.status === 'cancelled'}
            title="Envoie à tous les abonnés actifs, selon l’audience choisie."
            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> {issue.status === 'sent' ? 'Déjà envoyé' : issue.status === 'sending' ? "Reprendre l’envoi" : 'Envoyer maintenant'}
          </button>
          {issue.status === 'draft' ? (
            <button type="button" onClick={deleteIssue} disabled={pending} className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              <Trash2 className="h-3.5 w-3.5" /> Supprimer
            </button>
          ) : null}
        </div>
      </footer>

      {/* PREVIEW MODAL. Le mail tient sans déborder à partir de 330 px (aperçu en direct) :
          dans une fenêtre plus étroite, celle de l'iPhone SE, il est réduit au lieu d'être coupé.
          Marges des bords de l'iPhone comprises, pour l'admin ouvert depuis l'écran d'accueil (24/12/2026). */}
      {previewOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={() => setPreviewOpen(false)}>
          <div className="relative h-full max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPreviewOpen(false)} className="absolute right-2 top-2 z-10 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold shadow-sm">Fermer</button>
            <ApercuParAdresse adresse={`/api/admin/newsletter/${issue.id}/preview`} titre="Aperçu du Relevé NFI" largeurMin={330} hauteur="100%" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

