import type { Metadata } from 'next';
import Link from 'next/link';
import { exigerAdminPage } from '@/lib/admin-auth';
import { listIssues, type NewsletterIssueRow } from '@/lib/newsletter/issues';
import { libelleAudience, libelleStatutNumero } from '@/app/admin/lib/libelles-base';
import { CreateDraftButton } from './CreateDraftButton';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Le Relevé NFI',
  robots: { index: false },
};

/** « 23/12/2026 », à l'heure de Niamey : la page est rendue par un serveur en UTC. */
function dateDeNiamey(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { timeZone: 'Africa/Niamey' });
}

export default async function NewsletterAdminPage() {
  await exigerAdminPage();
  const issues = await listIssues();
  const drafts = issues.filter((i) => i.status === 'draft');
  const scheduled = issues.filter((i) => i.status === 'scheduled' || i.status === 'sending');
  const sent = issues.filter((i) => i.status === 'sent');

  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b border-foreground/10 bg-primary text-white">
        <div className="mx-auto max-w-5xl px-6 py-6 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">La newsletter</p>
            <h1 className="mt-1 text-2xl font-bold">Le Relevé NFI</h1>
            <p className="mt-1 text-sm text-white/70">
              Composez, prévisualisez et envoyez les numéros du Relevé NFI à vos&nbsp;abonnés.
            </p>
          </div>
          <CreateDraftButton />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10 space-y-12">
        <IssueSection title="Brouillons" empty="Aucun brouillon. Créez un nouveau numéro." issues={drafts} />
        <IssueSection title="Programmés" empty="Aucun envoi programmé." issues={scheduled} />
        <IssueSection title="Envoyés" empty="Aucun numéro envoyé." issues={sent} />
      </main>
    </div>
  );
}

function IssueSection({
  title,
  empty,
  issues,
}: {
  title: string;
  empty: string;
  issues: NewsletterIssueRow[];
}) {
  return (
    <section>
      <h2 className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-foreground/60">
        {title} <span className="font-normal text-foreground/40">({issues.length})</span>
      </h2>
      {issues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-foreground/15 bg-white/50 px-5 py-10 text-center text-sm text-foreground/55">
          {empty}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {issues.map((iss) => (
            <Link
              key={iss.id}
              href={`/admin/newsletter/${iss.id}/edit`}
              className="group block rounded-2xl border border-foreground/10 bg-white p-5 shadow-xs transition hover:border-gold hover:shadow-md"
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-gold">
                N°{String(iss.number).padStart(2, '0')} · {libelleAudience(iss.audience)} · {libelleStatutNumero(iss.status)}
              </p>
              <h3 className="mb-2 text-base font-bold leading-tight text-foreground line-clamp-2">
                {iss.subject || 'Sans sujet'}
              </h3>
              {iss.preheader ? <p className="line-clamp-2 text-sm text-foreground/70">{iss.preheader}</p> : null}
              <p className="mt-4 text-xs text-foreground/55">
                {iss.sent_at
                  ? `Envoyé le ${dateDeNiamey(iss.sent_at)}`
                  : iss.scheduled_at
                    ? `Programmé pour le ${dateDeNiamey(iss.scheduled_at)}`
                    : `Mis à jour le ${dateDeNiamey(iss.updated_at)}`}
              </p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
