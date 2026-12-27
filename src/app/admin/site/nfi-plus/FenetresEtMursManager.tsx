'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Check, Eye, Loader2 } from 'lucide-react';
import { useAdminApi } from '@/app/admin/hooks/useAdminApi';
import { envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { useChangementsNonEnregistres } from '@/components/admin/useChangementsNonEnregistres';
import { TelephoneSite } from '@/components/newsletter/TelephoneSite';
import { CarteMembre } from '@/components/nfi-plus/CarteMembre';
import { PhotoDuFleuve } from '@/components/nfi-plus/PhotoDuFleuve';
import { changerApercu, lireDepart, noterDepart, PROFILS, type Depart, type Profil } from '@/lib/apercu';
import type { ApercuArticle } from '@/lib/newsletter/apercu-telephone';
import {
  changements,
  DELAIS,
  lireReglages,
  LONGUEURS,
  refusDesTextes,
  REGLAGES_D_ORIGINE,
  type CleDeTexte,
  type Reglages,
} from '@/lib/nfi-plus/reglages';
import { ChoixDeLaPhoto } from './ChoixDeLaPhoto';

interface Reponse {
  reglages: Partial<Reglages>;
  /** Une page où voir chaque fenêtre et chaque mur ; null tant qu'aucune n'est publiée. */
  ou: { articleGratuit: string | null; articleReserve: string | null; lecon: string | null };
  telephone: ApercuArticle[];
}

const RETOUR = '/admin/site/nfi-plus';
const BLANC = 'rounded-2xl border border-black/6 bg-white';
const SELECT = 'mt-1.5 h-11 w-full rounded-lg border border-black/12 bg-white px-3 text-[14px] font-normal';

/**
 * L'écran « Fenêtres et murs » (demandé par le propriétaire le 27/12/2026 :
 * « faut qu'on puisse tout contrôler ») : allumer, régler les mots, la photo et le
 * moment, et tout voir sur le site avec les yeux d'un lecteur, avant même
 * d'enregistrer. La signature et les prix n'y sont pas : voir reglages.ts.
 */
export function FenetresEtMursManager() {
  const { data, error, isLoading, mutate } = useAdminApi<Reponse>('nfi-plus', { revalidateOnFocus: false });
  const enregistres = useMemo(() => lireReglages(data?.reglages), [data]);
  const [saisie, setSaisie] = useState<Reglages | null>(null);
  const [envoi, setEnvoi] = useState<'non' | 'en-cours' | 'fait'>('non');
  const [refus, setRefus] = useState<string | null>(null);
  const [enRoute, setEnRoute] = useState(false);

  const r = saisie ?? enregistres;
  const change = JSON.stringify(changements(r)) !== JSON.stringify(changements(enregistres));
  useChangementsNonEnregistres(change && !enRoute);

  // Au retour d'un aperçu, ce qui n'était pas enregistré est encore là.
  useEffect(() => {
    const garde = lireDepart().reglages;
    if (garde) setSaisie(lireReglages(garde));
    const revenir = () => setEnRoute(false);
    window.addEventListener('pageshow', revenir);
    return () => window.removeEventListener('pageshow', revenir);
  }, []);

  // « C'est sur le site » se lit, puis laisse la place.
  useEffect(() => {
    if (envoi !== 'fait') return;
    const fin = setTimeout(() => setEnvoi('non'), 5000);
    return () => clearTimeout(fin);
  }, [envoi]);

  if (isLoading || error || !data) {
    return (
      <EtatListe
        chargement={isLoading}
        erreur={error ? error.message : null}
        horsLigne={error?.name === 'HorsLigne'}
        vide={!data}
        texteVide="Aucun réglage à afficher."
        onReessayer={() => void mutate()}
      />
    );
  }

  const regler = (nouveau: Partial<Reglages>) => {
    setSaisie({ ...r, ...nouveau });
    setRefus(null);
    setEnvoi('non');
  };
  const oublier = () => {
    setSaisie(null);
    setRefus(null);
    noterDepart({});
  };
  const enregistrer = async () => {
    const probleme = refusDesTextes(r);
    if (probleme) return setRefus(probleme);
    setEnvoi('en-cours');
    const resultat = await envoiAdmin<Pick<Reponse, 'reglages'>>('/api/admin/nfi-plus', 'PUT', r);
    if (!resultat.ok) {
      setEnvoi('non');
      setRefus(resultat.message);
      return;
    }
    await mutate({ ...data, reglages: resultat.donnees.reglages }, { revalidate: false });
    oublier();
    setEnvoi('fait');
  };
  /** Ouvre le site avec les yeux d'un lecteur, tel que réglé à l'écran. */
  const voir = (profil: Profil, chemin: string, depart: Pick<Depart, 'fenetre' | 'viser'> = {}) => {
    // Les réglages à l'écran partent avec l'aperçu : rien ne se perd, aucune alerte à montrer.
    flushSync(() => setEnRoute(true));
    noterDepart({ ...depart, reglages: changements(lireReglages(r)), retour: RETOUR });
    changerApercu(profil);
    window.location.assign(chemin);
  };

  const { articleGratuit, articleReserve, lecon } = data.ou;
  const fenetre = (profil: Profil, laquelle: Depart['fenetre']) =>
    articleGratuit ? () => voir(profil, articleGratuit, { fenetre: laquelle, viser: 'fenetre' }) : null;
  const mur = (chemin: string | null) => (chemin ? () => voir('visiteur', chemin, { viser: 'mur' }) : null);
  const texte = (cle: CleDeTexte) => ({
    valeur: r[cle],
    max: LONGUEURS[cle],
    origine: REGLAGES_D_ORIGINE[cle],
    onChange: (valeur: string) => regler({ [cle]: valeur }),
  });

  return (
    <div className="max-w-[1080px] space-y-10 pb-20">
      <Section titre="Voir le site comme" aide="Vous restez connecté. Rien de ce que vous faites en aperçu n’est envoyé.">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {PROFILS.map((p) => (
            <button
              key={p.cle}
              type="button"
              onClick={() => voir(p.cle, '/')}
              className={`${BLANC} flex min-h-14 items-center justify-center text-balance px-3 py-2 text-[14px] font-semibold leading-snug transition hover:border-black/25`}
            >
              {p.nom.replace('Relevé NFI', 'Relevé\u00a0NFI')}
            </button>
          ))}
        </div>
      </Section>

      <Section titre="Les fenêtres et les murs" aide="Une fenêtre s’ouvre dans un article gratuit. Un mur se tient devant un contenu réservé.">
        <div className="grid gap-4 xl:grid-cols-3">
          <CarteImage
            nom={r.photo ? 'Votre photo' : 'Le fleuve'}
            visuel={<PhotoDuFleuve photo={r.photo} taillesLarge="350px" taillesHaut="350px" className="h-full w-full" />}
          >
            <Ligne titre="Fenêtre" pour="À un visiteur, la première fois" allumee={r.fleuve} onAllumer={(fleuve) => regler({ fleuve })} onVoir={fenetre('visiteur', 'fleuve')} />
            <Ligne titre="Mur" pour="Dans les leçons" onVoir={mur(lecon)} />
          </CarteImage>
          <CarteImage nom="Le téléphone" visuel={<TelephoneSite articles={data.telephone} className="mx-auto mt-6 w-[190px]" />}>
            <Ligne titre="Fenêtre" pour="À un visiteur qui revient" allumee={r.telephone} onAllumer={(telephone) => regler({ telephone })} onVoir={fenetre('visiteur', 'telephone')} />
            <Ligne titre="Mur" pour="Devant les simulateurs" onVoir={mur('/simulateurs/salaire')} />
          </CarteImage>
          <CarteImage
            nom="La carte de membre"
            visuel={
              <div className="grid h-full place-items-center bg-[#111] px-5">
                <CarteMembre surNoir libelle="Membre" valeur="Votre nom" className="max-w-[15rem]" />
              </div>
            }
          >
            <Ligne titre="Fenêtre" pour="À un abonné du Relevé NFI" allumee={r.nfiPlus} onAllumer={(nfiPlus) => regler({ nfiPlus })} onVoir={fenetre('abonne', 'nfi-plus')} />
            <Ligne titre="Mur" pour="Dans les articles" onVoir={mur(articleReserve)} />
          </CarteImage>
        </div>
      </Section>

      <Section titre="Le moment">
        <div className={`${BLANC} grid gap-5 p-5 sm:grid-cols-2`}>
          <label className="block text-[13px] font-semibold">
            La fenêtre s’ouvre
            <select value={r.quand} onChange={(e) => regler({ quand: e.target.value === 'moitie' ? 'moitie' : 'fin' })} className={SELECT}>
              <option value="fin">à la fin de l’article</option>
              <option value="moitie">à la moitié de l’article</option>
            </select>
            {r.quand === 'moitie' && (
              <span className="mt-1.5 block text-pretty text-[12px] font-normal leading-relaxed text-foreground/60">
                Elle couvre alors une partie du texte pendant la lecture.
              </span>
            )}
          </label>
          <label className="block text-[13px] font-semibold">
            Une fois fermée, elle revient
            <select value={r.delai} onChange={(e) => regler({ delai: Number(e.target.value) })} className={SELECT}>
              {DELAIS.map((jours) => (
                <option key={jours} value={jours}>
                  après {jours} jours
                </option>
              ))}
            </select>
          </label>
        </div>
      </Section>

      <Section titre="Les mots" aide="La signature et les prix ne se règlent pas ici : ils sont les mêmes sur tout le site.">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className={`${BLANC} space-y-5 p-5`}>
            <h3 className="text-[15px] font-bold">La fenêtre du Relevé NFI</h3>
            <Champ nom="Titre" {...texte('titre')} />
            <Champ nom="Phrase" lignes={2} {...texte('phrase')} />
            <Champ nom="Bouton" {...texte('bouton')} />
          </div>
          <div className={`${BLANC} space-y-5 p-5`}>
            <h3 className="text-[15px] font-bold">Les murs</h3>
            <Champ nom="Dans un article" lignes={2} {...texte('murArticle')} />
            <Champ nom="Dans une leçon" lignes={2} {...texte('murLecon')} />
            <Champ nom="Devant un simulateur" lignes={2} {...texte('murSimulateur')} />
          </div>
        </div>
      </Section>

      <Section titre="La photo" aide="Elle paraît dans la première fenêtre et au mur des leçons.">
        <ChoixDeLaPhoto photo={r.photo} onChange={(photo) => regler({ photo })} />
      </Section>

      <Section titre="Le circuit pour payer">
        <div className={`${BLANC} divide-y divide-black/6 px-5`}>
          <Ligne titre="L’offre" pour="Ce que NFI+ ouvre" onVoir={() => voir('visiteur', '/plus')} />
          <Ligne titre="Les tarifs" pour="Le choix de la durée" onVoir={() => voir('visiteur', '/plus/tarifs')} />
          <Ligne titre="Le paiement" pour="La dernière page avant iPayMoney" onVoir={() => voir('gratuit', '/paiement')} />
        </div>
      </Section>

      <p role="status" className="sr-only">
        {envoi === 'fait' ? 'Enregistré.' : ''}
      </p>
      {(change || envoi !== 'non' || refus) && (
        // Au-dessus de la barre d'onglets du téléphone, à droite du menu sur ordinateur.
        <div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] z-20 border-t border-black/8 bg-white/95 px-5 py-3 backdrop-blur-md lg:bottom-0 lg:left-64">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-end gap-x-3 gap-y-2">
            <p className={`mr-auto text-[13px] ${refus ? 'text-red-700' : 'text-foreground/65'}`} role={refus ? 'alert' : undefined}>
              {refus ?? (change ? 'Vos changements ne sont pas encore sur le site.' : envoi === 'fait' ? 'C’est sur le site.' : 'Enregistrement…')}
            </p>
            {change && (
              <>
                <button type="button" onClick={oublier} disabled={envoi === 'en-cours'} className="h-11 rounded-lg border border-black/12 bg-white px-4 text-[14px] font-semibold disabled:opacity-40">
                  Annuler
                </button>
                <button type="button" onClick={() => void enregistrer()} disabled={envoi === 'en-cours'} className="flex h-11 items-center gap-2 rounded-lg bg-[#111] px-4 text-[14px] font-semibold text-white disabled:opacity-40">
                  {envoi === 'en-cours' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                  Enregistrer
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[18px] font-bold tracking-tight">{titre}</h2>
      {aide && <p className="mt-1 max-w-[640px] text-balance text-[13px] leading-relaxed text-foreground/60">{aide}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Une des trois images, avec la fenêtre et le mur où elle sert ; côte à côte sur une tablette, où trois colonnes seraient trop étroites. */
function CarteImage({ nom, visuel, children }: { nom: string; visuel: ReactNode; children: ReactNode }) {
  return (
    <article className={`${BLANC} overflow-hidden sm:flex xl:block`}>
      <div className="aspect-[16/10] shrink-0 overflow-hidden bg-[#e9ebee] sm:w-[280px] xl:w-auto">{visuel}</div>
      <div className="flex-1 px-5 pb-2 pt-4">
        <h3 className="text-[16px] font-bold">{nom}</h3>
        <div className="mt-1 divide-y divide-black/6">{children}</div>
      </div>
    </article>
  );
}

function Ligne({
  titre,
  pour,
  allumee,
  onAllumer,
  onVoir,
}: {
  titre: string;
  pour: string;
  /** Un mur ne s'éteint pas : il garde le contenu réservé. */
  allumee?: boolean;
  onAllumer?: (allumee: boolean) => void;
  /** null : aucune page publiée ne la montre encore. */
  onVoir: (() => void) | null;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold">{titre}</p>
        <p className="text-balance text-[13px] leading-snug text-foreground/60">
          {allumee === false ? 'Éteinte' : onVoir ? pour : 'Rien de publié pour la voir'}
        </p>
      </div>
      <button
        type="button"
        onClick={onVoir ?? undefined}
        disabled={!onVoir}
        aria-label={`Voir\u00a0: ${titre}, ${pour}`}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-black/12 px-3 text-[13px] font-semibold transition hover:border-black/30 disabled:opacity-35"
      >
        <Eye className="h-4 w-4" aria-hidden="true" />
        Voir
      </button>
      {onAllumer && (
        <button
          type="button"
          role="switch"
          aria-checked={allumee}
          aria-label={`${titre}, ${pour}`}
          onClick={() => onAllumer(!allumee)}
          className="-mr-1 flex h-11 w-[56px] shrink-0 items-center justify-center"
        >
          <span className={`flex h-7 w-12 items-center rounded-full transition-colors ${allumee ? 'bg-emerald-600' : 'bg-gray-300'}`}>
            <span className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${allumee ? 'translate-x-6' : 'translate-x-1'}`} />
          </span>
        </button>
      )}
    </div>
  );
}

function Champ({
  nom,
  valeur,
  max,
  origine,
  lignes = 1,
  onChange,
}: {
  nom: string;
  valeur: string;
  max: number;
  /** Le texte du code, pour y revenir d'un toucher. */
  origine: string;
  lignes?: number;
  onChange: (valeur: string) => void;
}) {
  const saisie = {
    value: valeur,
    maxLength: max,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    className: 'mt-1.5 block w-full rounded-lg border border-black/12 bg-white px-3 py-2.5 text-[14px] font-normal leading-snug',
  };
  return (
    <div>
      <label className="block text-[13px] font-semibold">
        {nom}
        {lignes > 1 ? (
          // Elle grandit avec son texte : aucune ligne coupée, même sur un petit téléphone.
          <textarea rows={lignes} {...saisie} className={`${saisie.className} field-sizing-content min-h-[88px] resize-none sm:min-h-[66px]`} />
        ) : (
          <input type="text" {...saisie} />
        )}
      </label>
      <div className="mt-1 flex min-h-5 items-center justify-between gap-3 text-[12px] text-foreground/55">
        <span>
          {valeur.length} sur {max}
        </span>
        {valeur !== origine && (
          <button type="button" onClick={() => onChange(origine)} className="-my-3 py-3 font-semibold text-foreground underline underline-offset-2">
            Remettre le texte d’origine
          </button>
        )}
      </div>
    </div>
  );
}
