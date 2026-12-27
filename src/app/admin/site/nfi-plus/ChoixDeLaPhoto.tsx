'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { phraseDuServeur } from '@/app/admin/lib/appel-admin';
import { preparerImage } from '@/components/admin/envoi-image';
import { FLEUVE } from '@/components/nfi-plus/PhotoDuFleuve';
import { CADRAGES, cadrer, HAUTEUR_MIN, LARGEUR_MIN, type Point } from '@/lib/nfi-plus/cadrage';
import { ALT_MAX, type PhotoChoisie } from '@/lib/nfi-plus/reglages';

const BOUTON = 'flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-semibold disabled:opacity-40';
/** Où chaque cadrage s'affiche : le large sur un téléphone, le haut sur un ordinateur. */
const ECRANS = ['Téléphone', 'Ordinateur'];
const TROP_PETITE = 'Photo trop petite\u00a0: 1\u202f200\u00a0pixels de large et 800 de haut au moins.';

interface Nouvelle {
  fichier: File;
  adresse: string;
  largeur: number;
  hauteur: number;
}

/**
 * Changer la photo du fleuve : on la choisit, on touche l'endroit à garder au
 * centre, et les deux cadres montrent aussitôt ce que donneront le téléphone
 * et l'ordinateur. Le serveur coupe exactement ce que ces cadres montrent.
 */
