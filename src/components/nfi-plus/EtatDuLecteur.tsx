'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { dateFr } from '@/lib/compte';
import { typographieFr } from '@/lib/typographie-fr';
import { Phrases } from './elements';

/** « Déjà membre ? Se connecter », sur le fond noir de la page NFI+, sauf pour qui est déjà connecté. */
export function DejaMembre({ suite, className = '' }: { suite: string; className?: string }) {
  const { isSignedIn } = useAuth();
  if (isSignedIn) return null;
  return (
    <p className={`text-[14px] text-white/60 ${className}`}>
      {typographieFr('Déjà membre ?')}{' '}
      <Link href={`/connexion?next=${encodeURIComponent(suite)}`} className="-my-3 inline-block py-3 font-semibold text-white underline underline-offset-4">
        Se connecter
      </Link>
    </p>
  );
}

/**
 * Le membre NFI+ qui revient sur les tarifs : la date de fin de son accès, et ce
 * qu'un nouveau paiement en fait (il part de cette date, migration 00037). Sur le
 * fond noir des tarifs V3, centré sur tous les écrans.
 */
export function BandeauMembre() {
  const { userRole, profile } = useAuth();
  const [maintenant] = useState(() => Date.now());
  const fin = profile?.subscription_end ?? null;
  if (userRole !== 'premium' || !fin || new Date(fin).getTime() <= maintenant) return null;
  return (
    <div className="border-b border-white/10">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-2 px-5 py-4 text-center text-[14px] text-white/70 sm:flex-row sm:gap-6">
        <p>
          <Phrases texte={`Vous êtes membre NFI+ jusqu’au ${dateFr(fin)}. Un paiement prolonge votre accès.`} />
        </p>
        <Link href="/compte" className="-my-3 shrink-0 py-3 font-semibold text-white underline underline-offset-4">
          Mon compte
        </Link>
      </div>
    </div>
  );
}
