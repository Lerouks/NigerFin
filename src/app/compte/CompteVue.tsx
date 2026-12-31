'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { AdresseMail } from '@/components/AdresseMail';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { useFenetreModale } from '@/hooks/useFenetreModale';
import { paragrapheFr } from '@/lib/typographie-fr';
import { ChevronDown, Loader2 } from 'lucide-react';
import { PhoneField, validatePhone } from '@/components/PhoneField';
import { AIDE_MOT_DE_PASSE, erreurMotDePasse, MOT_DE_PASSE_MAX } from '@/lib/mot-de-passe';
import { dateFr, dureeDeFormule, montantFcfa, telephoneLisible, type EtatAbonnement, type FactureDuCompte } from '@/lib/compte';
import { CIVILITES, erreurNom, estCivilite, libelleTrancheAge, NOM_MAX, PROFESSIONS, TRANCHES_AGE } from '@/lib/regles-du-compte';
import { AUTRES_PAYS, PAYS_AFRIQUE_OUEST, PAYS_AUTRE } from '@/lib/pays';
import { isValidEmail } from '@/lib/validation';

/**
 * « Mon compte », la présentation seule (maquette A « Cadre », choisie par
 * le propriétaire le 24/11/2026) : un bandeau noir, un sommaire, puis une fiche par
 * rubrique. Aucune requête ici : AccountDashboard fournit les données et les
 * actions, ce qui permet de contrôler la page sur tous les écrans avec des
 * données d'exemple.
 *
 * Typographie : \u00A0 (insécable) et \u202F (fine insécable) gardent ensemble
 * ce qui ne doit pas se couper ; les derniers mots d'une phrase sont soudés
 * (whitespace-nowrap) pour qu'aucune ligne ne finisse sur deux ou trois mots.
 */

const NB = '\u00A0';
const FINE = '\u202F';

export interface ProfilAffiche {
  civilite: 'M.' | 'Mme' | '';
  prenom: string;
  nom: string;
  profession: string;
  /** Une valeur de TRANCHES_AGE, ou une chaîne vide. */
  trancheAge: string;
  telephone: string;
  adresse: string;
  ville: string;
  pays: string;
}

export interface DonneesCompte {
  salutation: string;
  email: string;
  /** La date de création du compte (« membre » désigne partout un membre NFI+). */
  compteCreeLe: string | null;
  role: 'reader' | 'premium' | 'admin';
  abonnement: EtatAbonnement;
  /** undefined : en cours de chargement ; null : lecture impossible. */
  factures: FactureDuCompte[] | null | undefined;
  profil: ProfilAffiche;
  connexion: { motDePasse: boolean; google: boolean } | undefined;
  /** undefined : en cours de chargement ; null : indisponible (adresse non confirmée). */
  newsletter: { recoit: boolean; bloquee: boolean } | null | undefined;
  /** Le résumé du compte n'a pas pu être lu (réseau, serveur). */
  erreurChargement: boolean;
  /**
   * Un avis en tête de page : retour d'un paiement, facture introuvable. ok
   * faux : un problème à signaler (role="alert").
   */
  avis: Reponse | null;
  /** Prix mensuel affiché aux lecteurs, en FCFA. */
  prixMensuel: number;
}

export interface Reponse {
  ok: boolean;
  message: string;
  /** Le serveur demande de se reconnecter avec Google avant de créer un mot de passe. */
  reconnexion?: boolean;
  /** La suppression est refusée : le compte a des factures, que la base garde attachées. */
  factures?: boolean;
}

/** Le changement d'adresse attend la confirmation des deux adresses. */
export interface ChangementEmail {
  nouvelle: string;
  motDePasse: string;
}

export interface ActionsCompte {
  enregistrerProfil: (profil: ProfilAffiche) => Promise<Reponse>;
  changerMotDePasse: (entree: { actuel: string | null; nouveau: string }) => Promise<Reponse>;
  changerNewsletter: (recevoir: boolean) => Promise<Reponse & { etat?: { recoit: boolean; bloquee: boolean } }>;
  changerEmail: (entree: ChangementEmail) => Promise<Reponse>;
  deconnexion: () => Promise<void>;
  deconnexionPartout: () => Promise<Reponse>;
  /** Le mot de passe actuel, ou null pour un compte Google (connexion récente exigée). */
  supprimerCompte: (motDePasse: string | null) => Promise<Reponse>;
}

const RUBRIQUES = [
  { id: 'abonnement', court: 'Accès' },
  { id: 'factures', court: 'Factures' },
  { id: 'informations', court: 'Informations' },
  { id: 'securite', court: 'Sécurité' },
  { id: 'newsletter', court: 'Newsletter' },
] as const;

const STATUTS_FACTURE: Record<string, string> = { cancelled: 'Annulée', refunded: 'Remboursée', draft: 'Brouillon' };

// ─── Classes partagées ───────────────────────────────────────────────────────

const BOUTON =
  'inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#111] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#2a2a2d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111] disabled:cursor-not-allowed disabled:opacity-50';
const BOUTON_LIGNE =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#d4d4d8] bg-white px-4 text-[14px] font-semibold text-[#111] transition-colors hover:bg-[#f4f4f5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111] disabled:cursor-not-allowed disabled:opacity-50';
const LIEN =
  'font-semibold text-[#111] underline decoration-1 underline-offset-[3px] hover:text-[#3f4248] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111]';
const CHAMP =
  'w-full min-h-[46px] rounded-lg border border-[#d4d4d8] bg-white px-3.5 text-[16px] text-[#111] placeholder:text-gray-500 focus:border-[#111] focus:outline-none focus:ring-1 focus:ring-[#111]';
const ETIQUETTE = 'mb-1.5 block text-[13px] font-medium text-[#3f4248]';
const TEXTE = 'text-[14px] leading-[1.5] text-[#5f636b]';

// ─── Petits éléments ─────────────────────────────────────────────────────────