export function ChoixDeLaPhoto({ photo, onChange }: { photo: PhotoChoisie | null; onChange: (photo: PhotoChoisie | null) => void }) {
  const entree = useRef<HTMLInputElement>(null);
  const [nouvelle, setNouvelle] = useState<Nouvelle | null>(null);
  const [point, setPoint] = useState<Point>({ x: 0.5, y: 0.5 });
  const [noirEtBlanc, setNoirEtBlanc] = useState(true);
  const [alt, setAlt] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  const adresse = nouvelle?.adresse;
  useEffect(() => () => (adresse ? URL.revokeObjectURL(adresse) : undefined), [adresse]);

  const choisir = async (fichier: File) => {
    setRefus(null);
    setOccupe(true);
    const preparee = await preparerImage(fichier);
    setOccupe(false);
    if (!preparee.ok) return setRefus(preparee.message);
    const lue = URL.createObjectURL(preparee.fichier);
    const image = new window.Image();
    image.onload = () => {
      if (image.naturalWidth < LARGEUR_MIN || image.naturalHeight < HAUTEUR_MIN) {
        URL.revokeObjectURL(lue);
        return setRefus(TROP_PETITE);
      }
      setPoint({ x: 0.5, y: 0.5 });
      setAlt('');
      setNouvelle({ fichier: preparee.fichier, adresse: lue, largeur: image.naturalWidth, hauteur: image.naturalHeight });
    };
    image.onerror = () => setRefus('Photo illisible. Choisissez un autre fichier.');
    image.src = lue;
  };

  const utiliser = async () => {
    if (!nouvelle) return;
    if (!alt.trim()) return setRefus('Dites en quelques mots ce que montre la photo.');
    setRefus(null);
    setOccupe(true);
    const envoi = new FormData();
    envoi.append('file', nouvelle.fichier);
    envoi.append('x', String(point.x));
    envoi.append('y', String(point.y));
    envoi.append('noirEtBlanc', noirEtBlanc ? 'oui' : 'non');
    try {
      const reponse = await fetch('/api/admin/nfi-plus/photo', { method: 'POST', body: envoi });
      const { base, error } = (await reponse.json().catch(() => ({}))) as { base?: string; error?: string };
      if (!reponse.ok || !base) {
        setRefus((error && phraseDuServeur(error)) || 'La photo n’a pas pu être envoyée. Réessayez.');
        return;
      }
      onChange({ base, alt: alt.trim() });
      setNouvelle(null);
    } catch {
      setRefus('Connexion impossible. Vérifiez le réseau, puis réessayez.');
    } finally {
      setOccupe(false);
    }
  };

  return (
    <div className="rounded-2xl border border-black/6 bg-white p-5">
      {nouvelle ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <p className="text-[13px] font-semibold">Touchez l’endroit à garder au centre.</p>
            <button
              type="button"
              aria-label="Choisir l’endroit à garder au centre"
              onClick={(e) => {
                const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
                // Au clavier, le toucher n'a pas d'endroit : la photo se recentre.
                setPoint(e.detail === 0 ? { x: 0.5, y: 0.5 } : { x: (e.clientX - left) / width, y: (e.clientY - top) / height });
              }}
              className="relative mt-2 block w-full overflow-hidden rounded-lg"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={nouvelle.adresse} alt="" className={`block w-full ${noirEtBlanc ? 'grayscale' : ''}`} />
              <span
                aria-hidden="true"
                className="absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgb(0_0_0/0.55)]"
                style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
              />
            </button>
          </div>
          <div>
            <div className="grid grid-cols-[1.678fr_0.911fr] gap-3">
              <Cadre nouvelle={nouvelle} format={CADRAGES[0]} point={point} noirEtBlanc={noirEtBlanc} nom={ECRANS[0]!} />
              <Cadre nouvelle={nouvelle} format={CADRAGES[2]} point={point} noirEtBlanc={noirEtBlanc} nom={ECRANS[1]!} />
            </div>
            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-[14px]">
              <input type="checkbox" checked={noirEtBlanc} onChange={(e) => setNoirEtBlanc(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#111]" />
              En noir et blanc, comme le reste du site
            </label>
            <label className="mt-2 block text-[13px] font-semibold">
              Que montre la photo&#8239;?
              <input
                type="text"
                value={alt}
                maxLength={ALT_MAX}
                onChange={(e) => {
                  setAlt(e.target.value);
                  setRefus(null);
                }}
                placeholder="Le marché de Niamey, un matin"
                className="mt-1.5 block w-full rounded-lg border border-black/12 bg-white px-3 py-2.5 text-[14px] font-normal"
              />
              <span className="mt-1.5 block text-pretty text-[12px] font-normal leading-relaxed text-foreground/60">
                Ces mots sont lus aux personnes qui ne voient pas l’image.
              </span>
            </label>
          </div>
        </div>
      ) : (
        <div className="grid max-w-[640px] grid-cols-[1.678fr_0.911fr] gap-3">
          {[CADRAGES[0], CADRAGES[2]].map((c, i) => (
            <figure key={c.fin}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${(photo ?? FLEUVE).base}-${c.fin}.webp`}
                alt={i === 0 ? (photo ?? FLEUVE).alt : ''}
                width={c.largeur}
                height={c.hauteur}
                className="block w-full rounded-md bg-[#e9ebee] object-cover"
                style={{ aspectRatio: `${c.largeur} / ${c.hauteur}` }}
              />
              <figcaption className="mt-1.5 text-[12px] text-foreground/60">{ECRANS[i]}</figcaption>
            </figure>
          ))}
        </div>
      )}

      {refus && (
        <p role="alert" className="mt-4 text-[13px] text-red-700">
          {refus}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2.5">
        {nouvelle ? (
          <>
            <button type="button" onClick={() => void utiliser()} disabled={occupe} className={`${BOUTON} bg-[#111] text-white`}>
              {occupe && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Utiliser cette photo
            </button>
            <button type="button" onClick={() => setNouvelle(null)} disabled={occupe} className={`${BOUTON} border border-black/12`}>
              Annuler
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => entree.current?.click()} disabled={occupe} className={`${BOUTON} bg-[#111] text-white`}>
              {occupe ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
              Changer la photo
            </button>
            {photo && (
              <button type="button" onClick={() => onChange(null)} className={`${BOUTON} border border-black/12`}>
                Remettre le fleuve
              </button>
            )}
          </>
        )}
      </div>
      <input
        ref={entree}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => {
          const fichier = e.target.files?.[0];
          // Vidé pour qu'un même fichier, choisi à nouveau, reparte.
          e.target.value = '';
          if (fichier) void choisir(fichier);
        }}
      />
    </div>
  );
}

/** Ce que le serveur coupera pour cet écran, à l'échelle du cadre. */
function Cadre({ nouvelle, format, point, noirEtBlanc, nom }: { nouvelle: Nouvelle; format: { largeur: number; hauteur: number }; point: Point; noirEtBlanc: boolean; nom: string }) {
  const c = cadrer(nouvelle, format, point);
  return (
    <figure>
      <div className="relative overflow-hidden rounded-md bg-[#e9ebee]" style={{ aspectRatio: `${format.largeur} / ${format.hauteur}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={nouvelle.adresse}
          alt=""
          className={`absolute max-w-none ${noirEtBlanc ? 'grayscale' : ''}`}
          style={{ width: `${(100 * nouvelle.largeur) / c.width}%`, left: `${(-100 * c.left) / c.width}%`, top: `${(-100 * c.top) / c.height}%` }}
        />
      </div>
      <figcaption className="mt-1.5 text-[12px] text-foreground/60">{nom}</figcaption>
    </figure>
  );
}
