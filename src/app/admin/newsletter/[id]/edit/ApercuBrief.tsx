'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { dateACorriger, estUnLundi, jourEnLettres, lireDate, veilleDeBourse } from '@/emails/brief/jour';
import { barresDuGraphique, DE_LA_RUBRIQUE, infosDuReleve, renderBriefHtml } from '@/emails/brief/rendu';
import { ZONES, type BriefContenu } from '@/emails/brief/types';
import type { NewsletterIssue } from '@/emails/types';
import { SITE_URL } from '@/lib/config';
import { souder } from '@/lib/soudure-lignes';

type Version = 'premium' | 'free';
type Mode = 'clair' | 'sombre';

/**
 * Le mail tel que l'abonné le recevra, recalculé pendant la frappe, sans enregistrer.
 * Le mode sombre de l'aperçu ne suit pas celui du Mac : on le choisit au bouton.
 */
export function pageDApercu(html: string, mode: Mode): string {
  const sansMedia = html.replace(/@media \(prefers-color-scheme: dark\)\{[^\n]*\}\n/, '');
  return mode === 'sombre' ? sansMedia.replace('<html lang="fr">', '<html lang="fr" class="sombre">') : sansMedia;
}

/** Ce qui manque encore avant un envoi : la liste se vide à mesure qu'on remplit. */
export function aVerifier(issue: { subject: string; preheader: string | null; date: string; depart?: string | null }, b: BriefContenu): string[] {
  const vide = (s?: string | null) => !s || !s.trim();
  const lundi = estUnLundi(issue.date);
  const date = dateACorriger(issue.date, issue.depart);
  const depart = issue.depart?.slice(0, 10) || lireDate(issue.date);
  const clotures = depart ? veilleDeBourse(depart) : null;
  return [
    vide(issue.subject) || issue.subject === 'Nouveau numéro' ? 'L’objet du mail' : '',
    vide(issue.preheader) ? 'Le texte d’aperçu' : '',
    vide(issue.date) ? 'La date en haut du mail' : date ? `La date en haut du mail\u00a0: ${date}` : '',
    // La citation ouvre le numéro du lundi, et lui seul (choix du 01/01/2027).
    lundi && vide(b.citation.texte) ? 'La citation de la une' : '',
    lundi && !vide(b.citation.texte) && !b.citation.portrait?.url ? 'Le portrait de la une' : '',
    vide(b.bonjour) ? 'Le texte sous « Bonjour. »' : '',
    vide(b.info.titre) ? 'Le titre de l’info de la semaine' : '',
    // Une info, un chiffre : sans lui, sa ligne reste nue dans la semaine en chiffres.
    ...infosDuReleve(b).filter((x) => !x.chiffre).map((x) => `Le chiffre de «\u00a0${x.titre}\u00a0»`),
    b.info.graphique?.barres.length && !barresDuGraphique(b.info.graphique).length ? 'Les chiffres du graphique' : '',
    ...b.marches.tuiles.filter((t) => vide(t.valeur)).map((t) => `Le cours\u00a0: ${t.nom}`),
    // Des cours rangés trop tôt, ou restés d'un numéro précédent.
    clotures && b.marches.au && b.marches.au < clotures ? `Les cours du ${jourEnLettres(clotures)}` : '',
    b.marches.tuiles.some((t) => !vide(t.valeur)) && vide(b.marches.note) ? 'La date et les sources sous les marchés' : '',
    !vide(b.info.titre) && !b.info.photo?.url ? 'La photo de l’info de la semaine' : '',
    // Trois rubriques chaque semaine, une photo par rubrique (choix du 19/12/2026).
    ...ZONES.flatMap((z) => {
      const breves = b.breves.filter((x) => x.zone === z && !vide(x.titre));
      if (!breves.length) return [`Les brèves ${DE_LA_RUBRIQUE[z]}`];
      return breves[0]!.photo?.url ? [] : [`La photo des brèves ${DE_LA_RUBRIQUE[z]}`];
    }),
    ...[b.info.photo, ...b.breves.map((x) => x.photo)].filter((p) => p?.url && vide(p.alt)).map(() => 'La description d’une photo'),
  ].filter(Boolean);
}

/**
 * Le mail tient sans déborder à partir de 313 px de contenu (mesuré le 19/12/2026). Dans un
 * cadre plus étroit (l'éditeur sur iPhone SE : 272 px), l'aperçu coupait le titre du mail :
 * il le rend alors à 330 px (bordure du cadre et barre de défilement de Safari comprises),
 * puis le réduit à la largeur du cadre (contrôle des écrans, 20/12/2026).
 */
const LARGEUR_MIN = 330;

interface ApercuBriefProps {
  content: NewsletterIssue;
  brief: BriefContenu;
  subject: string;
  preheader: string | null;
  /** Le jour du départ choisi en bas de page. */
  depart: string | null;
}

