'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Loader2, CheckCircle, XCircle, Clock, Hourglass, Download, Copy, Check, Upload } from 'lucide-react';
import { formatPrice } from '@/config/pricing';
import { dureeFormule } from '@/lib/emails/textes';
import { premierDuMois } from '@/lib/typographie-fr';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { ajouterSansDoublon, libelleDeLaSuite, pagesDeLaSuite } from '@/lib/pagination';
import { compte } from '@/app/admin/audience/utilisateurs/acces';

interface PaymentRequest {
  id: string;
  user_id: string | null;
  tier: string;
  billing_cycle: string;
  amount: number;
  payment_method: string;
  transaction_number: string;
  reference_ipay?: string | null;
  status: string;
  rejection_reason?: string | null;
  created_at: string;
  verified_at?: string | null;
  subscription_expires_at?: string | null;
  user_profiles?: { email: string; full_name: string } | null;
  /** Paiement validé dont la facture certifiée est déjà déposée (admin seulement). */
  facture_certifiee?: boolean;
}

interface ReponsePaiements {
  data?: PaymentRequest[];
  pagination?: { total?: number };
}

/** Paiements lus par page : la route plafonnait en silence à 20, sans page suivante. */
const PAR_PAGE = 50;

const ERREUR_FORMAT = "Le serveur a répondu dans un format inattendu. La liste des paiements n’a pas pu être lue.";

function listeLisible(brut: ReponsePaiements | null): { lignes: PaymentRequest[]; total: number } | null {
  if (!brut || !Array.isArray(brut.data)) return null;
  const total = typeof brut.pagination?.total === 'number' ? brut.pagination.total : brut.data.length;
  return { lignes: brut.data, total: Math.max(total, brut.data.length) };
}

const lirePage = (status: Filtre, numero: number) =>
  appelAdmin<ReponsePaiements>(`/api/payment/list?status=${status}&page=${numero}&limit=${PAR_PAGE}`);

/** Le nombre de paiements du filtre, dit en toutes lettres. */
const TOTAL_DU_FILTRE: Record<Filtre, [string, string]> = {
  pending: ['paiement en attente', 'paiements en attente'],
  abandoned: ['demande abandonnée', 'demandes abandonnées'],
  verified: ['paiement validé', 'paiements validés'],
  rejected: ['paiement rejeté', 'paiements rejetés'],
};

interface VenteACertifier {
  demandeId: string;
  reference: string;
  payeLe: string | null;
  article: string;
  montantTtc: number;
  montantHt: number;
  tva: number;
  client: { nom: string; email: string | null; telephone: string | null; adresse: string | null };
}

interface PaymentsTabProps {
  onStatsRefresh: () => void;
}

type Filtre = 'pending' | 'abandoned' | 'verified' | 'rejected';

const FILTRES: { id: Filtre; libelle: string; Icone: typeof Clock }[] = [
  { id: 'pending', libelle: 'En attente', Icone: Clock },
  { id: 'abandoned', libelle: 'Abandonnés', Icone: Hourglass },
  { id: 'verified', libelle: 'Validés', Icone: CheckCircle },
  { id: 'rejected', libelle: 'Rejetés', Icone: XCircle },
];

/** « 7 décembre 2026 à 14 h 32 », à l'heure de Niamey. */
function dateEtHeure(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const jour = d.toLocaleDateString('fr-FR', { timeZone: 'Africa/Niamey', day: 'numeric', month: 'long', year: 'numeric' });
  const heure = d.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Niamey', hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  return `${premierDuMois(jour)} à ${heure}`;
}

function dateCourte(iso: string | null | undefined): string {
  if (!iso) return '-';
  return premierDuMois(new Date(iso).toLocaleDateString('fr-FR', { timeZone: 'Africa/Niamey', day: 'numeric', month: 'long', year: 'numeric' }));
}

