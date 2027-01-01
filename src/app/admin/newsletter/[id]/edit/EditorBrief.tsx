'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { ZONES, type BriefContenu, type BriefGraphique, type BriefPhoto, type BriefRepere, type BriefTuile, type ZoneBreve } from '@/emails/brief/types';
import { estUnLundi, lireDate, jourEnLettres } from '@/emails/brief/jour';
import { DE_LA_RUBRIQUE, LIEU_DE_LA_RUBRIQUE, RUBRIQUES } from '@/emails/brief/rendu';
import type { NewsletterIssue } from '@/emails/types';
import type { NewsletterAudience, NewsletterIssueRow } from '@/lib/newsletter/issues';
import type { MarchesDuBrief } from '@/lib/newsletter/marches-brief';
import { appelAdmin } from '@/app/admin/lib/appel-admin';
import { FormSection, Field, RepeatableSection } from './EditorFormParts';
import { PhotoBrief } from './PhotoBrief';
import { ApercuBrief } from './ApercuBrief';

interface EditorBriefProps {
  issue: NewsletterIssueRow;
  setIssue: Dispatch<SetStateAction<NewsletterIssueRow>>;
  content: NewsletterIssue;
  brief: BriefContenu;
  patchContent: (partial: Partial<NewsletterIssue>) => void;
  /** Change le Relevé à partir de son état le plus récent (photos envoyées, crédits gravés). */
  patchBrief: (modifier: (b: BriefContenu) => BriefContenu) => void;
}

type ModifierPhoto = (photo: BriefPhoto | undefined) => BriefPhoto | undefined;


// 16 px : en dessous, l'iPhone et l'iPad zooment sur le champ touché (contrôle des écrans, 14/12/2026).
const CHAMP = 'w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-base';
const PETIT = 'w-full rounded-sm border border-foreground/15 bg-white px-2 py-1 text-base';

function Ligne({ value, onChange, placeholder, className = CHAMP }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={className} />;
}
function Zone({ value, onChange, placeholder, rows = 3 }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  // Le champ grandit avec son texte (Chrome et Safari récents) ; ailleurs, il garde ses lignes et défile.
  return <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows} className={`${CHAMP} field-sizing-content ${rows > 2 ? 'min-h-24' : 'min-h-18'}`} />;
}

/** Un graphique à deux barres, prêt à remplir. */
const GRAPHIQUE_VIDE: BriefGraphique = { titre: '', barres: [{ nom: '', valeur: '' }, { nom: '', valeur: '' }], note: '' };

/**
 * Le chiffre d'une info, l'endroit et le jour (choix du propriétaire du 01/01/2027) : ils font sa ligne
 * dans la semaine en chiffres, et le grand chiffre au-dessus d'une brève.
 */
function Repere({ valeur, onChange, lieu, avecPrecision = true }: { valeur: BriefRepere; onChange: (r: BriefRepere) => void; lieu: string; avecPrecision?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Ligne className={`${PETIT} font-semibold`} value={valeur.chiffre ?? ''} onChange={(v) => onChange({ chiffre: v })} placeholder="Chiffre&nbsp;: 643" />
      <Ligne className={PETIT} value={valeur.unite ?? ''} onChange={(v) => onChange({ unite: v })} placeholder="Unité&nbsp;: milliards FCFA" />
      {avecPrecision ? (
        <div className="col-span-2">
          <Ligne className={PETIT} value={valeur.precision ?? ''} onChange={(v) => onChange({ precision: v })} placeholder="Précision&nbsp;: de budget pour 2027" />
        </div>
      ) : null}
      <Ligne className={PETIT} value={valeur.lieu ?? ''} onChange={(v) => onChange({ lieu: v })} placeholder={`Lieu\u00a0: ${lieu}`} />
      <Ligne className={PETIT} value={valeur.date ?? ''} onChange={(v) => onChange({ date: v })} placeholder="Jour&nbsp;: 28 décembre" />
    </div>
  );
}