function Fiche({ id, titre, action, pied, children }: {
  id: string;
  titre: string;
  action?: React.ReactNode;
  pied?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titre`}
      className="mb-4 scroll-mt-[calc(var(--header-height,64px)+16px)] rounded-md border border-[#e4e4e7] bg-white lg:mb-5"
    >
      <header className="flex items-baseline justify-between gap-3 border-b border-[#ececee] px-[18px] py-[15px] lg:px-6 lg:py-[18px]">
        <h2 id={`${id}-titre`} className="text-[18px] font-bold tracking-[-0.012em] text-[#111]">{titre}</h2>
        {action}
      </header>
      <div className="p-[18px] lg:px-6 lg:py-[22px]">{children}</div>
      {pied && (
        <p className="rounded-b-md border-t border-[#ececee] bg-[#fafafa] px-[18px] py-3 text-[13px] leading-[1.5] text-[#5f636b] lg:px-6">
          {pied}
        </p>
      )}
    </section>
  );
}

function Ligne({ etiquette, valeur, action }: { etiquette: string; valeur: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-x-3 border-t border-[#ececee] py-[11px] first:border-t-0 first:pt-0 lg:grid-cols-[170px_1fr_auto] lg:items-baseline lg:gap-x-4">
      <dt className="text-[13px] text-[#5f636b]">{etiquette}</dt>
      <dd className="col-start-1 mt-0.5 break-words text-[15px] font-medium text-[#111] lg:col-start-2 lg:row-start-1 lg:mt-0">{valeur}</dd>
      {action && <dd className="col-start-2 row-span-2 row-start-1 self-center lg:col-start-3 lg:row-span-1">{action}</dd>}
    </div>
  );
}

/** « Non renseigné », accordé au nom de la ligne (une adresse, une profession : « Non renseignée »). */
function NonRenseigne({ feminin = false }: { feminin?: boolean }) {
  return <span className="font-normal text-[#6b6f76]">{feminin ? 'Non renseignée' : 'Non renseigné'}</span>;
}

/**
 * Coupe un message en phrases, une par ligne : un début de phrase ne reste
 * jamais en bout de ligne. Sans « lookbehind », que Safari ne lit qu'à partir
 * d'iOS 16.4 : une adresse comme contact@nfireport.com ne se coupe pas, son
 * point n'étant pas suivi d'une espace et d'une majuscule.
 */
function phrases(texte: string): string[] {
  const res: string[] = [];
  const fin = /[.!?]\s+(?=[A-ZÀ-ÖØ-Þ])/g;
  let debut = 0;
  for (let m = fin.exec(texte); m; m = fin.exec(texte)) {
    res.push(texte.slice(debut, m.index + 1));
    debut = m.index + m[0].length;
  }
  res.push(texte.slice(debut));
  return res.filter((x) => x.trim());
}

function Message({ reponse }: { reponse: Reponse | null }) {
  if (!reponse) return null;
  return (
    <p
      role={reponse.ok ? 'status' : 'alert'}
      className={`mt-3 rounded-lg border px-3.5 py-2.5 text-[14px] leading-[1.5] ${
        reponse.ok ? 'border-[#d4d4d8] bg-[#f4f4f5] text-[#111]' : 'border-red-200 bg-red-50 text-red-800'
      }`}
    >
      {/* Chaque phrase à la française (insécable avant « : », fines insécables)
          et sans mot seul en bas : les messages viennent aussi du serveur. */}
      {phrases(reponse.message).map((phrase, i) => (
        <span key={i} className="block">{paragrapheFr(phrase)}</span>
      ))}
    </p>
  );
}

function Squelette({ lignes = 2 }: { lignes?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: lignes }, (_, i) => (
        <div key={i} className="h-5 animate-pulse rounded-sm bg-[#ececee] motion-reduce:animate-none" style={{ width: `${80 - i * 15}%` }} />
      ))}
    </div>
  );
}

// ─── Abonnement ──────────────────────────────────────────────────────────────

function BlocAbonnement({ etat, prixMensuel }: { etat: EtatAbonnement; prixMensuel: number }) {
  if (etat.type === 'admin') {
    return (
      <>
        <p className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#111]">Administrateur</p>
        <p className="mt-1 text-[15px] text-[#5f636b]">Accès complet <span className="whitespace-nowrap">au site, sans abonnement.</span></p>
      </>
    );
  }

  if (etat.type === 'lecteur') {
    return (
      <>
        <p className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#111]">Lecteur</p>
        <p className="mt-1 text-[15px] text-[#5f636b]">
          {etat.ancienneFin
            ? <>Votre accès NFI+ a pris fin <span className="whitespace-nowrap">le {etat.ancienneFin}.</span></>
            : 'Lecture gratuite'}
        </p>
        {/* Les quatre avantages de la page NFI+ (offre.ts), dans les mêmes mots. Le régleur
            des lignes évite à chaque largeur une ligne creuse ou une fin de ligne courte. */}
        <ReglageLignes>
          <p className="mt-4 text-[15px] max-[359px]:text-[14.5px] leading-[1.5] text-[#1a1a1a]">
            {paragrapheFr('NFI+ ouvre les articles réservés, le Relevé NFI en entier, les simulateurs avancés et les leçons réservées.')}
          </p>
        </ReglageLignes>
        <div className="mt-[18px] flex flex-wrap items-center gap-x-[18px] gap-y-3">
          <Link href="/plus/tarifs" className={BOUTON}>{etat.ancienneFin ? 'Reprendre NFI+' : 'Rejoindre NFI+'}</Link>
          <p className="text-[14px] text-[#5f636b]">Dès <span className="whitespace-nowrap">{montantFcfa(prixMensuel)}</span> pour un mois</p>
        </div>
      </>
    );
  }

  const jours = etat.jours;
  return (
    <>
      <p className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#111]">NFI+</p>
      {(etat.formule || etat.montant) && (
        <p className="mt-1 text-[15px] text-[#5f636b]">
          {etat.formule}{etat.formule && etat.montant && ', '}
          {etat.montant && <span className="whitespace-nowrap">{etat.montant}</span>}
        </p>
      )}
      {etat.fin && (
        <div className="mt-[18px] border-t border-[#ececee] pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[14px] min-[360px]:text-[15px]">
            <p className="text-[#111]">Accès jusqu{'’'}au <strong className="whitespace-nowrap font-semibold">{etat.fin}</strong></p>
            {jours !== null && (
              <p className="whitespace-nowrap text-[#5f636b]">
                {jours === 0 ? 'Se termine aujourd’hui' : `${jours}${NB}jour${jours > 1 ? 's' : ''} restant${jours > 1 ? 's' : ''}`}
              </p>
            )}
          </div>
          {etat.partRestante !== null && (
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e9e9ec]" role="img" aria-label={`${jours ?? 0} jours d’accès restants`}>
              <span className="block h-full rounded-full bg-[#111]" style={{ width: `${Math.round(etat.partRestante * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      {etat.bientotFini ? (
        <>
          <p className="mt-3.5 text-[14px] leading-[1.5] text-[#5f636b]">
            Prolongez-le sans perdre un seul jour.
          </p>
          <div className="mt-[18px]"><Link href="/plus/tarifs" className={BOUTON}>Prolonger mon accès</Link></div>
        </>
      ) : (
        <p className="mt-3.5 text-[14px] leading-[1.5] text-[#5f636b]">Aucun renouvellement automatique.</p>
      )}
    </>
  );
}

// ─── Factures ────────────────────────────────────────────────────────────────

function ListeFactures({ factures }: { factures: FactureDuCompte[] | null | undefined }) {
  if (factures === undefined) return <Squelette lignes={2} />;
  if (factures === null) {
    return (
      <>
        <p className="text-[15px] leading-[1.5] text-[#5f636b]">Vos factures n{'’'}ont <span className="whitespace-nowrap">pas pu être chargées.</span></p>
        <p className="text-[15px] leading-[1.5] text-[#5f636b]">Rechargez la page.</p>
      </>
    );
  }
  if (factures.length === 0) return <p className="text-[15px] leading-[1.5] text-[#5f636b]">Aucune facture pour l{'’'}instant.</p>;
  return (
    <ul>
      {factures.map((f) => {
        const date = dateFr(f.paid_at ?? f.created_at);
        const duree = dureeDeFormule(f.billing_cycle);
        const statut = STATUTS_FACTURE[f.status];
        return (
          <li
            key={f.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-[#ececee] py-3.5 first:border-t-0 first:pt-0 lg:grid-cols-[150px_minmax(0,1fr)_auto_auto] lg:items-baseline lg:gap-x-5 lg:py-3"
          >
            <p className="text-[15px] font-semibold text-[#111]">Facture certifiée</p>
            <p className="col-start-1 text-[14px] text-[#5f636b] lg:col-start-2 lg:row-start-1">
              <span className="whitespace-nowrap">{date}{duree && `, ${duree}`}</span>
            </p>
            {statut && <p className="col-start-1 text-[13px] font-medium text-[#b42318] lg:col-start-2">{statut}</p>}
            <p className="col-start-2 row-start-1 whitespace-nowrap text-right text-[15px] font-semibold tabular-nums text-[#111] lg:col-start-3">{montantFcfa(f.amount_xof)}</p>
            <div className="col-start-2 row-start-2 text-right lg:col-start-4 lg:row-start-1">
              {f.pdf ? (
                <a href={`/api/invoices/${f.id}/download`} className={`${LIEN} -my-1.5 inline-flex min-h-11 min-w-11 items-center justify-end text-[14px]`} aria-label={`Télécharger la facture certifiée du ${date} en PDF`}>
                  PDF
                </a>
              ) : (
                <span className="whitespace-nowrap text-[13px] text-[#6b6f76]">PDF à venir</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ─── Mes informations ────────────────────────────────────────────────────────

function InformationsLues({ profil }: { profil: ProfilAffiche }) {
  const nom = [profil.prenom, profil.nom].filter(Boolean).join(' ');
  const nomAffiche = nom ? (profil.civilite ? `${profil.civilite}${NB}${nom}` : nom) : '';
  const adresse = [profil.adresse, profil.ville].filter(Boolean).join(', ');
  const tranche = libelleTrancheAge(profil.trancheAge);
  return (
    <>
      <dl>
        <Ligne etiquette="Nom" valeur={nomAffiche || <NonRenseigne />} />
        <Ligne etiquette="Profession" valeur={profil.profession || <NonRenseigne feminin />} />
        <Ligne etiquette="Tranche d’âge" valeur={tranche || <NonRenseigne feminin />} />
      </dl>
      <p className="mb-2.5 mt-5 border-t border-[#ececee] pt-4 text-[13px] font-bold text-[#1a1a1a]">Imprimé sur vos factures</p>
      <dl>
        <Ligne etiquette="Téléphone" valeur={profil.telephone ? <span className="whitespace-nowrap">{telephoneLisible(profil.telephone)}</span> : <NonRenseigne />} />
        <Ligne etiquette="Adresse" valeur={adresse ? <span className="block [text-wrap:balance]">{adresse}</span> : <NonRenseigne feminin />} />
        <Ligne etiquette="Pays" valeur={profil.pays || <NonRenseigne />} />
      </dl>
    </>
  );
}

function Champ({ etiquette, valeur, onChange, requis, autoComplete, inputMode, maxLength, erreur }: {
  etiquette: string;
  valeur: string;
  onChange: (v: string) => void;
  requis?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
  /** La règle que le champ ne tient pas, affichée sous lui. */
  erreur?: string | null;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={ETIQUETTE}>
        {etiquette}{requis && <span className="text-[#b42318]" aria-hidden="true">{NB}*</span>}
      </label>
      <input
        id={id}
        type="text"
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        required={requis}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        aria-invalid={erreur ? 'true' : undefined}
        aria-describedby={erreur ? `${id}-e` : undefined}
        className={`${CHAMP} ${erreur ? 'border-red-300' : ''}`}
      />
      {erreur && <p id={`${id}-e`} className="mt-1.5 text-[13px] leading-[1.45] text-red-700">{erreur}</p>}
    </div>
  );
}

/** Une liste déroulante au cadre du site : Safari sur iPhone garde sinon son apparence native, sans cadre. */
function Deroulant({ className = '', ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...props} className={`${CHAMP} appearance-none pr-9 ${className}`} />
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f636b]" aria-hidden="true" />
    </div>
  );
}

function Liste({ etiquette, valeur, onChange, children }: {
  etiquette: string;
  valeur: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={ETIQUETTE}>{etiquette}</label>
      <Deroulant id={id} value={valeur} onChange={(e) => onChange(e.target.value)}>
        {children}
      </Deroulant>
    </div>
  );
}

function FormulaireInformations({ initial, enregistrer, fermer }: {
  initial: ProfilAffiche;
  enregistrer: ActionsCompte['enregistrerProfil'];
  fermer: (reponse: Reponse | null) => void;
}) {
  const [p, setP] = useState<ProfilAffiche>(initial);
  const [enCours, setEnCours] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const [reponse, setReponse] = useState<Reponse | null>(null);
  const maj = (cle: keyof ProfilAffiche) => (v: string) => setP((x) => ({ ...x, [cle]: v }));
  const erreurs = {
    civilite: estCivilite(p.civilite) ? null : 'Choisissez votre civilité.',
    prenom: erreurNom(p.prenom, 'Le prénom'),
    nom: erreurNom(p.nom, 'Le nom'),
    telephone: validatePhone(p.telephone),
  };
  // Un pays enregistré hors de la liste reste proposé tel quel.
  const paysHorsListe = p.pays && ![...PAYS_AFRIQUE_OUEST, ...AUTRES_PAYS].some((x) => x.nom === p.pays) && p.pays !== PAYS_AUTRE;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoye(true);
    const premiere = Object.values(erreurs).find(Boolean);
    if (premiere) {
      setReponse({ ok: false, message: premiere });
      return;
    }
    setEnCours(true);
    setReponse(null);
    const r = await enregistrer(p);
    setEnCours(false);
    if (r.ok) fermer(r);
    else setReponse(r);
  }

  return (
    <form onSubmit={envoyer} noValidate>
      <fieldset>
        <legend className={ETIQUETTE}>Civilité<span className="text-[#b42318]" aria-hidden="true">{NB}*</span></legend>
        <div className="flex gap-6">
          {CIVILITES.map((c) => (
            <label key={c} className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-[16px]">
              <input type="radio" name="civilite" value={c} checked={p.civilite === c} onChange={() => setP((x) => ({ ...x, civilite: c }))} className="h-[18px] w-[18px] accent-[#111]" />
              {c}
            </label>
          ))}
        </div>
        {envoye && erreurs.civilite && <p className="text-[13px] leading-[1.45] text-red-700">{erreurs.civilite}</p>}
      </fieldset>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Champ etiquette="Prénom" valeur={p.prenom} onChange={maj('prenom')} requis autoComplete="given-name" maxLength={NOM_MAX + 10} erreur={envoye ? erreurs.prenom : null} />
        <Champ etiquette="Nom" valeur={p.nom} onChange={maj('nom')} requis autoComplete="family-name" maxLength={NOM_MAX + 10} erreur={envoye ? erreurs.nom : null} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Liste etiquette="Profession" valeur={p.profession} onChange={maj('profession')}>
          <option value="">Choisir</option>
          {p.profession && !(PROFESSIONS as readonly string[]).includes(p.profession) && <option value={p.profession}>{p.profession}</option>}
          {PROFESSIONS.map((x) => <option key={x} value={x}>{x}</option>)}
        </Liste>
        <Liste etiquette="Tranche d’âge" valeur={p.trancheAge} onChange={maj('trancheAge')}>
          <option value="">Choisir</option>
          {TRANCHES_AGE.map((t) => <option key={t.valeur} value={t.valeur}>{t.libelle}</option>)}
        </Liste>
      </div>

      <p className="mb-3 mt-6 border-t border-[#ececee] pt-4 text-[13px] font-bold text-[#1a1a1a]">Imprimé sur vos factures</p>
      <div className="[&_input]:min-h-[46px] [&_input]:px-3 [&_input]:text-[16px] [&_select]:min-h-[46px] [&_select]:w-[104px] [&_select]:text-[16px] sm:[&_select]:w-[140px]">
        <PhoneField value={p.telephone} onChange={maj('telephone')} aide="Facultatif. Il sert seulement à vos factures." />
        {envoye && erreurs.telephone && <p className="mt-1.5 text-[13px] leading-[1.45] text-red-700">{erreurs.telephone}</p>}
      </div>
      <div className="mt-4">
        <Champ etiquette="Adresse" valeur={p.adresse} onChange={maj('adresse')} autoComplete="street-address" maxLength={300} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Champ etiquette="Ville" valeur={p.ville} onChange={maj('ville')} autoComplete="address-level2" maxLength={100} />
        <Liste etiquette="Pays" valeur={p.pays} onChange={maj('pays')}>
          <option value="">Choisir</option>
          {paysHorsListe && <option value={p.pays}>{p.pays}</option>}
          <optgroup label={`Afrique de l${'’'}Ouest`}>
            {PAYS_AFRIQUE_OUEST.map((x) => <option key={x.iso} value={x.nom}>{x.nom}</option>)}
          </optgroup>
          <optgroup label="Autres pays">
            {AUTRES_PAYS.map((x) => <option key={x.iso} value={x.nom}>{x.nom}</option>)}
            <option value={PAYS_AUTRE}>{PAYS_AUTRE}</option>
          </optgroup>
        </Liste>
      </div>

      <Message reponse={reponse} />
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="submit" disabled={enCours} className={BOUTON}>
          {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Enregistrer
        </button>
        <button type="button" onClick={() => fermer(null)} disabled={enCours} className={BOUTON_LIGNE}>Annuler</button>
      </div>
    </form>
  );
}

// ─── Mot de passe ────────────────────────────────────────────────────────────

function ChampMotDePasse({ etiquette, valeur, onChange, autoComplete }: {
  etiquette: string;
  valeur: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className={ETIQUETTE}>{etiquette}</label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={valeur}
          onChange={(e) => onChange(e.target.value.slice(0, MOT_DE_PASSE_MAX))}
          autoComplete={autoComplete}
          className={`${CHAMP} pr-[84px]`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-1 top-1/2 min-h-[44px] -translate-y-1/2 rounded-md px-3 text-[13px] font-semibold text-[#3f4248] hover:text-[#111] focus-visible:outline-2 focus-visible:outline-[#111]"
          aria-label={visible ? `Masquer le champ ${etiquette.toLowerCase()}` : `Afficher le champ ${etiquette.toLowerCase()}`}
        >
          {visible ? 'Masquer' : 'Afficher'}
        </button>
      </div>
    </div>
  );
}

function FormulaireMotDePasse({ mode, changer, fermer, contexte }: {
  /** modifier : l'ancien est demandé ; creer : compte Google, qui n'en a pas encore. */
  mode: 'modifier' | 'creer';
  changer: ActionsCompte['changerMotDePasse'];
  fermer: (reponse: Reponse | null) => void;
  /** L'adresse et le nom, que le mot de passe ne doit pas reprendre. */
  contexte: { email: string; prenom: string; nom: string };
}) {
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [reponse, setReponse] = useState<Reponse | null>(null);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const erreur = erreurMotDePasse(nouveau, contexte);
    if (mode === 'modifier' && !actuel) return setReponse({ ok: false, message: 'Indiquez votre mot de passe actuel.' });
    if (erreur) return setReponse({ ok: false, message: erreur });
    if (nouveau !== confirmation) return setReponse({ ok: false, message: 'Les deux mots de passe ne correspondent pas.' });
    if (mode === 'modifier' && actuel === nouveau) return setReponse({ ok: false, message: 'Le nouveau mot de passe doit être différent de l’ancien.' });
    setEnCours(true);
    setReponse(null);
    const r = await changer({ actuel: mode === 'modifier' ? actuel : null, nouveau });
    setEnCours(false);
    if (r.ok) fermer(r);
    else setReponse(r);
  }

  return (
    <form onSubmit={envoyer} className="mt-4 max-w-[440px] space-y-4" noValidate>
      {mode === 'modifier' && <ChampMotDePasse etiquette="Mot de passe actuel" valeur={actuel} onChange={setActuel} autoComplete="current-password" />}
      <div>
        <ChampMotDePasse etiquette="Nouveau mot de passe" valeur={nouveau} onChange={setNouveau} autoComplete="new-password" />
        <p className="mt-1.5 text-[13px] leading-[1.45] text-[#5f636b]">{AIDE_MOT_DE_PASSE}</p>
      </div>
      <ChampMotDePasse etiquette="Confirmer le nouveau mot de passe" valeur={confirmation} onChange={setConfirmation} autoComplete="new-password" />
      <Message reponse={reponse} />
      {/* Seule la création d'un premier mot de passe (compte Google) demande une
          reconnexion : avec Google, comme plus bas. /connexion renvoie aussitôt
          un lecteur déjà connecté vers « next », et le lien tournait en rond
          (relecture du 24/12/2026). */}
      {reponse?.reconnexion && (
        <p className={TEXTE}><a href="/api/auth/google?next=%2Fcompte%23securite" className={LIEN}>Se reconnecter avec Google</a></p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enCours} className={BOUTON}>
          {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {mode === 'creer' ? 'Créer le mot de passe' : 'Enregistrer'}
        </button>
        <button type="button" onClick={() => fermer(null)} disabled={enCours} className={BOUTON_LIGNE}>Annuler</button>
      </div>
    </form>
  );
}

// ─── Adresse e-mail ──────────────────────────────────────────────────────────

function FormulaireEmail({ actuelle, changer, fermer }: {
  actuelle: string;
  changer: ActionsCompte['changerEmail'];
  fermer: (reponse: Reponse | null) => void;
}) {
  const idEmail = useId();
  const [nouvelle, setNouvelle] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [reponse, setReponse] = useState<Reponse | null>(null);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const adresse = nouvelle.trim();
    if (!isValidEmail(adresse)) return setReponse({ ok: false, message: 'Entrez une adresse e-mail valide.' });
    if (adresse.toLowerCase() === actuelle.toLowerCase()) return setReponse({ ok: false, message: 'C’est déjà votre adresse.' });
    if (!motDePasse) return setReponse({ ok: false, message: 'Indiquez votre mot de passe.' });
    setEnCours(true);
    setReponse(null);
    const r = await changer({ nouvelle: adresse, motDePasse });
    setEnCours(false);
    if (r.ok) fermer(r);
    else setReponse(r);
  }

  return (
    <form onSubmit={envoyer} className="mt-4 max-w-[440px] space-y-4" noValidate>
      <div>
        <label htmlFor={idEmail} className={ETIQUETTE}>Nouvelle adresse e-mail</label>
        <input id={idEmail} type="email" value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} autoComplete="email" autoCapitalize="none" spellCheck={false} className={CHAMP} />
      </div>
      <ChampMotDePasse etiquette="Votre mot de passe" valeur={motDePasse} onChange={setMotDePasse} autoComplete="current-password" />
      <p className={TEXTE}>Un mail de confirmation part vers chacune <span className="whitespace-nowrap">des deux adresses.</span></p>
      <Message reponse={reponse} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enCours} className={BOUTON}>
          {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Changer d{'’'}adresse
        </button>
        <button type="button" onClick={() => fermer(null)} disabled={enCours} className={BOUTON_LIGNE}>Annuler</button>
      </div>
    </form>
  );
}

// ─── Suppression ─────────────────────────────────────────────────────────────

function FenetreSuppression({ supprimer, fermer, avecMotDePasse }: {
  supprimer: ActionsCompte['supprimerCompte'];
  fermer: () => void;
  /** Compte avec mot de passe : on le redemande. Compte Google : une connexion récente suffit. */
  avecMotDePasse: boolean;
}) {
  const [texte, setTexte] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [reponse, setReponse] = useState<Reponse | null>(null);
  const titreId = useId();
  const champId = useId();
  const fenetreRef = useRef<HTMLDivElement>(null);

  // Focus dans le premier champ, Tab retenu dans la fenêtre, Échap qui ferme
  // (sauf pendant la suppression), focus rendu au bouton qui l'a ouverte.
  useFenetreModale(fenetreRef, true, () => { if (!enCours) fermer(); });

  async function confirmer() {
    setEnCours(true);
    setReponse(null);
    const r = await supprimer(avecMotDePasse ? motDePasse : null);
    setEnCours(false);
    if (!r.ok) setReponse(r);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => !enCours && fermer()} aria-hidden="true" />
      <div ref={fenetreRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titreId} className="relative max-h-full w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-lg bg-white p-6 shadow-xl focus:outline-hidden">
        <h2 id={titreId} className="text-[19px] font-bold tracking-[-0.012em] text-[#b42318]">Supprimer mon compte</h2>
        <p className={`${TEXTE} mt-3`}>Effacés aussitôt{NB}:</p>
        <ul className={`${TEXTE} mt-1 list-disc pl-5`}>
          <li>votre profil et vos préférences{NB};</li>
          <li>votre accès NFI+, même payé.</li>
        </ul>
        <p className={`${TEXTE} mt-1`}>Cette action est définitive.</p>
        <label htmlFor={champId} className="mb-1.5 mt-4 block text-[14px] text-[#3f4248]">
          Tapez <strong className="text-[#b42318]">SUPPRIMER</strong> pour confirmer
        </label>
        <input id={champId} value={texte} onChange={(e) => setTexte(e.target.value)} autoComplete="off" autoCapitalize="characters" className={CHAMP} />
        {avecMotDePasse && (
          <div className="mt-3">
            <ChampMotDePasse etiquette="Votre mot de passe" valeur={motDePasse} onChange={setMotDePasse} autoComplete="current-password" />
          </div>
        )}
        {reponse?.factures ? (
          <div role="alert" className="mt-3 rounded-lg border border-[#d4d4d8] bg-[#f4f4f5] px-3.5 py-3 text-[14px] leading-[1.5] text-[#111]">
            <p>Votre compte a des factures.</p>
            <p>La loi nous oblige <span className="whitespace-nowrap">à les garder dix{NB}ans.</span></p>
            <p className="mt-1.5">Pour supprimer <span className="whitespace-nowrap">votre compte, écrivez-nous{NB}:</span></p>
            <p><a href="mailto:contact@nfireport.com" className={LIEN}>contact@nfireport.com</a></p>
          </div>
        ) : (
          <>
            <Message reponse={reponse} />
            {reponse?.reconnexion && (
              <p className={`${TEXTE} mt-2`}><a href="/api/auth/google?next=%2Fcompte%23securite" className={LIEN}>Se reconnecter avec Google</a></p>
            )}
          </>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={confirmer}
            disabled={texte.trim().toUpperCase() !== 'SUPPRIMER' || (avecMotDePasse && !motDePasse) || enCours}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#b42318] px-5 text-[15px] font-semibold text-white hover:bg-[#931d14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42318] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Supprimer définitivement
          </button>
          <button type="button" onClick={fermer} disabled={enCours} className={BOUTON_LIGNE}>Annuler</button>
        </div>
      </div>
    </div>
  );
}

// ─── La page ─────────────────────────────────────────────────────────────────

export function CompteVue({ donnees, actions }: { donnees: DonneesCompte; actions: ActionsCompte }) {
  const { abonnement, profil, connexion, newsletter } = donnees;
  const [rubriqueActive, setRubriqueActive] = useState<string>('abonnement');
  const rubriqueChoisie = useRef(false);
  const [editionInfos, setEditionInfos] = useState(false);
  const [reponseInfos, setReponseInfos] = useState<Reponse | null>(null);
  const [motDePasse, setMotDePasse] = useState<'ferme' | 'ouvert'>('ferme');
  const [editionEmail, setEditionEmail] = useState(false);
  const [reponseEmail, setReponseEmail] = useState<Reponse | null>(null);
  const [reponseMotDePasse, setReponseMotDePasse] = useState<Reponse | null>(null);
  const [partout, setPartout] = useState<'repos' | 'confirmer' | 'en-cours'>('repos');
  const [reponsePartout, setReponsePartout] = useState<Reponse | null>(null);
  const [suppression, setSuppression] = useState(false);
  const [newsletterEnCours, setNewsletterEnCours] = useState(false);
  const [reponseNewsletter, setReponseNewsletter] = useState<Reponse | null>(null);
  const [etatNewsletter, setEtatNewsletter] = useState(newsletter);

  useEffect(() => { setEtatNewsletter(newsletter); }, [newsletter]);

  // Le sommaire suit la rubrique lue (ordinateur, où il reste à l'écran). Les
  // positions sont relues à chaque défilement : un IntersectionObserver ne
  // prévient qu'aux passages, et un saut (touche Début, lien du sommaire)
  // laissait la mauvaise rubrique soulignée (31/12/2026).
  useEffect(() => {
    let image = 0;
    const suivre = () => {
      image = 0;
      if (rubriqueChoisie.current) return;
      const course = document.documentElement.scrollHeight - window.innerHeight;
      const avance = course > 0 ? Math.min(1, Math.max(0, window.scrollY / course)) : 0;
      // La ligne de lecture descend avec la page : les dernières rubriques,
      // qui ne montent jamais en haut de l'écran, ont ainsi leur tour.
      const ligne = window.innerHeight * (0.25 + 0.75 * avance);
      const lue = RUBRIQUES.findLast((r) => (document.getElementById(r.id)?.getBoundingClientRect().top ?? Infinity) <= ligne);
      setRubriqueActive((lue ?? RUBRIQUES[0]).id);
    };
    const demander = () => { image ||= requestAnimationFrame(suivre); };
    // Après un clic dans le sommaire, la rubrique choisie reste soulignée
    // jusqu'au prochain geste du lecteur.
    const liberer = () => { rubriqueChoisie.current = false; };
    const gestes = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    window.addEventListener('scroll', demander, { passive: true });
    window.addEventListener('resize', demander);
    gestes.forEach((g) => window.addEventListener(g, liberer, { passive: true, capture: true }));
    demander();
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('scroll', demander);
      window.removeEventListener('resize', demander);
      gestes.forEach((g) => window.removeEventListener(g, liberer, { capture: true }));
    };
  }, []);

  // Sans session de récupération, un nouveau mot de passe demande toujours
  // l'actuel : l'ancien mode « ?reset=true » le contournait (23/12/2026). Le
  // lien « mot de passe oublié » mène à /connexion/nouveau-mot-de-passe.
  const modeMotDePasse: 'modifier' | 'creer' = connexion && !connexion.motDePasse ? 'creer' : 'modifier';

  async function basculerNewsletter() {
    if (!etatNewsletter || newsletterEnCours) return;
    setNewsletterEnCours(true);
    setReponseNewsletter(null);
    const voulu = !etatNewsletter.recoit;
    const r = await actions.changerNewsletter(voulu);
    setNewsletterEnCours(false);
    if (r.etat) setEtatNewsletter(r.etat);
    if (!r.ok) setReponseNewsletter(r);
    else if (r.etat && voulu && !r.etat.recoit) {
      setReponseNewsletter({ ok: false, message: 'L’envoi vers cette adresse ne peut pas être rétabli d’ici. Écrivez-nous à contact@nfireport.com.' });
    }
  }

  async function seDeconnecterPartout() {
    setPartout('en-cours');
    const r = await actions.deconnexionPartout();
    if (!r.ok) { setPartout('repos'); setReponsePartout(r); }
  }

  return (
    <div className="min-h-screen bg-[#f2f2f3]">
      {/* Bandeau : la salutation, en deux tons comme les titres du site. Centrée sur téléphone et
          tablette, où les rubriques passent dessous (27/12/2026) ; à gauche sur ordinateur, alignée
          sur la colonne des rubriques. */}
      <section className="bg-[#111] text-white">
        <div className="mx-auto max-w-[1200px] px-5 pb-[30px] pt-[26px] text-center lg:px-8 lg:pb-[46px] lg:pt-11 lg:text-left">
          <p className="text-[13px] font-semibold text-[#a9adb4]">Mon compte</p>
          <h1 className="mt-2.5 break-words text-[30px] font-extrabold leading-[1.08] tracking-[-0.035em] lg:text-[44px]">
            {donnees.salutation} <span data-deux-tons className="whitespace-nowrap max-[319px]:whitespace-normal text-[#7d8189]">voici votre{NB}compte.</span>
          </h1>
          <p className="mt-3.5 text-[14px] leading-[1.5] text-[#a9adb4]"><AdresseMail adresse={donnees.email} /></p>
          {donnees.compteCreeLe && (
            <p className="text-[14px] leading-[1.5] text-[#a9adb4]">Compte créé le <span className="whitespace-nowrap">{donnees.compteCreeLe}</span></p>
          )}
        </div>
      </section>

      {donnees.avis && (
        <div className="mx-auto max-w-[1200px] px-3.5 pt-4 lg:px-8 lg:pt-8">
          <div className="lg:ml-[256px] lg:max-w-[860px]">
            <Message reponse={donnees.avis} />
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1200px] px-3.5 pb-9 pt-4 lg:grid lg:grid-cols-[200px_minmax(0,860px)] lg:items-start lg:gap-14 lg:px-8 lg:pb-14 lg:pt-8">
        <nav
          aria-label="Rubriques du compte"
          className="mb-4 grid grid-cols-2 overflow-hidden rounded-md border border-[#e4e4e7] bg-white lg:sticky lg:top-[calc(var(--header-height,64px)+24px)] lg:mb-0 lg:block lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent"
        >
          {RUBRIQUES.map((r, i) => {
            const active = rubriqueActive === r.id;
            return (
              <a
                key={r.id}
                href={`#${r.id}`}
                onClick={() => { rubriqueChoisie.current = true; setRubriqueActive(r.id); }}
                aria-current={active ? 'location' : undefined}
                className={`flex min-h-[46px] items-center justify-center px-3.5 text-[14px] text-[#111] hover:bg-[#f7f7f8] lg:justify-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#111] lg:min-h-[40px] lg:border-0 lg:pl-3.5 lg:hover:bg-transparent lg:hover:underline ${
                  i >= 2 ? 'border-t border-[#ececee]' : ''
                } ${i % 2 === 0 ? 'border-r border-[#ececee]' : ''} ${
                  active ? 'font-medium lg:font-semibold lg:shadow-[inset_2px_0_0_#111]' : 'font-medium lg:shadow-[inset_1px_0_0_#d9d9de]'
                }`}
              >
                {r.court}
              </a>
            );
          })}
          <button
            type="button"
            onClick={actions.deconnexion}
            className="flex min-h-[46px] items-center justify-center border-t border-[#ececee] px-3.5 text-center text-[14px] font-medium lg:justify-start lg:text-left text-[#5f636b] hover:text-[#111] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#111] lg:mt-4 lg:min-h-[40px] lg:border-0 lg:px-0"
          >
            Se déconnecter
          </button>
        </nav>

        <div className="min-w-0">
          <Fiche id="abonnement" titre="Accès">
            <BlocAbonnement etat={abonnement} prixMensuel={donnees.prixMensuel} />
          </Fiche>

          <Fiche id="factures" titre="Factures" pied={<>Vos factures restent ici, <span className="whitespace-nowrap">même après la fin de votre accès.</span></>}>
            <ListeFactures factures={donnees.factures} />
          </Fiche>

          <Fiche
            id="informations"
            titre="Mes informations"
            action={!editionInfos && (
              <button type="button" onClick={() => { setEditionInfos(true); setReponseInfos(null); }} className={`${LIEN} -my-1.5 min-h-11 text-[14px]`}>
                Modifier
              </button>
            )}
          >
            {editionInfos
              ? <FormulaireInformations initial={profil} enregistrer={actions.enregistrerProfil} fermer={(r) => { setEditionInfos(false); setReponseInfos(r); }} />
              : <InformationsLues profil={profil} />}
            {!editionInfos && <Message reponse={reponseInfos} />}
          </Fiche>

          <Fiche id="securite" titre="Connexion et sécurité">
            <dl>
              <Ligne
                etiquette="Adresse e-mail"
                valeur={
                  <>
                    <AdresseMail adresse={donnees.email} />
                    {connexion && !connexion.motDePasse && (
                      <span className="mt-0.5 block text-[13px] font-normal text-[#5f636b]">
                        Pour la changer, créez d{'’'}abord <span className="whitespace-nowrap">un mot de passe.</span>
                      </span>
                    )}
                  </>
                }
                action={!editionEmail && connexion?.motDePasse && (
                  <button type="button" onClick={() => { setEditionEmail(true); setReponseEmail(null); }} className={`${LIEN} -my-1.5 min-h-11 text-[14px]`}>
                    Modifier
                  </button>
                )}
              />
              <Ligne
                etiquette="Mot de passe"
                valeur={connexion === undefined
                  ? <span className="font-normal text-[#6b6f76]">…</span>
                  : connexion.motDePasse ? '••••••••••' : <span className="font-normal">Connexion avec Google</span>}
                action={motDePasse === 'ferme' && connexion !== undefined && (
                  <button
                    type="button"
                    onClick={() => { setMotDePasse('ouvert'); setReponseMotDePasse(null); }}
                    className={`${LIEN} -my-1.5 min-h-11 text-[14px]`}
                  >
                    {modeMotDePasse === 'creer' ? 'Créer' : 'Modifier'}
                  </button>
                )}
              />
            </dl>
            {editionEmail && (
              <FormulaireEmail actuelle={donnees.email} changer={actions.changerEmail} fermer={(r) => { setEditionEmail(false); setReponseEmail(r); }} />
            )}
            {!editionEmail && <Message reponse={reponseEmail} />}
            {motDePasse === 'ouvert' && (
              <>
                {modeMotDePasse === 'creer' && (
                  <p className={`${TEXTE} mt-3`}>Créez un mot de passe <span className="whitespace-nowrap">pour vous connecter aussi par e-mail.</span></p>
                )}
                <FormulaireMotDePasse
                  mode={modeMotDePasse}
                  changer={actions.changerMotDePasse}
                  fermer={(r) => { setMotDePasse('ferme'); setReponseMotDePasse(r); }}
                  contexte={{ email: donnees.email, prenom: profil.prenom, nom: profil.nom }}
                />
              </>
            )}
            {motDePasse === 'ferme' && <Message reponse={reponseMotDePasse} />}

            <div className="mt-[18px] border-t border-[#ececee] pt-4">
              <p className="text-[15px] font-semibold text-[#111]">Appareils</p>
              <p className={`${TEXTE} mt-0.5`}>Téléphone perdu ou ordinateur prêté{NB}: fermez toutes <span className="whitespace-nowrap">vos sessions d{'’'}un coup.</span></p>
              <div className="mt-3.5 flex flex-wrap gap-3">
                {partout === 'repos' ? (
                  <button type="button" onClick={() => setPartout('confirmer')} className={BOUTON_LIGNE}>Se déconnecter partout</button>
                ) : (
                  <>
                    <button type="button" onClick={seDeconnecterPartout} disabled={partout === 'en-cours'} className={BOUTON}>
                      {partout === 'en-cours' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Oui, partout
                    </button>
                    <button type="button" onClick={() => setPartout('repos')} disabled={partout === 'en-cours'} className={BOUTON_LIGNE}>Annuler</button>
                  </>
                )}
              </div>
              <Message reponse={reponsePartout} />
            </div>

            <div className="mt-[18px] border-t border-[#ececee] pt-4">
              <p className="text-[15px] font-semibold text-[#111]">Supprimer mon compte</p>
              {donnees.role === 'admin' ? (
                <>
                  <p className={`${TEXTE} mt-0.5`}>Ce compte est administrateur.</p>
                  <p className={TEXTE}>Il ne se supprime pas d{'’'}ici.</p>
                </>
              ) : (
                <>
                  <p className={`${TEXTE} mt-0.5`}>Vos données sont effacées.</p>
                  <p className={TEXTE}><span className="whitespace-nowrap">La loi impose de garder</span>{' '}<span className="whitespace-nowrap">vos factures dix{NB}ans.</span></p>
                  <button type="button" onClick={() => setSuppression(true)} className="-mb-1.5 mt-0.5 min-h-11 text-[14px] font-semibold text-[#b42318] underline decoration-1 underline-offset-[3px] hover:text-[#931d14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42318]">
                    Supprimer mon compte
                  </button>
                </>
              )}
            </div>
          </Fiche>

          <Fiche id="newsletter" titre="Newsletter">
            {etatNewsletter === undefined ? (
              <Squelette lignes={2} />
            ) : etatNewsletter === null ? (
              donnees.erreurChargement
                ? <><p className={TEXTE}>La newsletter n{'’'}a <span className="whitespace-nowrap">pas pu être chargée.</span></p><p className={TEXTE}>Rechargez la page.</p></>
                : <p className={TEXTE}>Confirmez d{'’'}abord votre adresse e-mail <span className="whitespace-nowrap">pour gérer la newsletter.</span></p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-4">
                  <p id="newsletter-libelle" className="text-[15px] font-semibold text-[#111]">Recevoir la newsletter</p>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={etatNewsletter.recoit}
                    aria-labelledby="newsletter-libelle"
                    onClick={basculerNewsletter}
                    disabled={newsletterEnCours}
                    className="relative inline-flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111] disabled:opacity-60"
                  >
                    <span className={`relative block h-7 w-[46px] rounded-full transition-colors ${etatNewsletter.recoit ? 'bg-[#111]' : 'bg-[#c9c9ce]'}`}>
                      <span className={`absolute left-0 top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${etatNewsletter.recoit ? 'translate-x-[21px]' : 'translate-x-[3px]'}`} />
                    </span>
                  </button>
                </div>
                {etatNewsletter.bloquee ? (
                  <>
                    <p className={`${TEXTE} mt-1`}>Les envois vers <span className="whitespace-nowrap">cette adresse sont arrêtés.</span></p>
                    <p className={TEXTE}><span className="whitespace-nowrap">Pour les rétablir, <Link href="/contact" className={LIEN}>écrivez-nous</Link>.</span></p>
                  </>
                ) : etatNewsletter.recoit ? (
                  <>
                    <p className={`${TEXTE} mt-1`}>Elle arrive à l{'’'}adresse du compte.</p>
                    <p className={TEXTE}>Vous pouvez l{'’'}arrêter ici.</p>
                  </>
                ) : (
                  <p className={`${TEXTE} mt-1`}>Activez-la pour la recevoir <span className="whitespace-nowrap">par e-mail.</span></p>
                )}
                {newsletterEnCours && <p className={`${TEXTE} mt-2`} role="status">Enregistrement{'…'}</p>}
                <Message reponse={reponseNewsletter} />
              </>
            )}
          </Fiche>

          <p className="mx-1 mt-1.5 text-[14px] leading-[1.5] text-[#5f636b]">Une question sur votre compte{FINE}?</p>
          <p className="mx-1 text-[14px] leading-[1.5] text-[#5f636b]">Écrivez à <a href="mailto:contact@nfireport.com" className={LIEN}>contact@nfireport.com</a></p>
        </div>
      </div>

      {suppression && (
        <FenetreSuppression
          supprimer={actions.supprimerCompte}
          fermer={() => setSuppression(false)}
          avecMotDePasse={connexion?.motDePasse !== false}
        />
      )}
    </div>
  );
}