/** Une valeur à recopier dans e-SECeF, avec son bouton « Copier ». */
function ChampACopier({ libelle, valeur }: { libelle: string; valeur: string | null }) {
  const [copie, setCopie] = useState(false);
  const copier = async () => {
    if (!valeur) return;
    try {
      await navigator.clipboard.writeText(valeur);
      setCopie(true);
      setTimeout(() => setCopie(false), 1500);
    } catch {
      // Presse-papiers refusé par le navigateur : la valeur reste lisible et sélectionnable.
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 border-b border-black/4 last:border-0">
      <div className="min-w-0">
        <p className="text-[11px] text-gray-500">{libelle}</p>
        <p className="text-[13px] text-gray-900 break-words select-all">{valeur || '-'}</p>
      </div>
      {valeur && (
        <button
          type="button"
          onClick={copier}
          className="shrink-0 inline-flex items-center gap-1 text-[12px] px-2 py-1 rounded-sm border border-black/6 bg-white hover:bg-gray-50"
          aria-label={`Copier\u00a0: ${libelle}`}
        >
          {copie ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copie ? 'Copié' : 'Copier'}
        </button>
      )}
    </div>
  );
}

/** Envoie le PDF certifié d'un paiement. Rend la phrase à afficher. */
async function deposerPdf(demandeId: string, fichier: File, remplacer: boolean): Promise<{ ok: boolean; message: string }> {
  const formulaire = new FormData();
  formulaire.set('demandeId', demandeId);
  formulaire.set('fichier', fichier);
  if (remplacer) formulaire.set('remplacer', '1');
  const resultat = await appelAdmin<{ success: boolean; mailEnvoye: boolean; remplacee: boolean }>(
    '/api/admin/factures-certifiees',
    { method: 'POST', body: formulaire, tentatives: 1 },
  );
  if (!resultat.ok) return { ok: false, message: resultat.message };
  return {
    ok: true,
    message: resultat.donnees.mailEnvoye
      ? 'Facture certifiée déposée et envoyée au lecteur.'
      : 'Facture certifiée déposée. Le mail n’est pas parti\u00a0: la tâche de nuit le renverra.',
  };
}

function CarteACertifier({ vente, onDeposee }: { vente: VenteACertifier; onDeposee: () => void }) {
  const [fichier, setFichier] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const deposer = async () => {
    if (!fichier) return;
    setEnvoi(true);
    setMessage(null);
    const resultat = await deposerPdf(vente.demandeId, fichier, false);
    setEnvoi(false);
    setMessage({ ok: resultat.ok, texte: resultat.message });
    if (resultat.ok) setTimeout(onDeposee, 1200);
  };

  return (
    <div className="bg-white rounded-xl border border-black/6 p-4 space-y-3">
      <div>
        <p className="text-[14px] font-semibold text-gray-900">{vente.article}, {formatPrice(vente.montantTtc)}</p>
        <p className="text-[12px] text-gray-500">Payé le {dateEtHeure(vente.payeLe)}</p>
      </div>
      <div>
        <ChampACopier libelle="Client" valeur={vente.client.nom || null} />
        <ChampACopier libelle="Téléphone" valeur={vente.client.telephone} />
        <ChampACopier libelle="Adresse mail" valeur={vente.client.email} />
        <ChampACopier libelle="Adresse" valeur={vente.client.adresse} />
        <ChampACopier libelle="Article" valeur={vente.article} />
        <ChampACopier libelle="Prix TTC" valeur={String(vente.montantTtc)} />
        <ChampACopier libelle="Dont TVA 19 %" valeur={String(vente.tva)} />
        <ChampACopier libelle="Prix HT" valeur={String(vente.montantHt)} />
        <ChampACopier libelle="Référence du paiement" valeur={vente.reference} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 text-[12px] px-3 py-1.5 rounded-sm border border-black/6 bg-white hover:bg-gray-50 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          {fichier ? fichier.name : 'Choisir le PDF certifié'}
          <input
            type="file"
            accept="application/pdf"
            className="sr-only"
            onChange={(e) => { setFichier(e.target.files?.[0] ?? null); setMessage(null); }}
          />
        </label>
        <button
          type="button"
          onClick={deposer}
          disabled={!fichier || envoi}
          className="text-[12px] bg-[#111] text-white px-3 py-1.5 rounded-sm disabled:opacity-40"
        >
          {envoi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Déposer et envoyer au lecteur'}
        </button>
      </div>
      {message && (
        <p className={`text-[12px] ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.texte}</p>
      )}
    </div>
  );
}

function JoursOfferts() {
  const [jours, setJours] = useState('1');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const ajouter = async () => {
    const n = Number(jours);
    if (!Number.isInteger(n) || n < 1 || n > 31) {
      setMessage({ ok: false, texte: 'Indiquez un nombre de jours entre 1 et 31.' });
      return;
    }
    const pluriel = n > 1 ? 's' : '';
    if (!window.confirm(`Ajouter ${n} jour${pluriel} à tous les accès NFI+ en cours\u202f? Cette action ne s’annule pas.`)) return;
    setEnvoi(true);
    setMessage(null);
    const resultat = await envoiAdmin<{ success: boolean; comptes: number }>('/api/admin/jours-offerts', 'POST', { jours: n });
    setEnvoi(false);
    if (!resultat.ok) {
      setMessage({ ok: false, texte: resultat.message });
      return;
    }
    const c = resultat.donnees.comptes;
    setMessage({ ok: true, texte: `${c} accès prolongé${c > 1 ? 's' : ''} de ${n} jour${pluriel}.` });
  };

  return (
    <div className="bg-white rounded-xl border border-black/6 p-4 space-y-2">
      <p className="text-[14px] font-semibold text-gray-900">Après une panne de plus de 24 heures</p>
      <p className="text-[12px] text-gray-600">
        Les jours perdus s’ajoutent d’office à tous les accès NFI+ en cours, comme le prévoient les conditions de vente.
      </p>
      <p className="text-[12px] text-gray-600">
        Au-delà de 3 jours, un membre peut préférer le remboursement de ces jours. Remboursez-le, puis retirez ces jours de son accès&nbsp;: Utilisateurs, Gérer, Retirer des jours.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={1}
          max={31}
          value={jours}
          onChange={(e) => setJours(e.target.value)}
          className="w-20 text-[13px] px-2 py-1.5 rounded-sm border border-black/10"
          aria-label="Nombre de jours à ajouter"
        />
        <button
          type="button"
          onClick={ajouter}
          disabled={envoi}
          className="text-[12px] bg-white border border-black/10 px-3 py-1.5 rounded-sm hover:bg-gray-50 disabled:opacity-50"
        >
          {envoi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Ajouter à tous les accès en cours'}
        </button>
      </div>
      {message && <p className={`text-[12px] ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.texte}</p>}
    </div>
  );
}

export function PaymentsTab({ onStatsRefresh }: PaymentsTabProps) {
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  // Lignes retirées de l'écran depuis la dernière lecture : voir pagesDeLaSuite.
  const [retirees, setRetirees] = useState(0);
  const [chargementSuite, setChargementSuite] = useState(false);
  const [erreurSuite, setErreurSuite] = useState<string | null>(null);
  const generation = useRef(0);
  const [loading, setLoading] = useState(false);
  const [processingPayment, setProcessingPayment] = useState<string | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<Filtre>('pending');
  const [error, setError] = useState('');
  const [erreurListe, setErreurListe] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [references, setReferences] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, { ok: boolean; texte: string }>>({});
  const [ventes, setVentes] = useState<VenteACertifier[] | null>(null);
  const [erreurVentes, setErreurVentes] = useState<string | null>(null);
  const remplacement = useRef<{ id: string; remplacer: boolean } | null>(null);
  const champRemplacement = useRef<HTMLInputElement>(null);

  const fetchVentes = useCallback(async () => {
    const resultat = await appelAdmin<{ ventes: VenteACertifier[] }>('/api/admin/factures-certifiees');
    if (!resultat.ok) {
      setErreurVentes(resultat.message);
      return;
    }
    setErreurVentes(null);
    setVentes(resultat.donnees.ventes ?? []);
  }, []);

  const fetchPayments = useCallback(async (status: Filtre) => {
    // Un filtre choisi pendant le chargement d'un autre : seule la dernière réponse compte.
    const appel = ++generation.current;
    setLoading(true);
    setPaymentFilter(status);
    setError('');
    setErreurListe(null);
    setErreurSuite(null);
    setHorsLigne(false);
    setMessages({});

    const resultat = await lirePage(status, 1);
    if (appel !== generation.current) return;

    if (!resultat.ok) {
      // Sans cette branche, la liste restait vide en silence et laissait croire
      // qu'aucun paiement n'existait.
      setErreurListe(resultat.message);
      setHorsLigne(resultat.horsLigne);
      setLoading(false);
      return;
    }

    const lue = listeLisible(resultat.donnees);
    if (lue) {
      setPayments(lue.lignes);
      setTotal(lue.total);
      setPage(1);
      setRetirees(0);
    } else {
      setErreurListe(ERREUR_FORMAT);
    }
    setLoading(false);
  }, []);

  const chargerLaSuite = async () => {
    const pages = pagesDeLaSuite(page, retirees, PAR_PAGE);
    if (!pages) {
      void fetchPayments(paymentFilter);
      return;
    }
    const appel = generation.current;
    setChargementSuite(true);
    setErreurSuite(null);
    const reponses = await Promise.all(pages.map((n) => lirePage(paymentFilter, n)));
    if (appel !== generation.current) {
      setChargementSuite(false);
      return;
    }
    const lues = reponses.map((r) => (r.ok ? listeLisible(r.donnees) : null));
    const echec = reponses.find((r) => !r.ok);
    if (lues.every((l) => l !== null)) {
      const nouvelles = lues.flatMap((l) => l?.lignes ?? []);
      setPayments((avant) => ajouterSansDoublon(avant, nouvelles));
      setTotal(lues[lues.length - 1]?.total ?? total);
      setPage(pages[pages.length - 1] ?? page + 1);
      setRetirees(0);
    } else {
      setErreurSuite(echec && !echec.ok ? echec.message : ERREUR_FORMAT);
    }
    setChargementSuite(false);
  };

  /**
   * Une ligne qui quitte le filtre (confirmée, rejetée) quitte l'écran et le
   * total. `appel` est la lecture en cours quand l'action a commencé : si un
   * autre filtre a été choisi entre-temps, la ligne n'est plus à l'écran.
   */
  const retirer = (id: string, appel: number) => {
    if (appel !== generation.current) return;
    setPayments((prev) => prev.filter((x) => x.id !== id));
    setTotal((t) => Math.max(0, t - 1));
    setRetirees((r) => r + 1);
  };

  useEffect(() => {
    fetchPayments('pending');
    fetchVentes();
  }, [fetchPayments, fetchVentes]);

  const noter = (id: string, ok: boolean, texte: string) => setMessages((m) => ({ ...m, [id]: { ok, texte } }));

  const interroger = async (p: PaymentRequest) => {
    const appel = generation.current;
    setProcessingPayment(p.id);
    setError('');
    const referenceIpay = references[p.id]?.trim() || undefined;
    const resultat = await envoiAdmin<{ success: boolean; statutIpay?: string; expiresAt?: string }>(
      '/api/payment/verify',
      'POST',
      { paymentRequestId: p.id, action: 'interroger', referenceIpay },
    );
    setProcessingPayment(null);

    if (!resultat.ok) {
      noter(p.id, false, resultat.message);
      return;
    }
    if (!resultat.donnees.success) {
      noter(p.id, false, `iPay répond « ${resultat.donnees.statutIpay ?? 'inconnu'} »\u00a0: le paiement n’est pas confirmé, rien n’est ouvert.`);
      return;
    }
    noter(p.id, true, `Paiement confirmé par iPay\u00a0: accès ouvert jusqu’au ${dateCourte(resultat.donnees.expiresAt)}.`);
    setTimeout(() => retirer(p.id, appel), 2500);
    onStatsRefresh();
    fetchVentes();
  };

  const rejeter = async (p: PaymentRequest) => {
    const qui = p.user_profiles?.full_name || p.user_profiles?.email || 'ce lecteur';
    if (!window.confirm(`Classer ce paiement en échec\u202f? ${qui} recevra un mail lui disant que son paiement n’a pas abouti.`)) return;
    const appel = generation.current;
    setProcessingPayment(p.id);
    setError('');
    const resultat = await envoiAdmin('/api/payment/verify', 'POST', {
      paymentRequestId: p.id,
      action: 'reject',
      rejectionReason: 'Paiement non confirmé',
    });
    setProcessingPayment(null);
    if (resultat.ok) {
      retirer(p.id, appel);
      onStatsRefresh();
    } else {
      setError(resultat.message);
    }
  };

  // « Remplacer la facture » pour un paiement qui en a déjà une, « Déposer la
  // facture certifiée » pour les autres : le premier bouton s'affichait aussi
  // sur les ventes encore « À certifier », qui n'ont aucune facture.
  const choisirPdf = (p: PaymentRequest) => {
    remplacement.current = { id: p.id, remplacer: Boolean(p.facture_certifiee) };
    champRemplacement.current?.click();
  };

  const deposerChoisi = async (fichier: File | undefined) => {
    const cible = remplacement.current;
    remplacement.current = null;
    if (champRemplacement.current) champRemplacement.current.value = '';
    if (!cible || !fichier) return;
    const question = cible.remplacer
      ? 'Remplacer la facture certifiée de ce paiement\u202f? Le nouveau PDF sera envoyé au lecteur.'
      : 'Déposer ce PDF comme facture certifiée de ce paiement\u202f? Il sera envoyé au lecteur.';
    if (!window.confirm(question)) return;
    setProcessingPayment(cible.id);
    const resultat = await deposerPdf(cible.id, fichier, cible.remplacer);
    setProcessingPayment(null);
    noter(cible.id, resultat.ok, resultat.message);
    if (resultat.ok) {
      setPayments((prev) => prev.map((x) => (x.id === cible.id ? { ...x, facture_certifiee: true } : x)));
      fetchVentes();
    }
  };

  const handleExport = () => {
    window.open('/api/admin/export?type=payments', '_blank');
  };

  const actionsVisibles = paymentFilter === 'pending' || paymentFilter === 'abandoned' || paymentFilter === 'verified';
  const suiteDesPaiements = libelleDeLaSuite(total, payments.length, PAR_PAGE);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div>
          <h2 className="text-[16px] font-bold text-gray-900">
            À certifier sur e-SECeF{ventes && ventes.length > 0 ? ` (${ventes.length})` : ''}
          </h2>
          <p className="text-[12px] text-gray-600">
            Pour chaque vente&nbsp;: faites la facture sur e-SECeF avec ces informations, téléchargez le PDF certifié, puis déposez-le ici. Le lecteur le reçoit par mail et le retrouve dans son compte.
          </p>
        </div>
        {erreurVentes && <p className="text-[13px] text-red-700">{erreurVentes}</p>}
        {ventes && ventes.length === 0 && !erreurVentes && (
          <p className="text-[13px] text-gray-500">Aucune vente n’attend sa facture certifiée.</p>
        )}
        {ventes && ventes.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {ventes.map((v) => (
              <CarteACertifier key={v.demandeId} vente={v} onDeposee={fetchVentes} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {FILTRES.map(({ id, libelle, Icone }) => (
              <button
                key={id}
                onClick={() => fetchPayments(id)}
                className={`px-4 py-2 rounded-lg text-[13px] transition-all ${
                  paymentFilter === id ? 'bg-[#111] text-white' : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Icone className="w-3.5 h-3.5 inline mr-1.5" />
                {libelle}
              </button>
            ))}
          </div>
          <button onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] bg-white border border-black/6 hover:bg-gray-50 transition-colors">
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
        </div>

        {paymentFilter === 'abandoned' && (
          <p className="text-[12px] text-gray-600">
            Demandes restées sans suite plus de 24 heures&nbsp;: le lecteur a fermé la fenêtre de paiement. Si un lecteur dit avoir payé, interrogez iPay.
          </p>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-[13px]">
            {error}
          </div>
        )}

        <input
          ref={champRemplacement}
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(e) => deposerChoisi(e.target.files?.[0])}
        />

        {!loading && !erreurListe && payments.length > 0 && (
          <p className="text-[12px] text-gray-500">{compte(total, ...TOTAL_DU_FILTRE[paymentFilter])}</p>
        )}

        <EtatListe
          chargement={loading}
          erreur={erreurListe}
          horsLigne={horsLigne}
          vide={payments.length === 0}
          texteVide={paymentFilter === 'pending' ? 'Aucun paiement en attente.' : 'Aucun paiement.'}
          onReessayer={() => fetchPayments(paymentFilter)}
        />

        {!loading && !erreurListe && payments.length > 0 && (
          <div className="bg-white rounded-xl border border-black/6 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-black/4">
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Lecteur</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Formule</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Montant</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Références</th>
                  <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Date</th>
                  {actionsVisibles && (
                    <th className="text-left text-[11px] uppercase tracking-wider text-gray-500 px-4 py-3">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const enCours = processingPayment === p.id;
                  const message = messages[p.id];
                  return (
                    <tr key={p.id} className="border-b border-black/3 last:border-0 align-top">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium">{p.user_profiles?.full_name || '-'}</p>
                        <p className="text-[12px] text-gray-500">{p.user_profiles?.email || (p.user_id ? p.user_id : 'Compte supprimé')}</p>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-gray-700">NFI+, {dureeFormule(p.billing_cycle)}</td>
                      <td className="px-4 py-3 text-sm font-medium whitespace-nowrap">{formatPrice(p.amount)}</td>
                      <td className="px-4 py-3">
                        <p className="text-[12px] font-mono text-gray-700">{p.transaction_number}</p>
                        {p.reference_ipay && <p className="text-[11px] font-mono text-gray-500">iPay&nbsp;: {p.reference_ipay}</p>}
                        {paymentFilter === 'rejected' && p.rejection_reason && (
                          <p className="text-[11px] text-gray-500">{p.rejection_reason}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-gray-500 whitespace-nowrap">
                        {dateCourte(paymentFilter === 'verified' ? p.verified_at ?? p.created_at : p.created_at)}
                      </td>
                      {actionsVisibles && (
                        <td className="px-4 py-3">
                          {paymentFilter === 'verified' ? (
                            <button
                              onClick={() => choisirPdf(p)}
                              disabled={enCours}
                              className="text-[12px] bg-white border border-black/10 px-3 py-1.5 rounded-sm hover:bg-gray-50 disabled:opacity-50 whitespace-nowrap"
                            >
                              {enCours ? <Loader2 className="w-3 h-3 animate-spin" /> : p.facture_certifiee ? 'Remplacer la facture' : 'Déposer la facture certifiée'}
                            </button>
                          ) : (
                            <div className="flex flex-col gap-2 min-w-[220px]">
                              {p.payment_method === 'ipaymoney' && !p.reference_ipay && (
                                <input
                                  type="text"
                                  value={references[p.id] ?? ''}
                                  onChange={(e) => setReferences((r) => ({ ...r, [p.id]: e.target.value }))}
                                  placeholder="Référence iPay du paiement"
                                  className="text-[12px] px-2 py-1.5 rounded-sm border border-black/10 font-mono"
                                  aria-label="Référence iPay du paiement"
                                />
                              )}
                              <div className="flex gap-2">
                                {p.payment_method === 'ipaymoney' && (
                                  <button
                                    onClick={() => interroger(p)}
                                    disabled={enCours || (!p.reference_ipay && !references[p.id]?.trim())}
                                    className="text-[12px] bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-sm hover:bg-emerald-100 transition-colors disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {enCours ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Interroger iPay'}
                                  </button>
                                )}
                                <button
                                  onClick={() => rejeter(p)}
                                  disabled={enCours}
                                  className="text-[12px] bg-red-50 text-red-700 px-3 py-1.5 rounded-sm hover:bg-red-100 transition-colors disabled:opacity-50"
                                >
                                  Rejeter
                                </button>
                              </div>
                            </div>
                          )}
                          {message && (
                            <p className={`mt-2 text-[12px] max-w-[260px] ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.texte}</p>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !erreurListe && (suiteDesPaiements || erreurSuite) && (
          <div className="flex flex-col items-center gap-2">
            {payments.length < total && (
              <p className="text-[12px] text-gray-500">{`${compte(payments.length, 'affiché', 'affichés')} sur ${compte(total, 'paiement', 'paiements')}.`}</p>
            )}
            {suiteDesPaiements && (
              <button
                type="button"
                onClick={chargerLaSuite}
                disabled={chargementSuite}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-black/10 bg-white text-[13px] font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                {chargementSuite && <Loader2 className="w-4 h-4 animate-spin" />}
                {suiteDesPaiements}
              </button>
            )}
            {erreurSuite && <p role="alert" className="text-[12px] text-red-700 text-center">{erreurSuite}</p>}
          </div>
        )}
      </section>

      <JoursOfferts />
    </div>
  );
}