export function ApercuBrief({ content, brief, subject, preheader, depart }: ApercuBriefProps) {
  const [version, setVersion] = useState<Version>('premium');
  const [mode, setMode] = useState<Mode>('clair');
  const [grand, setGrand] = useState(false);
  const [html, setHtml] = useState('');
  const cadre = useRef<HTMLIFrameElement>(null);
  const defilement = useRef(0);
  const premier = useRef(true);
  const boite = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(1);

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setEchelle(el.clientWidth ? Math.min(1, el.clientWidth / LARGEUR_MIN) : 1);
    mesurer();
    const suivi = new ResizeObserver(mesurer);
    suivi.observe(el);
    return () => suivi.disconnect();
  }, [grand]);

  const rendu = useMemo(
    () => pageDApercu(
      renderBriefHtml({
        issue: { ...content, subject, preheader: preheader ?? '', brief },
        siteUrl: SITE_URL,
        unsubscribeUrl: `${SITE_URL}/api/newsletter/unsubscribe?token=PREVIEW`,
        audience: version,
      }),
      mode,
    ),
    [content, brief, subject, preheader, version, mode],
  );

  // Une demi-seconde après la dernière frappe, l'aperçu se met à jour sans remonter en haut.
  useEffect(() => {
    const t = setTimeout(() => {
      defilement.current = cadre.current?.contentWindow?.scrollY ?? 0;
      setHtml(rendu);
    }, premier.current ? 0 : 500);
    premier.current = false;
    return () => clearTimeout(t);
  }, [rendu]);

  const manque = aVerifier({ subject, preheader, date: content.issueDateLabel, depart }, brief);
  const bouton = (actif: boolean) =>
    `rounded-md px-2.5 py-1 text-xs font-semibold ${actif ? 'bg-foreground text-white' : 'border border-foreground/15 bg-white text-foreground'}`;
  const reglages = (
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" className={bouton(version === 'premium')} onClick={() => setVersion('premium')}>Abonné NFI+</button>
      <button type="button" className={bouton(version === 'free')} onClick={() => setVersion('free')}>Version gratuite</button>
      <span className="mx-1 h-4 w-px bg-foreground/15" />
      <button type="button" className={bouton(mode === 'clair')} onClick={() => setMode('clair')}>Clair</button>
      <button type="button" className={bouton(mode === 'sombre')} onClick={() => setMode('sombre')}>Sombre</button>
    </div>
  );
  const iframe = (largeur: string, hauteur: string) => (
    // Réduction par transform : Safari n'applique pas « zoom » au contenu d'un cadre.
    <div ref={boite} className="h-full w-full" style={echelle < 1 ? { height: hauteur, overflow: 'hidden' } : undefined}>
      <iframe
        ref={cadre}
        srcDoc={html}
        title="Aperçu du Relevé NFI"
        sandbox="allow-same-origin"
        onLoad={() => cadre.current?.contentWindow?.scrollTo(0, defilement.current)}
        className="mx-auto block rounded-md border border-foreground/10 bg-white"
        style={echelle < 1
          ? { width: LARGEUR_MIN, height: `calc(${hauteur} / ${echelle})`, transform: `scale(${echelle})`, transformOrigin: 'top left' }
          : { width: largeur, height: hauteur }}
      />
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold text-foreground/70">Aperçu en direct</h2>
        <button type="button" onClick={() => setGrand(true)} className="inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-white px-2.5 py-1 text-xs font-semibold">
          <Maximize2 className="h-3.5 w-3.5" /> Agrandir
        </button>
      </div>
      {reglages}
      {grand ? null : iframe('100%', 'calc(100vh - 260px)')}
      <div className={`rounded-md px-3 py-2 text-xs ${manque.length ? 'border border-amber-200 bg-amber-50 text-amber-900' : 'border border-green-200 bg-green-50 text-green-900'}`}>
        {manque.length ? (
          <>
            <p className="font-semibold">{souder('Encore à remplir avant l’envoi\u00a0:', 32)}</p>
            <ul className="mt-1 list-disc pl-4">{[...new Set(manque)].map((m) => <li key={m}>{souder(m, 32)}</li>)}</ul>
          </>
        ) : (
          // Trait d'union insécable : « envoyez- » restait seul en fin de ligne (contrôle des écrans, 20/12/2026).
          <p className="font-semibold">{souder('Tout est rempli. Relisez l’aperçu, puis envoyez\u2011vous un test.', 32)}</p>
        )}
      </div>
      {grand ? (
        // Au-dessus des menus de l'admin (z-30), qui recouvraient le bas de l'aperçu agrandi sur téléphone (20/12/2026).
        <div className="fixed inset-0 z-40 flex flex-col items-center gap-3 bg-black/70 p-4" onClick={() => setGrand(false)}>
          <div className="flex w-full max-w-[700px] items-center justify-between gap-2 rounded-md bg-white p-2" onClick={(e) => e.stopPropagation()}>
            {reglages}
            <button type="button" onClick={() => setGrand(false)} className="inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-white px-2.5 py-1 text-xs font-semibold">
              <X className="h-3.5 w-3.5" /> Fermer
            </button>
          </div>
          <div className="w-full max-w-[700px] flex-1" onClick={(e) => e.stopPropagation()}>{iframe('100%', '100%')}</div>
        </div>
      ) : null}
    </div>
  );
}
