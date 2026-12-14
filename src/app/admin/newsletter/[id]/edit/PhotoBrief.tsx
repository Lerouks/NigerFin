'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageIcon, Loader2, X } from 'lucide-react';
import type { BriefPhoto } from '@/emails/brief/types';
import { chargerImage, enJpeg, envoyerPhoto, FORMES, marges, preparerPhoto, REGLAGES, type FormePhoto, type Reglages } from './photo-brief';

interface PhotoBriefProps {
  forme: FormePhoto;
  valeur?: BriefPhoto;
  onChange: (photo: BriefPhoto | undefined) => void;
  /** Le nom de la photo dans le formulaire : « Portrait de la une ». */
  libelle: string;
}

const CHAMP = 'w-full rounded-md border border-foreground/15 bg-white px-3 py-2 text-base';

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
 * Une photo du Brief : choisie sur le Mac, préparée dans le navigateur (format, et pour
 * la une le noir et blanc fondu dans le noir), réglée aux curseurs, puis envoyée.
 */
export function PhotoBrief({ forme, valeur, onChange, libelle }: PhotoBriefProps) {
  const entree = useRef<HTMLInputElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [reglages, setReglages] = useState<Reglages>(REGLAGES[forme]);
  const regler = (r: Partial<Reglages>) => setReglages((v) => ({ ...v, ...r }));
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const { largeur, hauteur } = FORMES[forme];

  // L'aperçu se refait à chaque mouvement du curseur.
  useEffect(() => {
    if (!image || !cadre.current) return;
    const toile = preparerPhoto(image, forme, reglages);
    toile.className = 'block h-auto w-full';
    cadre.current.replaceChildren(toile);
  }, [image, forme, reglages]);

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setErreur(null);
    try {
      setReglages(REGLAGES[forme]);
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
      const fichier = await enJpeg(preparerPhoto(image, forme, reglages), forme, forme === 'portrait' ? 'brief-portrait.jpg' : 'brief-photo.jpg');
      const url = await envoyerPhoto(fichier);
      onChange({ url, alt: valeur?.alt ?? '', credit: valeur?.credit });
      setImage(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'L’envoi de la photo a échoué.');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold uppercase tracking-wider text-foreground/60">{libelle}</span>
      {image ? (
        <div className="space-y-3 rounded-md border border-foreground/10 bg-muted/30 p-3">
          <div ref={cadre} className="mx-auto max-w-md overflow-hidden rounded-md bg-black" style={{ aspectRatio: `${largeur} / ${hauteur}` }} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Curseur libelle="Taille : rapprochez pour agrandir le sujet" min={1} max={3} pas={0.01} valeur={reglages.taille} onChange={(taille) => regler({ taille })} />
            {marges(image, forme, reglages).x ? <Curseur libelle="Position : de gauche à droite" min={0} max={1} pas={0.01} valeur={reglages.x} onChange={(x) => regler({ x })} /> : null}
            {marges(image, forme, reglages).y ? <Curseur libelle="Position : de haut en bas" min={0} max={1} pas={0.01} valeur={reglages.y} onChange={(y) => regler({ y })} /> : null}
            {forme === 'portrait' ? <Curseur libelle="Noirs : poussez pour fondre le fond dans la une" min={0} max={80} pas={1} valeur={reglages.noirs} onChange={(noirs) => regler({ noirs })} /> : null}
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
          <img src={valeur.url} alt={valeur.alt || `Aperçu : ${libelle}`} className="block max-h-40 w-auto rounded-md border border-foreground/10" />
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => entree.current?.click()} className="rounded-md border border-foreground/15 bg-white px-3 py-1.5 text-xs font-semibold">
              Changer la photo
            </button>
            <button type="button" onClick={() => onChange(undefined)} className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700">
              <X className="h-3.5 w-3.5" /> Retirer
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => entree.current?.click()} className="flex w-full items-center gap-3 rounded-md border-2 border-dashed border-foreground/15 bg-white px-4 py-3 text-left text-sm text-foreground/70 hover:border-foreground/30">
          <ImageIcon className="h-5 w-5 text-foreground/40" />
          {forme === 'portrait'
            ? 'Choisir le portrait : il passera en noir et blanc, fondu dans le noir de la une.'
            : 'Choisir une photo : elle sera mise au format de la newsletter.'}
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
      {valeur?.url ? (
        <div className={forme === 'portrait' ? '' : 'grid gap-2 sm:grid-cols-2'}>
          <input
            value={valeur.alt}
            onChange={(e) => onChange({ ...valeur, alt: e.target.value })}
            placeholder={forme === 'portrait' ? 'Qui est sur la photo (lu quand les images sont bloquées)' : 'Ce que montre la photo (lu quand les images sont bloquées)'}
            className={CHAMP}
          />
          {forme === 'info' ? (
            <input
              value={valeur.credit ?? ''}
              onChange={(e) => onChange({ ...valeur, credit: e.target.value })}
              placeholder="Crédit : « Photo : DGI » (vide si inconnu)"
              className={CHAMP}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
