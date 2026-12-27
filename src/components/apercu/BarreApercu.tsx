'use client';

import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { changerApercu, lireDepart, noterDepart, PROFILS, type Profil } from '@/lib/apercu';

/**
 * La bande noire posée sur l'en-tête quand l'administration voit le site comme
 * un lecteur (src/lib/apercu.ts) : elle dit lequel, en change et arrête
 * l'aperçu. Personne d'autre ne la voit jamais.
 */
export function BarreApercu() {
  const { apercu } = useAuth();
  const router = useRouter();
  if (!apercu) return null;

  const changer = (profil: Profil) => {
    // Un autre lecteur voit sa fenêtre à lui, plus celle demandée depuis les réglages.
    noterDepart({ ...lireDepart(), fenetre: undefined, viser: undefined, fermetures: 0 });
    changerApercu(profil);
  };
  const quitter = () => {
    const { retour, reglages } = lireDepart();
    // L'écran des réglages retrouve ce qui n'y était pas encore enregistré.
    noterDepart({ reglages });
    changerApercu(null);
    if (retour) router.push(retour);
  };

  return (
    <div className="bg-[#111] text-white">
      <div className="mx-auto flex h-11 max-w-7xl items-center gap-2 px-4 text-[14px] sm:px-6 lg:px-8">
        <span className="shrink-0 text-white/65">Aperçu</span>
        <span className="relative inline-flex h-11 min-w-0 items-center gap-1 text-[16px] font-semibold focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-white">
          <span className="truncate">{PROFILS.find((p) => p.cle === apercu)?.nom}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-white/65" aria-hidden="true" />
          {/* La liste du téléphone, invisible sur le nom : elle serait sinon aussi
              large que son choix le plus long. 16 px : l'iPhone ne zoome pas. */}
          <select
            value={apercu}
            onChange={(e) => changer(e.target.value as Profil)}
            aria-label="Voir le site comme"
            className="absolute inset-0 w-full cursor-pointer appearance-none text-[16px] text-[#111] opacity-0"
          >
            {PROFILS.map((p) => (
              <option key={p.cle} value={p.cle}>
                {p.nom}
              </option>
            ))}
          </select>
        </span>
        <span className="ml-auto hidden text-white/65 md:inline">Rien n’est envoyé.</span>
        <button
          type="button"
          onClick={quitter}
          className="-mr-2 ml-auto h-11 shrink-0 px-2 font-semibold underline underline-offset-4 md:ml-5"
        >
          Quitter
        </button>
      </div>
    </div>
  );
}
