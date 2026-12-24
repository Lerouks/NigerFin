'use client';

import useSWR from 'swr';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import { roleDuContenu } from '@/lib/access-control';
import type { Question } from '@/lib/apprendre/quiz';
import { lireQuiz } from '@/lib/apprendre/quiz';
import { PremiumPaywall } from '@/components/PremiumPaywall';
import { CorpsCourt } from './CorpsCourt';
import { LectureNotee } from './LectureNotee';
import { QuestionLecon } from './QuestionLecon';

interface Reponse {
  corps: string;
  quiz: Question[];
}

async function charger(url: string): Promise<Reponse | null> {
  const r = await fetch(url, { credentials: 'include' });
  if (!r.ok) return null;
  const d = (await r.json()) as { corps?: unknown; quiz?: unknown };
  return typeof d.corps === 'string' ? { corps: d.corps, quiz: lireQuiz(d.quiz) } : null;
}

/**
 * Leçon réservée à NFI+. Tout le monde lit sa phrase d'entrée (rendue par le
 * serveur) ; un membre ou l'administration reçoit ensuite les trois idées et la
 * question. Les autres voient le mur des contenus réservés, le même que celui
 * des articles (version M2 choisie par le propriétaire le 07/12/2026 pour les articles,
 * les leçons et les simulateurs ; le 26/11/2026 il voulait ce mur « sobre » :
 * il est clair, sans bloc noir).
 */
export function ContenuPremium({ leconId, chemin, apercu }: { leconId: string; chemin: string; apercu: ReactNode }) {
  const { isSignedIn, isLoading, userRole, profile, profilEnEchec, session } = useAuth();
  // Le contenu ne se demande qu'avec un accès qui court (membre NFI+, ou
  // administration après le code à six chiffres), jugé comme le fait le
  // serveur. Avant le 24/12/2026, tout compte connecté le demandait : un compte
  // gratuit recevait un refus 403 par leçon réservée, une erreur rouge dans la
  // console à chaque page de cours. Profil illisible (panne) : on demande quand
  // même, le serveur tranche.
  const role = roleDuContenu(userRole, profile, session?.access_token);
  const demander = isSignedIn && (profilEnEchec || role === 'premium' || role === 'admin');
  const { data, isLoading: chargement } = useSWR<Reponse | null>(
    demander ? `/api/apprendre/lecons/${leconId}` : null,
    charger,
    { revalidateOnFocus: false },
  );

  if (data) {
    return (
      <>
        <CorpsCourt corps={data.corps} />
        <QuestionLecon questions={data.quiz} leconId={leconId} />
        {/* Le contenu est ouvert : la fin de la leçon peut la cocher « lue ». */}
        <LectureNotee leconId={leconId} />
      </>
    );
  }

  const attente = isLoading || (demander && chargement);
  return (
    <>
      {apercu && (
        <div className="relative mt-6">
          {apercu}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,#fafafa,rgb(250_250_250/0))]" aria-hidden="true" />
        </div>
      )}
      {!attente && <PremiumPaywall contenu="lecon" fond="gris" fondu={false} suite={chemin} />}
    </>
  );
}
