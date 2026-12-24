/**
 * Les pièces des pages NFI+ (choisies par le propriétaire le 07/12/2026 : page V3 « tout en
 * noir », mur M2, paiement P2). Rendues par le serveur : aucune ne dépend du lecteur connecté.
 */
import Image from 'next/image';
import { enPhrases } from '@/lib/typographie-fr';
import { souder } from '@/lib/soudure-lignes';
import { Soudure } from '@/components/Soudure';
import { QUESTIONS } from './offre';

/** Noms qui ne se coupent jamais en deux lignes (« Mobile / Money », « NFI / REPORT »). */
export const groupes = (s: string) =>
  s.replace(/(?:Mobile|Airtel|Moov) Money|Zamani Cash|NFI REPORT/g, (g) => g.replace(' ', ' '));

/** Un courriel dans un texte : « contact@nfireport.com », point final exclu. */
const COURRIEL = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/;

/**
 * Un texte soudé dont chaque courriel devient un lien mailto:, d'un seul
 * tenant, souligné dans la couleur du texte (fond noir des pages NFI+ comme
 * fond blanc du mur). Avant le 23/12/2026, l'adresse de la FAQ « Et si j'ai
 * payé sans recevoir mon accès ? » n'était pas cliquable.
 */
function SoudureEtCourriels({ texte }: { texte: string }) {
  const morceaux = texte.split(COURRIEL);
  if (morceaux.length === 1) return <Soudure texte={texte} />;
  return (
    <>
      {morceaux.map((m, i) =>
        i % 2 === 1 ? (
          <a key={i} href={`mailto:${m}`} className="whitespace-nowrap underline underline-offset-4">
            {m}
          </a>
        ) : m ? (
          <Soudure key={i} texte={m} />
        ) : null,
      )}
    </>
  );
}

/**
 * Un texte affiché : chaque phrase sur sa propre ligne logique (une phrase ne
 * commence jamais en bout de ligne), fins de ligne soudées par `souder`, et
 * courriels cliquables.
 */
export function Phrases({ texte }: { texte: string }) {
  return (
    <>
      {enPhrases(groupes(texte)).map((p) => (
        <span key={p} className="block [text-wrap:balance]">
          <SoudureEtCourriels texte={souder(p, 32)} />
        </span>
      ))}
    </>
  );
}

/** Titre en deux tons, la signature des pages NFI+ : noir, puis gris. */
export function DeuxTons({ haut, bas, sombre = false }: { haut: string; bas: string; sombre?: boolean }) {
  return (
    <>
      <span className="block [text-wrap:balance]"><Soudure texte={souder(groupes(haut), 32)} /></span>
      <span className={`block [text-wrap:balance] ${sombre ? 'text-white/45' : 'text-gold'}`}><Soudure texte={souder(groupes(bas), 32)} /></span>
    </>
  );
}