/** « −1,12 », « +1,8 », « 0,5 % » : le nombre que l'on tape, ou rien. */
export function lireVariation(s: string): number | null {
  const t = s.trim().replace(/[\s\u00a0\u202f%]/g, '').replace('−', '-').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/**
 * Le formulaire du Relevé NFI, dans l'ordre du mail : la une, « Bonjour. », l'info de la
 * semaine, les brèves, les marchés, l'agenda, le mot de la semaine. L'aperçu se met à
 * jour pendant la frappe ; « Enregistrer », le test et l'envoi restent dans les barres.
 *
 * La citation ne se remplit que dans le numéro du lundi (choix du propriétaire du 01/01/2027) : la date
 * en haut du mail le dit, et choisir le jour du départ, en bas de page, l'écrit toute seule.
 */
export function EditorBrief({ issue, setIssue, content, brief, patchContent, patchBrief }: EditorBriefProps) {
  const maj = (partiel: Partial<BriefContenu>) => patchBrief((b) => ({ ...b, ...partiel }));
  // Les photos changent toujours le Relevé tel qu'il est au moment où elles arrivent.
  const photoUne = (f: ModifierPhoto) => patchBrief((b) => ({ ...b, citation: { ...b.citation, portrait: f(b.citation.portrait) } }));
  const photoInfo = (f: ModifierPhoto) => patchBrief((b) => ({ ...b, info: { ...b.info, photo: f(b.info.photo) } }));
  const photoBreve = (i: number) => (f: ModifierPhoto) => patchBrief((b) => ({ ...b, breves: b.breves.map((y, j) => (j === i ? { ...y, photo: f(y.photo) } : y)) }));
  const lundi = estUnLundi(content.issueDateLabel);
  const jourDuNumero = lireDate(content.issueDateLabel);
  const majInfo = (partiel: Partial<BriefContenu['info']>) => maj({ info: { ...brief.info, ...partiel } });
  const majGraphique = (partiel: Partial<BriefGraphique>) => majInfo({ graphique: { ...GRAPHIQUE_VIDE, ...brief.info.graphique, ...partiel } });
  const sansRubrique = brief.breves.map((x, i) => ({ x, i })).filter(({ x }) => !x.zone || !ZONES.includes(x.zone));
  const [marches, setMarches] = useState<{ attente: boolean; message: string | null; echec: boolean }>({ attente: false, message: null, echec: false });

  const majTuile = (i: number, partiel: Partial<BriefTuile>) =>
    maj({ marches: { ...brief.marches, tuiles: brief.marches.tuiles.map((t, j) => (j === i ? { ...t, ...partiel } : t)) } });

  async function remplirMarches() {
    setMarches({ attente: true, message: null, echec: false });
    const depart = issue.scheduled_at?.slice(0, 10) || jourDuNumero;
    const r = await appelAdmin<MarchesDuBrief>(`/api/admin/newsletter/brief-marches${depart ? `?depart=${depart}` : ''}`);
    if (!r.ok) {
      setMarches({ attente: false, message: r.message, echec: true });
      return;
    }
    const m = r.donnees;
    // Les cases rejoignent le Relevé tel qu'il est à l'arrivée des cours : ce qui a été tapé pendant
    // le chargement reste (relecture du 19/12/2026).
    patchBrief((b) => ({ ...b, marches: { ...b.marches, tuiles: m.tuiles, note: m.note, au: m.date } }));
    setMarches({
      attente: false,
      echec: m.manquants.length > 0,
      message: [
        `Clôtures du ${m.jour} rangées dans les cases.`,
        m.attendue ? `Celles du ${m.attendue}, attendues pour ce départ, ne sont pas encore connues : recliquez avant l’envoi.` : '',
        m.manquants.length ? `Pas de cours fiable pour ${m.manquants.join(', ')}\u00a0: la case reste vide et ne s’affichera pas.` : '',
        m.sansVariation.length ? `Pas de clôture une semaine plus tôt pour ${m.sansVariation.join(', ')}\u00a0: le chiffre s’affiche sans pastille.` : '',
      ].filter(Boolean).join(' '),
    });
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-8">
      <div className="space-y-8">
        <p className="text-sm text-foreground/70">
          Le Relevé NFI se remplit de haut en bas, dans l’ordre du mail. Le texte s’écrit tel quel&nbsp;: les guillemets, les
          espaces insécables et les retours à la ligne sont posés tout seuls.{' '}
          <a href="#apercu" className="font-semibold underline lg:hidden">Voir l’aperçu</a>
        </p>

        <FormSection title="L’envoi">
          <Field label="Objet du mail" hint={`Ce que l’abonné lit en premier · ${issue.subject.length} signes, 60 au plus`}>
            <Ligne value={issue.subject} onChange={(v) => setIssue((s) => ({ ...s, subject: v.slice(0, 200) }))} placeholder="Le Relevé NFI du 21 décembre 2026" />
          </Field>
          <Field label="Texte d’aperçu" hint="La ligne grise sous l’objet, dans la boîte de réception">
            <Ligne value={issue.preheader ?? ''} onChange={(v) => setIssue((s) => ({ ...s, preheader: v.slice(0, 200) }))} placeholder="La Fed relève ses taux, Dargol sort son premier lingot d’or…" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date en haut du mail" hint="Suit le départ">
              <Ligne value={content.issueDateLabel} onChange={(v) => patchContent({ issueDateLabel: v })} placeholder="Lundi 21 décembre 2026" />
            </Field>
            <Field label="Adresse de l’archive">
              <input
                type="text"
                value={issue.slug}
                onChange={(e) => setIssue((s) => ({ ...s, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-') }))}
                className={`${CHAMP} font-mono`}
              />
            </Field>
          </div>
          <Field label="Qui le reçoit">
            <select value={issue.audience} onChange={(e) => setIssue((s) => ({ ...s, audience: e.target.value as NewsletterAudience }))} className={CHAMP}>
              <option value="all">Tous les abonnés&nbsp;: le numéro complet aux membres NFI+, la version gratuite aux autres</option>
              <option value="premium">Seulement les membres NFI+</option>
              <option value="free">Seulement les lecteurs gratuits</option>
            </select>
          </Field>
        </FormSection>

        <FormSection title={lundi ? 'La une\u00a0: la citation de la semaine' : 'La une\u00a0: la semaine en chiffres'}>
          {lundi ? (
            <>
              <Field label="Citation" hint="La même que le post du lundi, sans guillemets">
                <Zone rows={2} value={brief.citation.texte} onChange={(v) => maj({ citation: { ...brief.citation, texte: v } })} placeholder="Le travail assidu est la mère de la chance." />
              </Field>
              <Field label="Auteur">
                <Ligne value={brief.citation.auteur} onChange={(v) => maj({ citation: { ...brief.citation, auteur: v } })} placeholder="Benjamin Franklin" />
              </Field>
              <PhotoBrief forme="portrait" libelle="Portrait" valeur={brief.citation.portrait} onChange={photoUne} />
            </>
          ) : (
            <p className="text-sm text-foreground/70">
              {jourDuNumero ? `Ce numéro est daté du ${jourEnLettres(jourDuNumero)}. ` : ''}
              La citation est réservée au lundi&nbsp;: ce numéro s’ouvre sur la semaine en chiffres, faite avec le chiffre de
              chaque info ci-dessous.
            </p>
          )}
        </FormSection>

        <FormSection title="Bonjour">
          <Field label="Le texte sous « Bonjour. »" hint="Deux phrases d’accueil">
            <Zone value={brief.bonjour} onChange={(v) => maj({ bonjour: v })} />
          </Field>
        </FormSection>

        <FormSection title="L’info de la semaine">
          <PhotoBrief forme="info" libelle="Photo" aide="sur toute la largeur du mail" valeur={brief.info.photo} onChange={photoInfo} />
          <Field label="Titre">
            <Ligne value={brief.info.titre} onChange={(v) => majInfo({ titre: v })} placeholder="Le Niger emprunte moins cher qu’il y a un an" />
          </Field>
          <Field label="Son chiffre" hint="Sa ligne dans la semaine en chiffres">
            <Repere valeur={brief.info} onChange={majInfo} lieu="Niger" avecPrecision={false} />
          </Field>
          <RepeatableSection
            label="Graphique&nbsp;: deux à quatre barres"
            items={brief.info.graphique?.barres ?? []}
            onAdd={() => majGraphique({ barres: brief.info.graphique?.barres.length ? [...brief.info.graphique.barres, { nom: '', valeur: '' }] : GRAPHIQUE_VIDE.barres })}
            onRemove={(i) => majGraphique({ barres: (brief.info.graphique?.barres ?? []).filter((_, j) => j !== i) })}
            renderItem={(x, i) => {
              const majBarre = (p: Partial<typeof x>) => majGraphique({ barres: (brief.info.graphique?.barres ?? []).map((y, j) => (j === i ? { ...y, ...p } : y)) });
              return (
                <div className="grid grid-cols-2 gap-2">
                  <Ligne className={PETIT} value={x.nom} onChange={(v) => majBarre({ nom: v })} placeholder="Nom&nbsp;: Décembre 2026" />
                  <Ligne className={PETIT} value={x.valeur} onChange={(v) => majBarre({ valeur: v })} placeholder="Chiffre&nbsp;: 6,62 %" />
                </div>
              );
            }}
          />
          {brief.info.graphique?.barres.length ? (
            <>
              <Field label="Titre du graphique">
                <Ligne value={brief.info.graphique.titre} onChange={(v) => majGraphique({ titre: v })} placeholder="Ce que coûte à l’État un emprunt sur cinq ans" />
              </Field>
              <Field label="Ce qu’il mesure et sa source, en petit">
                <Ligne value={brief.info.graphique.note} onChange={(v) => majGraphique({ note: v })} placeholder="Coût par an, intérêts compris. Source&nbsp;: UMOA-Titres." />
              </Field>
            </>
          ) : null}
          <RepeatableSection
            label="Les parties"
            items={brief.info.parties}
            onAdd={() => maj({ info: { ...brief.info, parties: [...brief.info.parties, { intertitre: '', texte: '' }] } })}
            onRemove={(i) => maj({ info: { ...brief.info, parties: brief.info.parties.filter((_, j) => j !== i) } })}
            renderItem={(x, i) => {
              const majPartie = (p: Partial<typeof x>) => maj({ info: { ...brief.info, parties: brief.info.parties.map((y, j) => (j === i ? { ...y, ...p } : y)) } });
              return (
                <div className="space-y-2">
                  <Ligne className={`${PETIT} font-semibold`} value={x.intertitre} onChange={(v) => majPartie({ intertitre: v })} placeholder="Intertitre&nbsp;: Les faits" />
                  <Zone value={x.texte} onChange={(v) => majPartie({ texte: v })} />
                </div>
              );
            }}
          />
        </FormSection>

        {/* Trois rubriques chaque semaine, dans l'ordre du mail (choix du propriétaire du 19/12/2026). */}
        {ZONES.map((z) => {
          const items = brief.breves.map((x, i) => ({ x, i })).filter(({ x }) => x.zone === z);
          return (
            <FormSection key={z} title={`${RUBRIQUES[z]} en bref`}>
              <RepeatableSection
                label={`Brèves ${DE_LA_RUBRIQUE[z]}\u00a0: deux ou trois`}
                items={items}
                onAdd={() => maj({ breves: [...brief.breves, { zone: z, titre: '', texte: '' }] })}
                onRemove={(k) => maj({ breves: brief.breves.filter((_, j) => j !== items[k]!.i) })}
                renderItem={({ x, i }, k) => {
                  const majBreve = (p: Partial<typeof x>) => maj({ breves: brief.breves.map((y, j) => (j === i ? { ...y, ...p } : y)) });
                  return (
                    <div className="space-y-2">
                      {k === 0 ? <PhotoBrief forme="info" libelle="Photo de la rubrique" aide="au-dessus de cette première brève" valeur={x.photo} onChange={photoBreve(i)} /> : null}
                      <Repere valeur={x} onChange={majBreve} lieu={LIEU_DE_LA_RUBRIQUE[z]} />
                      <Ligne className={`${PETIT} font-semibold`} value={x.titre} onChange={(v) => majBreve({ titre: v })} placeholder="Titre" />
                      <Zone value={x.texte} onChange={(v) => majBreve({ texte: v })} placeholder="Deux ou trois phrases" />
                    </div>
                  );
                }}
              />
            </FormSection>
          );
        })}

        {sansRubrique.length ? (
          <FormSection title="Brèves sans rubrique">
            <p className="text-xs text-foreground/70">Ces brèves datent d’avant les trois rubriques. Choisissez la rubrique de chacune&nbsp;: sinon, elles passent à la fin, sous « En bref ».</p>
            {sansRubrique.map(({ x, i }) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-foreground/10 bg-muted/30 p-3">
                <span className="min-w-0 flex-1 text-sm font-semibold">{x.titre || 'Brève sans titre'}</span>
                <select
                  value=""
                  aria-label={`Rubrique de la brève « ${x.titre} »`}
                  onChange={(e) => maj({ breves: brief.breves.map((y, j) => (j === i ? { ...y, zone: e.target.value as ZoneBreve } : y)) })}
                  className={PETIT.replace('w-full ', 'w-auto ')}
                >
                  <option value="" disabled>Choisir sa rubrique</option>
                  {ZONES.map((z) => <option key={z} value={z}>{RUBRIQUES[z]}</option>)}
                </select>
              </div>
            ))}
          </FormSection>
        ) : null}

        <FormSection title="Les marchés, du Niger à Wall Street">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={remplirMarches} disabled={marches.attente} className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
              {marches.attente ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Remplir avec les dernières clôtures
            </button>
            <span className="text-xs text-foreground/55">Les cours du site&nbsp;: BRVM, BOA Niger, S&amp;P 500, dollar, or et pétrole.</span>
          </div>
          {marches.message ? (
            <p role={marches.echec ? 'alert' : undefined} className={`text-xs ${marches.echec ? 'font-semibold text-amber-800' : 'text-foreground/70'}`}>{marches.message}</p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {brief.marches.tuiles.map((t, i) => (
              <div key={i} className="space-y-1.5 rounded-md border border-foreground/10 bg-muted/30 p-3">
                <Ligne className={`${PETIT} font-semibold`} value={t.nom} onChange={(v) => majTuile(i, { nom: v })} placeholder="Nom" />
                <Ligne className={PETIT} value={t.sous} onChange={(v) => majTuile(i, { sous: v })} placeholder="Précision" />
                <div className="grid grid-cols-2 gap-1.5">
                  <Ligne className={PETIT} value={t.valeur} onChange={(v) => majTuile(i, { valeur: v })} placeholder="Chiffre&nbsp;: 483,06" />
                  <input
                    key={`${i}-${t.variation}`}
                    type="text"
                    inputMode="decimal"
                    defaultValue={t.variation === null ? '' : t.variation.toFixed(2).replace('.', ',')}
                    onBlur={(e) => majTuile(i, { variation: lireVariation(e.target.value) })}
                    placeholder="Semaine, en %&nbsp;: −1,12"
                    className={PETIT}
                  />
                </div>
              </div>
            ))}
          </div>
          <Field label="Ce que disent les chiffres" hint="Facultatif : seulement ce que les brèves ne disent pas">
            <Zone value={brief.marches.resume} onChange={(v) => maj({ marches: { ...brief.marches, resume: v } })} />
          </Field>
          <Field label="Date et sources, en petit" hint="Rempli par le bouton">
            <Zone rows={2} value={brief.marches.note} onChange={(v) => maj({ marches: { ...brief.marches, note: v } })} />
          </Field>
        </FormSection>

        <FormSection title="Ce qui arrive cette semaine">
          <RepeatableSection
            label="Rendez-vous"
            items={brief.agenda}
            onAdd={() => maj({ agenda: [...brief.agenda, { jours: '', mois: '', titre: '', texte: '' }] })}
            onRemove={(i) => maj({ agenda: brief.agenda.filter((_, j) => j !== i) })}
            renderItem={(x, i) => {
              const majRdv = (p: Partial<typeof x>) => maj({ agenda: brief.agenda.map((y, j) => (j === i ? { ...y, ...p } : y)) });
              return (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Ligne className={PETIT} value={x.jours} onChange={(v) => majRdv({ jours: v })} placeholder="Jour&nbsp;: 16 et 17" />
                    <Ligne className={PETIT} value={x.mois} onChange={(v) => majRdv({ mois: v })} placeholder="Mois&nbsp;: décembre" />
                  </div>
                  <Ligne className={`${PETIT} font-semibold`} value={x.titre} onChange={(v) => majRdv({ titre: v })} placeholder="Titre&nbsp;: La BCE fixe ses taux" />
                  <Zone rows={2} value={x.texte} onChange={(v) => majRdv({ texte: v })} />
                </div>
              );
            }}
          />
        </FormSection>

        <FormSection title="Le mot de la semaine">
          <Field label="Le mot" hint="Vide&nbsp;: la rubrique ne s’affiche pas">
            <Ligne value={brief.mot?.mot ?? ''} onChange={(v) => maj({ mot: { definition: '', ...brief.mot, mot: v } })} placeholder="Taux directeur" />
          </Field>
          <Field label="Ce qu’il veut dire">
            <Zone value={brief.mot?.definition ?? ''} onChange={(v) => maj({ mot: { mot: '', ...brief.mot, definition: v } })} />
          </Field>
          <Field label="Le lien avec l’actualité">
            <Zone rows={2} value={brief.mot?.actualite ?? ''} onChange={(v) => maj({ mot: { mot: '', definition: '', ...brief.mot, actualite: v } })} />
          </Field>
        </FormSection>
      </div>

      <aside id="apercu" className="mt-8 lg:sticky lg:top-16 lg:mt-0">
        <ApercuBrief content={content} brief={brief} subject={issue.subject} preheader={issue.preheader} depart={issue.scheduled_at} />
      </aside>
    </main>
  );
}
