import Link from 'next/link';
import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { souder } from '@/lib/soudure-lignes';

/**
 * Les pièces de la page Niger « Cent francs » (choisie par Raouf le 05/12/2026) :
 * chaque chiffre est ramené à 100 francs, dans une grille de 100 carrés où un
 * carré vaut un franc, remplie du bas vers le haut comme un verre. Tout est en
 * gris de la charte : aucune couleur ne juge un chiffre (une baisse des prix
 * n'est ni bonne ni mauvaise en soi), les mots s'en chargent.
 */

export const GRIS = {
  fonce: '#2f3238',
  moyen: '#6f757e',
  clair: '#b4b9c0',
  piste: '#e7e9ec',
} as const;

const NB = ' ';

/** 47.4 devient « 47,4 » ; 89 reste « 89 ». */
export const fr = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

export interface Segment {
  de: number;
  a: number;
  couleur: string;
}

/** Le fond d'un carré : plein, vide, ou coupé net quand une part s'arrête en son milieu. */
function fondCase(i: number, segments: Segment[], vide: string): string {
  const morceaux = segments
    .filter((s) => s.a > i && s.de < i + 1)
    .map((s) => ({ d: Math.max(s.de, i) - i, f: Math.min(s.a, i + 1) - i, c: s.couleur }));
  if (morceaux.length === 0) return vide;
  if (morceaux.length === 1 && morceaux[0]!.d <= 0 && morceaux[0]!.f >= 1) return morceaux[0]!.c;
  const arrets: string[] = [];
  let pos = 0;
  for (const m of morceaux) {
    if (m.d > pos) arrets.push(`${vide} ${pos * 100}% ${m.d * 100}%`);
    arrets.push(`${m.c} ${m.d * 100}% ${m.f * 100}%`);
    pos = m.f;
  }
  if (pos < 1) arrets.push(`${vide} ${pos * 100}% 100%`);
  return `linear-gradient(90deg, ${arrets.join(', ')})`;
}

/**
 * La grille de 100 carrés, dix par rang, remplie du bas vers le haut. Ce qui
 * dépasse 100 ouvre un onzième rang ; ce qui a disparu reste en pointillé.
 */
export function Grille({
  segments,
  vide = GRIS.piste,
  retireDe,
  limite,
  grande = false,
  description,
}: {
  segments: Segment[];
  vide?: string;
  /** De cette valeur jusqu'à 100 : carrés vides en pointillé (ce qui a disparu). */
  retireDe?: number;
  /** Un trait au-dessus du rang de cette valeur (multiple de 10). */
  limite?: number;
  grande?: boolean;
  description: string;
}) {
  const fin = Math.max(100, ...segments.map((s) => s.a));
  const n = Math.ceil(fin - 1e-9);
  const rangs = Math.ceil(n / 10);
  const taille = grande ? 'h-[25px] w-[25px] sm:h-[30px] sm:w-[30px]' : 'h-[22px] w-[22px] md:h-[20px] md:w-[20px]';
  const lignes: ReactNode[] = [];
  for (let r = rangs - 1; r >= 0; r--) {
    const cellules: ReactNode[] = [];
    for (let c = 0; c < 10; c++) {
      const i = r * 10 + c;
      if (i >= n) {
        cellules.push(<span key={i} className={taille} />);
        continue;
      }
      const retiree = retireDe !== undefined && i + 1 > retireDe && i < 100;
      cellules.push(
        <span
          key={i}
          className={`${taille} rounded-[3px] ${retiree ? 'border border-dashed border-[#8c929b]' : ''}`}
          style={{ background: fondCase(i, segments, retiree ? 'transparent' : vide) }}
        />,
      );
    }
    lignes.push(
      <div key={r} className="flex gap-[4px]">
        {cellules}
      </div>,
    );
    if (limite !== undefined && r === limite / 10) {
      lignes.push(<div key={`limite-${r}`} className="-mx-2 my-[3px] h-[2px] rounded-full bg-[#111]" />);
    }
  }
  return (
    <div role="img" aria-label={description} className="inline-flex flex-col gap-[4px]">
      {lignes}
    </div>
  );
}

export type Repere =
  | { forme: 'case'; couleur: string; texte: string }
  | { forme: 'pointille'; texte: string }
  | { forme: 'trait'; texte: string };

/** La légende sous une grille : un repère par part. */
export function Reperes({ items }: { items: Repere[] }) {
  return (
    <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13.5px] text-gray-600">
      {items.map((it) => (
        <li key={it.texte} className="flex items-center gap-2 whitespace-nowrap">
          {it.forme === 'case' ? (
            <span className="h-3 w-3 rounded-[2px]" style={{ background: it.couleur }} aria-hidden="true" />
          ) : it.forme === 'pointille' ? (
            <span className="h-3 w-3 rounded-[2px] border border-dashed border-[#8c929b]" aria-hidden="true" />
          ) : (
            <span className="h-[2px] w-4 rounded-full bg-[#111]" aria-hidden="true" />
          )}
          {it.texte}
        </li>
      ))}
    </ul>
  );
}

/** Le « i » d'un chiffre : il mène à sa leçon d'Apprendre, seulement si elle est publiée. */
export function LienLecon({ lien, sujet }: { lien: string | null; sujet: string }) {
  if (!lien) return null;
  return (
    <Link
      href={lien}
      title={`Comprendre ${sujet}`}
      aria-label={`Comprendre ${sujet}, dans Apprendre`}
      className="absolute left-full top-1/2 -ml-2.5 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-gray-500 transition-colors hover:text-[#111] focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-[#111]"
    >
      <Info className="h-[15px] w-[15px]" aria-hidden="true" />
    </Link>
  );
}

/** Une phrase dont les passages entre ** sont en gras, ses fins de ligne soudées. */
export function Gras({ texte }: { texte: string }) {
  return (
    <>
      {souder(texte)
        .split('**')
        .map((m, i) =>
          i % 2 === 1 ? (
            <b key={i} className="font-extrabold text-[#111]">
              {m}
            </b>
          ) : (
            <span key={i}>{m}</span>
          ),
        )}
    </>
  );
}

/** Un chiffre : son libellé et sa valeur, la phrase en 100 francs, sa grille, et l'année d'avant. */
export function Bloc({
  libelle,
  valeur,
  lecon,
  phrase,
  apres,
  children,
}: {
  libelle: string;
  valeur: string;
  lecon?: { lien: string | null; sujet: string };
  phrase: string;
  apres?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-[14px] leading-none text-gray-600">
        <span className="relative inline-block">
          {libelle}
          {NB}: <b className="font-bold text-[#111]">{valeur}</b>
          {lecon?.lien ? <LienLecon lien={lecon.lien} sujet={lecon.sujet} /> : null}
        </span>
      </p>
      <p className="mt-4 max-w-[27ch] text-balance text-[20px] leading-[1.42] text-[#2b2e33] sm:text-[21px]">
        <Gras texte={phrase} />
      </p>
      <div className="mt-7">{children}</div>
      {apres ? <p className="mt-4 text-balance text-[13.5px] text-gray-500">{souder(apres)}</p> : null}
    </div>
  );
}