export function Coche({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-4 w-4 shrink-0 ${className}`}>
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * L'écran du téléphone des pages NFI+ et du mur : un article réservé, capturé sur
 * le site actuel à la largeur d'un iPhone 17 (en-tête et logo d'aujourd'hui, rien
 * de caché sous la barre de Safari ; refait le 23/12/2026). La zone d'heure, en
 * haut, reste vide sous l'îlot que dessine le téléphone.
 */
export const ECRAN_DU_TELEPHONE = '/premium/article-nfi-plus-ecran.webp';

/** Le téléphone des pages NFI+, à deux tailles. */
export function Iphone({ src, alt, petit = false, priority = false }: { src: string; alt: string; petit?: boolean; priority?: boolean }) {
  // Sous 320 px (texte agrandi sur téléphone), le grand téléphone prend la largeur de sa colonne.
  const taille = petit
    ? 'h-[430px] w-[200px]'
    : 'h-[600px] w-[280px] max-[319px]:aspect-[280/600] max-[319px]:h-auto max-[319px]:w-full max-[319px]:max-w-[280px] sm:h-[680px] sm:w-[320px]';
  return (
    <div className={`relative shrink-0 ${taille}`}>
      <div
        className={`relative h-full w-full ${petit ? 'rounded-[2.3rem]' : 'rounded-[3rem]'} p-[3px] shadow-[0_45px_90px_-25px_rgba(0,0,0,0.55),0_15px_35px_-10px_rgba(0,0,0,0.25)]`}
        style={{ background: 'linear-gradient(135deg, #4a4a4a 0%, #1a1a1a 40%, #2a2a2a 100%)' }}
      >
        <div className={`relative h-full w-full overflow-hidden bg-black ${petit ? 'rounded-[2.15rem] p-[5px]' : 'rounded-[2.85rem] p-[6px]'}`}>
          <div className={`relative h-full w-full overflow-hidden bg-white ${petit ? 'rounded-[1.85rem]' : 'rounded-[2.4rem]'}`}>
            <div className={`absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-full bg-black ${petit ? 'h-[19px] w-[72px]' : 'h-[26px] w-[100px]'}`} />
            <Image
              src={src}
              alt={alt}
              width={900}
              height={1955}
              quality={85}
              priority={priority}
              sizes={petit ? '200px' : '(max-width: 640px) 280px, 320px'}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Les moyens de paiement d'iPayMoney, en puces de texte. */
export function MoyensDePaiement({
  className = '',
  parFamille = false,
  sombre = false,
}: {
  className?: string;
  /** Sur le fond noir des pages NFI+ et Tarifs. */
  sombre?: boolean;
  /** Deux lignes (Mobile Money, puis cartes), en puces plus petites : pour les colonnes étroites. */
  parFamille?: boolean;
}) {
  const puce = (m: string) => (
    <li
      key={m}
      className={`whitespace-nowrap rounded-md border font-medium ${sombre ? 'border-white/15 bg-white/[0.04] text-white/80' : 'border-black/10 bg-white text-[#333]'} ${parFamille ? 'px-2.5 py-1 text-[12px]' : 'px-3 py-1.5 text-[13px]'}`}
    >
      {m}
    </li>
  );
  const mobile = ['Airtel Money', 'Moov Money', 'Zamani Cash'];
  const cartes = ['Visa', 'Mastercard'];
  if (parFamille) {
    // Une ligne pour le Mobile Money, une pour les cartes : jamais une puce seule en bout de liste.
    return (
      <div role="group" aria-label="Moyens de paiement acceptés" className={`flex flex-col items-center gap-2 ${className}`}>
        <ul className="flex flex-wrap items-center justify-center gap-2">{mobile.map(puce)}</ul>
        <ul className="flex flex-wrap items-center justify-center gap-2">{cartes.map(puce)}</ul>
      </div>
    );
  }
  return (
    <ul className={`flex flex-wrap items-center justify-center gap-2 ${className}`} aria-label="Moyens de paiement acceptés">
      {[...mobile, ...cartes].map(puce)}
    </ul>
  );
}

/** Les questions en accordéon natif (details), sur le fond noir des pages V3 : s'ouvrent sans JavaScript. */
export function Questions() {
  // Centrées comme le reste des pages NFI+ (le propriétaire, 07/12/2026 : « arrête de tout
  // centrer à gauche ») : la question au milieu, son « + » collé au dernier mot
  // (sur deux lignes, il reste au bout de la seconde), la réponse dessous.
  return (
    <div className="mx-auto max-w-2xl text-center">
      {QUESTIONS.map(({ q, r }) => (
        <details key={q} className="group border-b border-white/12">
          <summary className="cursor-pointer list-none py-5 text-[16px] font-semibold text-white [&::-webkit-details-marker]:hidden">
            <span className="block [text-wrap:balance]">
              <Soudure texte={souder(groupes(q), 32)} />
              {'\u00a0'}
              <span aria-hidden="true" className="ml-1.5 inline-block align-[-2px] text-[22px] font-light leading-none text-white/50 transition-transform group-open:rotate-45">
                +
              </span>
            </span>
          </summary>
          <p className="mx-auto max-w-[34rem] pb-5 text-[15px] leading-[1.75] text-white/65">
            <Phrases texte={r} />
          </p>
        </details>
      ))}
    </div>
  );
}
