'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Loader2, Mail, MailOpen, CheckCircle, Trash2, ExternalLink,
  ChevronDown, ChevronUp, Download, AlertTriangle,
} from 'lucide-react';
import { appelAdmin, envoiAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';

interface ContactMessage {
  id: string;
  full_name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied';
  ip_address: string;
  created_at: string;
  updated_at: string;
}

type Filtre = '' | ContactMessage['status'];

const STATUS_CONFIG: Record<string, { label: string; icon: typeof Mail; color: string }> = {
  unread: { label: 'Non lu', icon: Mail, color: 'bg-red-100 text-red-700' },
  read: { label: 'Lu', icon: MailOpen, color: 'bg-amber-100 text-amber-700' },
  replied: { label: 'Répondu', icon: CheckCircle, color: 'bg-emerald-100 text-emerald-700' },
};

/**
 * Les comptes de chaque filtre, toujours calculés sur la liste complète.
 * Avant le 23/12/2026, la liste arrivait déjà filtrée par le serveur : avec
 * « Non lus » actif, « Tous » affichait le nombre de non lus.
 */
export function compterMessages(messages: Pick<ContactMessage, 'status'>[]) {
  return {
    total: messages.length,
    unread: messages.filter((m) => m.status === 'unread').length,
    read: messages.filter((m) => m.status === 'read').length,
    replied: messages.filter((m) => m.status === 'replied').length,
  };
}

export function filtrerMessages<T extends Pick<ContactMessage, 'status'>>(messages: T[], filtre: Filtre): T[] {
  return filtre ? messages.filter((m) => m.status === filtre) : messages;
}

/**
 * Le lien qui ouvre la messagerie de l'appareil avec une réponse préparée. Il
 * ne change pas le statut du message : rien ne garantit que la réponse parte
 * (pas de messagerie configurée, brouillon abandonné). « Marquer comme
 * répondu » se touche après l'envoi.
 */
export function lienDeReponse(msg: Pick<ContactMessage, 'email' | 'subject' | 'full_name' | 'created_at' | 'message'>): string {
  const sujet = `Re: ${msg.subject}`;
  const recu = new Date(msg.created_at).toLocaleString('fr-FR', { timeZone: 'Africa/Niamey' });
  const corps = `\n\n---\nMessage de ${msg.full_name}, reçu le ${recu}\u00a0:\n${msg.message}`;
  return `mailto:${encodeURIComponent(msg.email).replace(/%40/g, '@')}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
}

function dateCourte(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    timeZone: 'Africa/Niamey', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function MessagesManager() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<Filtre>('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [reponseOuverte, setReponseOuverte] = useState<string | null>(null);

  // La liste complète, filtrée à l'écran : les comptes restent justes quel
  // que soit le filtre, et changer de filtre ne demande rien au serveur.
  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setErreur(null);
    setHorsLigne(false);

    const resultat = await appelAdmin<ContactMessage[]>('/api/admin/messages');

    if (!resultat.ok) {
      setErreur(resultat.message);
      setHorsLigne(resultat.horsLigne);
      setLoading(false);
      return;
    }

    if (!Array.isArray(resultat.donnees)) {
      setErreur('Le serveur n’a pas renvoyé la liste des messages. Réessayez dans un instant.');
      setLoading(false);
      return;
    }

    setMessages(resultat.donnees);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const updateStatus = async (id: string, status: ContactMessage['status']) => {
    setProcessingId(id);
    setErreurAction(null);

    const resultat = await envoiAdmin('/api/admin/messages', 'PUT', { id, status });

    if (!resultat.ok) {
      setErreurAction(resultat.message);
      setProcessingId(null);
      return;
    }

    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    if (status === 'replied') setReponseOuverte(null);
    setProcessingId(null);
  };

  const deleteMessage = async (id: string) => {
    if (!confirm('Supprimer ce message définitivement\u202f?')) return;
    setProcessingId(id);
    setErreurAction(null);

    const resultat = await envoiAdmin(`/api/admin/messages?id=${id}`, 'DELETE');

    if (!resultat.ok) {
      setErreurAction(resultat.message);
      setProcessingId(null);
      return;
    }

    setMessages((prev) => prev.filter((m) => m.id !== id));
    setProcessingId(null);
  };

  const handleExpand = async (msg: ContactMessage) => {
    const isOpen = expandedId === msg.id;
    setExpandedId(isOpen ? null : msg.id);
    // Auto-mark as read when expanding an unread message
    if (!isOpen && msg.status === 'unread') {
      await updateStatus(msg.id, 'read');
    }
  };

  const handleExport = () => {
    window.open('/api/admin/export?type=messages', '_blank');
  };

  const comptes = compterMessages(messages);
  const affiches = filtrerMessages(messages, statusFilter);
  const filtres: { value: Filtre; label: string }[] = [
    { value: '', label: `Tous (${comptes.total})` },
    { value: 'unread', label: `Non lus (${comptes.unread})` },
    { value: 'read', label: `Lus (${comptes.read})` },
    { value: 'replied', label: `Répondus (${comptes.replied})` },
  ];

  return (
    <div className="space-y-4">
      {/* Filters + export */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex flex-wrap gap-2">
          {filtres.map((f) => (
            <button
              key={f.value || 'tous'}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              aria-pressed={statusFilter === f.value}
              className={`min-h-11 px-4 rounded-lg text-[13px] whitespace-nowrap transition-all ${
                statusFilter === f.value
                  ? 'bg-[#111] text-white'
                  : 'bg-white border border-black/6 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-[12px] bg-white border border-black/6 hover:bg-gray-50 transition-colors"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Excel
        </button>
      </div>

      {/* Échec d'une action (changement de statut, suppression) */}
      {erreurAction && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-[13px]"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{erreurAction}</span>
        </div>
      )}

      {/* Chargement, échec de chargement, ou boîte vraiment vide */}
      <EtatListe
        chargement={loading}
        erreur={erreur}
        horsLigne={horsLigne}
        vide={affiches.length === 0}
        texteVide={messages.length === 0 ? 'Aucun message' : 'Aucun message dans ce filtre'}
        onReessayer={fetchMessages}
      />

      {!loading && !erreur && affiches.length > 0 && (
        <div className="space-y-2">
          {affiches.map((msg) => {
            const isOpen = expandedId === msg.id;
            const config = STATUS_CONFIG[msg.status] || STATUS_CONFIG.unread!;
            const StatusIcon = config.icon;
            const isProcessing = processingId === msg.id;

            return (
              <div key={msg.id} className="bg-white rounded-xl border border-black/6 overflow-hidden">
                {/* En-tête : sur téléphone, le nom et la date, puis l'adresse
                    seule, puis le sujet. Avant le 23/12/2026, tout tenait sur
                    une ligne et l'adresse chevauchait la pastille et la date. */}
                <button
                  type="button"
                  onClick={() => handleExpand(msg)}
                  aria-expanded={isOpen}
                  className={`w-full text-left flex items-start gap-3 p-4 hover:bg-gray-50/50 transition-colors ${
                    msg.status === 'unread' ? 'bg-blue-50/30' : ''
                  }`}
                >
                  <StatusIcon
                    aria-hidden="true"
                    className={`w-4 h-4 shrink-0 mt-1 ${
                      msg.status === 'unread' ? 'text-red-500' :
                      msg.status === 'read' ? 'text-amber-500' : 'text-emerald-500'
                    }`}
                  />
                  <span className="flex-1 min-w-0 block">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={`text-[14px] min-w-0 truncate ${msg.status === 'unread' ? 'font-bold' : 'font-medium'}`}>
                        {msg.full_name}
                      </span>
                      <span className="text-[11px] text-gray-500 whitespace-nowrap shrink-0">
                        {dateCourte(msg.created_at)}
                      </span>
                    </span>
                    <span className="block text-[12px] text-gray-500 truncate min-w-0">{msg.email}</span>
                    <span className="mt-1 flex items-center gap-2 min-w-0">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${config.color}`}>
                        {config.label}
                      </span>
                      <span className="text-[13px] text-gray-600 truncate min-w-0">{msg.subject}</span>
                    </span>
                  </span>
                  {isOpen
                    ? <ChevronUp className="w-4 h-4 text-gray-500 shrink-0 mt-1" aria-hidden="true" />
                    : <ChevronDown className="w-4 h-4 text-gray-500 shrink-0 mt-1" aria-hidden="true" />}
                </button>

                {/* Expanded content */}
                {isOpen && (
                  <div className="border-t border-black/6 px-5 py-4">
                    <div className="text-[13px] text-gray-500 mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>IP&nbsp;: {msg.ip_address}</span>
                      <span>Reçu le {new Date(msg.created_at).toLocaleString('fr-FR', { timeZone: 'Africa/Niamey' })}</span>
                    </div>
                    <div className="bg-background rounded-lg p-4 mb-4 text-[14px] text-gray-700 whitespace-pre-wrap break-words leading-relaxed">
                      {msg.message}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {msg.status === 'unread' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(msg.id, 'read')}
                          disabled={isProcessing}
                          className="min-h-11 text-[12px] bg-amber-50 text-amber-700 px-3 rounded-lg hover:bg-amber-100 transition-colors disabled:opacity-50 flex items-center gap-1.5"
                        >
                          <MailOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          Marquer comme lu
                        </button>
                      )}
                      {msg.status !== 'replied' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(msg.id, 'replied')}
                          disabled={isProcessing}
                          className="min-h-11 text-[12px] bg-emerald-50 text-emerald-700 px-3 rounded-lg hover:bg-emerald-100 transition-colors disabled:opacity-50 flex items-center gap-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Marquer comme répondu
                        </button>
                      )}
                      <a
                        href={lienDeReponse(msg)}
                        onClick={() => setReponseOuverte(msg.id)}
                        className="min-h-11 text-[12px] bg-blue-50 text-blue-700 px-3 rounded-lg hover:bg-blue-100 transition-colors flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Répondre par e-mail
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteMessage(msg.id)}
                        disabled={isProcessing}
                        className="min-h-11 text-[12px] bg-red-50 text-red-700 px-3 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 flex items-center gap-1.5 ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Supprimer
                      </button>
                      {isProcessing && <Loader2 className="w-4 h-4 animate-spin text-gray-500" aria-hidden="true" />}
                    </div>
                    {reponseOuverte === msg.id && msg.status !== 'replied' && (
                      <p className="mt-3 text-[12px] text-gray-500" role="status">
                        Une fois la réponse envoyée, touchez «&#8239;Marquer comme&nbsp;répondu&#8239;».
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
