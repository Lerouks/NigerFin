'use client';

import { Turnstile } from '@/components/securite/Turnstile';
import { useState, useEffect } from 'react';
import { ChevronDown, Send } from 'lucide-react';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { regleCentre } from '@/components/page/texte-regle';
import { useToast } from '@/components/Toast';

interface ContactSection {
  heading: string;
  text: string;
  display_order: number;
}

/**
 * Coordonnées et formulaire de la page Contact (maquette A choisie par Raouf le
 * 02/12/2026) : liste à filets, champs simples, aucune carte ni icône noire.
 */
export function ContactForm() {
  const { show } = useToast();
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [jeton, setJeton] = useState<string | null>(null);
  const [tour, setTour] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [contactInfo, setContactInfo] = useState<ContactSection[]>([]);

  useEffect(() => {
    fetch('/api/legal-sections?page=contact')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setContactInfo(data);
      })
      .catch(() => {});
  }, []);

  const getInfo = (order: number, fallback: string) => {
    const section = contactInfo.find((s) => s.display_order === order);
    return section?.text || fallback;
  };

  const address = getInfo(1, 'Quartier Plateau\n8001 Niamey, Niger');
  const email = getInfo(2, 'contact@nfireport.com');
  const phone = getInfo(3, '+227 91 70 71 94');
  const hoursText = getInfo(4, 'Lundi au vendredi : 08h00 à 18h00 | Samedi : 09h00 à 13h00 | Dimanche : fermé');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, ...(jeton ? { captchaToken: jeton } : {}) }),
      });
      setTour((t) => t + 1);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const msg = data?.error || 'Une erreur est survenue. Veuillez réessayer.';
        setError(msg);
        show(msg, 'error');
        return;
      }
      setSubmitted(true);
      show('Message envoyé. Merci de nous avoir écrit.', 'success');
    } catch {
      const msg = 'Impossible de contacter le serveur. Vérifiez votre connexion.';
      setError(msg);
      show(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const H2 = 'text-[22px] lg:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#111]';
  const CHAMP = 'w-full min-h-[48px] rounded-lg border border-black/15 bg-white px-4 py-3 text-base text-[#111] placeholder:text-gray-400 focus:outline-hidden focus:border-[#111] transition-colors';
  const LIBELLE = 'block text-[14px] font-medium text-[#111] mb-1.5';
  // Courriel et téléphone : zone à toucher de 44 px de haut, on les touche pour écrire ou appeler.
  const LIEN = 'inline-flex min-h-[44px] items-center text-[#111] underline decoration-black/20 underline-offset-4 hover:decoration-black transition-colors';
  const heures = hoursText.split('|').map((ligne) => {
    const morceaux = ligne.trim().split(/\s*:\s*/);
    return { jour: morceaux[0] || '', horaire: morceaux.slice(1).join(':') || '' };
  });

  return (
    <div className="border-t border-black/8">
      {/* Tout au centre (choix de Raouf du 03/12/2026) : coordonnées puis formulaire, l'un sous
          l'autre. Les champs gardent leurs libellés à gauche, plus faciles à remplir. */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-14 md:space-y-16">
        <section aria-labelledby="contact-coordonnees" className="mx-auto max-w-[34rem] text-center">
          <h2 id="contact-coordonnees" className={H2}>Nos coordonnées</h2>
          <dl className="mt-4 border-t border-black/10">
            <div className="border-b border-black/10 py-3">
              <dt className="text-[13px] text-gray-500">Adresse</dt>
              <dd className="mt-0.5 text-[16px] leading-relaxed text-[#111] whitespace-pre-line">{address}</dd>
            </div>
            <div className="border-b border-black/10 py-3">
              <dt className="text-[13px] text-gray-500">E-mail</dt>
              <dd className="text-[16px]"><a href={`mailto:${email}`} className={LIEN}>{email}</a></dd>
            </div>
            <div className="border-b border-black/10 py-3">
              <dt className="text-[13px] text-gray-500">Téléphone</dt>
              <dd className="text-[16px]"><a href={`tel:${phone.replace(/\s/g, '')}`} className={LIEN}>{phone}</a></dd>
            </div>
            <div className="border-b border-black/10 py-3">
              <dt className="text-[13px] text-gray-500">Heures d’ouverture</dt>
              <dd className="mt-1 space-y-1 text-[15px]">
                {heures.map((h) => (
                  <span key={h.jour} className="mx-auto flex max-w-[18rem] justify-between gap-4">
                    <span className="text-gray-600">{h.jour}</span>
                    <span className="font-medium text-[#111] tabular-nums">{h.horaire}</span>
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="contact-message" className="mx-auto max-w-2xl">
          {submitted ? (
            <div className="text-center">
              <h2 id="contact-message" className={H2}>Message envoyé</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-gray-600">Merci pour votre message.</p>
              <button
                onClick={() => { setSubmitted(false); setFormData({ name: '', email: '', subject: '', message: '' }); }}
                className="mt-6 inline-flex min-h-[44px] items-center rounded-lg bg-[#111] px-6 py-3 text-[15px] font-medium text-white hover:bg-[#333] transition-colors"
              >
                Envoyer un autre message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h2 id="contact-message" className={`${H2} text-center`}>Envoyez-nous un message</h2>
              <ReglageLignes>
                {/* Texte centré : ses fins de ligne suivent les règles du centre (07/12/2026). */}
                <p
                  className="mt-3 text-center text-[15px] md:text-[16px] leading-relaxed text-gray-600"
                  data-reglage-centre=""
                  dangerouslySetInnerHTML={regleCentre('Remplissez le formulaire ci-dessous, nous vous répondrons rapidement.')}
                />
              </ReglageLignes>
              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="name" className={LIBELLE}>Nom complet</label>
                    <input id="name" type="text" required value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className={CHAMP} placeholder="Votre nom" />
                  </div>
                  <div>
                    <label htmlFor="email" className={LIBELLE}>Email</label>
                    <input id="email" type="email" required value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className={CHAMP} placeholder="votre@email.com" />
                  </div>
                </div>
                <div>
                  <label htmlFor="subject" className={LIBELLE}>Sujet</label>
                  <div className="relative">
                    <select id="subject" required value={formData.subject} onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))} className={`${CHAMP} appearance-none pr-11`}>
                      <option value="">Choisir un sujet</option>
                      <option value="general">Question générale</option>
                      <option value="partenariat">Partenariat / Publicité</option>
                      <option value="redaction">Proposition d’article</option>
                      <option value="technique">Support technique</option>
                      <option value="abonnement">Abonnement Premium</option>
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  </div>
                </div>
                <div>
                  <label htmlFor="message" className={LIBELLE}>Message</label>
                  <textarea id="message" required rows={6} value={formData.message} onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))} className={`${CHAMP} resize-none`} placeholder="Votre message…" />
                </div>
                {error && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
                )}
                <Turnstile onJeton={setJeton} tour={tour} action="contact" />
                <button type="submit" disabled={loading} className="mx-auto flex w-fit min-h-[48px] items-center gap-2 rounded-lg bg-[#111] px-6 py-3 text-[15px] font-medium text-white hover:bg-[#333] transition-colors disabled:opacity-50">
                  <Send className="w-4 h-4" aria-hidden="true" />
                  {loading ? 'Envoi…' : 'Envoyer le message'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
