'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageIcon, Loader2, X } from 'lucide-react';
import type { BriefPhoto } from '@/emails/brief/types';
import {
  chargerImage,
  chargerPhotoEnvoyee,
  enJpeg,
  envoyerPhoto,
  FORMES,
  graverCredit,
  marges,
  policeDuCreditPrete,
  preparerPhoto,
  REGLAGES,
  TAILLES,
  type FormePhoto,
  type Reglages,
} from './photo-brief';

interface PhotoBriefProps {
  forme: FormePhoto;
  valeur?: BriefPhoto;
  /**
   * Change la photo à partir de sa valeur la plus récente : une photo envoyée ou un crédit
   * gravé arrive une ou deux secondes plus tard, après d'autres frappes peut-être.
   */
  onChange: (modifier: (photo: BriefPhoto | undefined) => BriefPhoto | undefined) => void;
  /** Le nom de la photo dans le formulaire : « Portrait de la une ». */
  libelle: string;
  /** Une précision à côté du nom : « elle ouvre la rubrique ». */
  aide?: string;
}

const CHAMP = 'w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-base';
const PLACE_ALT = { portrait: 'Qui est sur la photo (lu quand les images sont bloquées)', info: 'Ce que montre la photo (lu quand les images sont bloquées)' };
const PLACE_CREDIT = 'Crédit\u00a0: « Photo\u00a0: DGI » (vide si inconnu)';

/** Un curseur de réglage, avec ce qu'il fait écrit à côté. */
function Curseur({ libelle, min, max, pas, valeur, onChange }: { libelle: string; min: number; max: number; pas: number; valeur: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs text-foreground/70">
      {libelle}
      <input type="range" min={min} max={max} step={pas} value={valeur} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 block w-full" />
    </label>
  );
}

/**
 * Une photo du Relevé : choisie sur le Mac, préparée dans le navigateur (format, et pour
 * la une le noir et blanc fondu dans le noir), réglée aux curseurs, puis envoyée. Le crédit
 * d'une photo « info » se grave tout seul en bas à droite (choix du propriétaire du 19/12/2026).
 */
export function PhotoBrief({ forme, valeur, onChange, libelle, aide }: PhotoBriefProps) {
  const entree = useRef<HTMLInputElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [reglages, setReglages] = useState<Reglages>(REGLAGES[forme]);
  const regler = (r: Partial<Reglages>) => setReglages((v) => ({ ...v, ...r }));
  // La description et le crédit tapés pendant qu'on prépare la photo, avant son envoi.
  const [brouillon, setBrouillon] = useState({ alt: '', credit: '' });
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // La gravure d'un crédit tapé ou corrigé après l'envoi, pour une photo et un crédit donnés.
  const [gravure, setGravure] = useState<{ etat: 'en-cours' | 'echec'; pour: string } | null>(null);
  const { largeur, hauteur } = FORMES[forme];
  const avecCredit = forme === 'info';
  const creditApercu = avecCredit ? brouillon.credit.trim() : '';

  // L'aperçu se refait à chaque mouvement du curseur et à chaque lettre du crédit.
  useEffect(() => {
    if (!image || !cadre.current) return;
    const prete = preparerPhoto(image, forme, reglages);
    const toile = creditApercu ? graverCredit(prete, creditApercu) : prete;
    toile.className = 'block h-auto w-full';
    cadre.current.replaceChildren(toile);
  }, [image, forme, reglages, creditApercu]);

  // Un crédit tapé ou corrigé après l'envoi se grave sur la photo propre, une seconde après
  // la dernière frappe ; en attendant, le mail l'écrit sous la photo.
  const urlPropre = valeur?.url ?? '';
  const credit = valeur?.credit?.trim() ?? '';
  const aGraver = avecCredit && !image && !!urlPropre && !!credit && !valeur?.urlCreditGrave;
  const cle = `${urlPropre}|${credit}`;
  useEffect(() => {
    if (!aGraver || gravure?.pour === cle) return;
    const minuteur = setTimeout(async () => {
      setGravure({ etat: 'en-cours', pour: cle });
      try {
        await policeDuCreditPrete();
        const gravee = graverCredit(await chargerPhotoEnvoyee(urlPropre), credit);
        const url = await envoyerPhoto(await enJpeg(gravee, forme, 'brief-photo-credit.jpg'));
        // Seulement si la photo et son crédit n'ont pas changé pendant l'envoi.
        onChange((p) => (p && p.url === urlPropre && (p.credit?.trim() ?? '') === credit ? { ...p, urlCreditGrave: url } : p));
        // Une gravure dépassée (crédit retapé pendant l'envoi) ne touche pas à celle qui l'a remplacée :
        // sinon le minuteur repartirait et la même photo partirait deux fois.
        setGravure((g) => (g?.pour === cle ? null : g));
      } catch {
        setGravure((g) => (g?.pour === cle ? { etat: 'echec', pour: cle } : g));
      }
    }, 1000);
    return () => clearTimeout(minuteur);
  }, [aGraver, cle, gravure, urlPropre, credit, forme, onChange]);

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setErreur(null);
    try {
      setReglages(REGLAGES[forme]);
      setBrouillon({ alt: valeur?.alt ?? '', credit: valeur?.credit ?? '' });
      setImage(await chargerImage(fichier));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Cette image ne se lit pas.');
    }
  }

  async function utiliser() {
    if (!image) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const prete = preparerPhoto(image, forme, reglages);
      const url = await envoyerPhoto(await enJpeg(prete, forme, forme === 'portrait' ? 'brief-portrait.jpg' : 'brief-photo.jpg'));
      const creditTape = avecCredit ? brouillon.credit.trim() : '';
      let urlCreditGrave: string | undefined;
      if (creditTape) {
        await policeDuCreditPrete();
        urlCreditGrave = await envoyerPhoto(await enJpeg(graverCredit(prete, creditTape), forme, 'brief-photo-credit.jpg'));
      }
      onChange(() => ({ url, alt: brouillon.alt.trim(), ...(creditTape ? { credit: creditTape, urlCreditGrave } : {}) }));
      setImage(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'L’envoi de la photo a échoué.');
    } finally {
      setEnvoi(false);
    }
  }

  // Pendant qu'une nouvelle photo se prépare, l'état de l'ancienne ne la concerne plus.
  const etatDuCredit = !avecCredit || image || !valeur?.url || !credit
    ? null
    : valeur.urlCreditGrave
      ? { texte: 'Crédit gravé en bas à droite de la photo.', echec: false }
      : gravure?.pour === cle && gravure.etat === 'echec'
        ? { texte: 'Le crédit n’a pas pu être gravé\u00a0: le mail l’écrira sous la photo.', echec: true }
        : { texte: 'Le crédit se grave dans la photo…', echec: false };

  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold uppercase tracking-wider text-foreground/60">
        {libelle}
        {aide ? <span className="ml-2 font-normal normal-case tracking-normal text-foreground/45">{aide}</span> : null}
      </span>
      {image ? (
        <div className="space-y-3 rounded-md border border-foreground/10 bg-muted/30 p-3">
          <div ref={cadre} className="mx-auto max-w-md overflow-hidden rounded-md bg-black" style={{ aspectRatio: `${largeur} / ${hauteur}` }} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Curseur libelle="Taille&nbsp;: rapprochez pour agrandir le sujet" min={TAILLES[forme].min} max={TAILLES[forme].max} pas={0.01} valeur={reglages.taille} onChange={(taille) => regler({ taille })} />
            {marges(image, forme, reglages).x ? <Curseur libelle="Position&nbsp;: de gauche à droite" min={0} max={1} pas={0.01} valeur={reglages.x} onChange={(x) => regler({ x })} /> : null}
            {marges(image, forme, reglages).y ? <Curseur libelle="Position&nbsp;: de haut en bas" min={0} max={1} pas={0.01} valeur={reglages.y} onChange={(y) => regler({ y })} /> : null}
            {forme === 'portrait' ? <Curseur libelle="Noirs&nbsp;: poussez pour fondre le fond dans la une" min={0} max={80} pas={1} valeur={reglages.noirs} onChange={(noirs) => regler({ noirs })} /> : null}
          </div>
          <div className={avecCredit ? 'grid gap-2 sm:grid-cols-2' : ''}>
            <input value={brouillon.alt} onChange={(e) => setBrouillon((b) => ({ ...b, alt: e.target.value }))} placeholder={PLACE_ALT[forme]} className={CHAMP} />
            {avecCredit ? (
              <input value={brouillon.credit} onChange={(e) => setBrouillon((b) => ({ ...b, credit: e.target.value }))} placeholder={PLACE_CREDIT} className={CHAMP} />
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={utiliser} disabled={envoi} className="inline-flex items-center gap-1 rounded-md bg-foreground px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
              {envoi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Utiliser cette photo
            </button>
            <button type="button" onClick={() => setImage(null)} disabled={envoi} className="rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-xs font-semibold">
              Annuler
            </button>
          </div>
        </div>
      ) : valeur?.url ? (
        <div className="flex flex-wrap items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={valeur.urlCreditGrave || valeur.url} alt={valeur.alt || `Aperçu\u00a0: ${libelle}`} className="block max-h-40 w-auto rounded-md border border-foreground/10" />
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => entree.current?.click()} className="rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-xs font-semibold">
              Changer la photo
            </button>
            <button type="button" onClick={() => onChange(() => undefined)} className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700">
              <X className="h-3.5 w-3.5" /> Retirer
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => entree.current?.click()} className="flex w-full items-center gap-3 rounded-md border-2 border-dashed border-foreground/15 bg-white px-4 py-3 text-left text-sm text-foreground/70 hover:border-foreground/30">
          <ImageIcon className="h-5 w-5 text-foreground/40" />
          {forme === 'portrait'
            ? 'Choisir le portrait\u00a0: il passera en noir et blanc, fondu dans le noir de la une.'
            : 'Choisir une photo\u00a0: elle sera mise au format de la newsletter, son crédit gravé en bas à droite.'}
        </button>
      )}
      <input
        ref={entree}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = ''; }}
      />
      {erreur ? <p role="alert" className="text-xs font-semibold text-red-700">{erreur}</p> : null}
      {valeur?.url && !image ? (
        <div className={avecCredit ? 'grid gap-2 sm:grid-cols-2' : ''}>
          <input
            value={valeur.alt}
            onChange={(e) => { const alt = e.target.value; onChange((p) => (p ? { ...p, alt } : p)); }}
            placeholder={PLACE_ALT[forme]}
            className={CHAMP}
          />
          {avecCredit ? (
            <input
              value={valeur.credit ?? ''}
              // Un crédit changé n'est plus celui gravé : la photo gravée attend la nouvelle gravure.
              onChange={(e) => { const c = e.target.value; onChange((p) => (p ? { ...p, credit: c, urlCreditGrave: undefined } : p)); }}
              placeholder={PLACE_CREDIT}
              className={CHAMP}
            />
          ) : null}
        </div>
      ) : null}
      {etatDuCredit ? (
        <p role={etatDuCredit.echec ? 'alert' : undefined} className={`text-xs ${etatDuCredit.echec ? 'font-semibold text-amber-800' : 'text-foreground/60'}`}>
          {etatDuCredit.texte}{' '}
          {etatDuCredit.echec ? (
            <button type="button" onClick={() => setGravure(null)} className="underline">Réessayer</button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
