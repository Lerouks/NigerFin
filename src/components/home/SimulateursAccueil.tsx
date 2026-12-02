import Link from 'next/link';
import { Banknote, BarChart3, Calculator, Percent, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import { SIMULATEURS_MENU } from '@/lib/navigation';
import { paragrapheFr } from '@/lib/typographie-fr';

const ICONES: Record<string, LucideIcon> = {
  '/simulateurs/salaire': Banknote,
  '/simulateurs/emprunt': Calculator,
  '/simulateurs/budget-familial': Wallet,
  '/simulateurs/interets-composes': TrendingUp,
  '/simulateurs/interets-simples': Percent,
  '/simulateurs/indices-economiques': BarChart3,
};

/**
 * Les simulateurs sur l'accueil (maquette D, choisie par Raouf le 02/12/2026) :
 * un encadré simple, la liste du menu dans son ordre, sans partage entre
 * gratuit et Premium tant que l'offre n'est pas décidée (étape 6 du plan).
 */
export function SimulateursAccueil() {
  return (
    <div className="rounded-xl border border-black/8 bg-white p-6">
      <h2 id="home-simulateurs-heading" className="text-[20px] font-bold text-foreground">
        Simulateurs
      </h2>
      <p className="mt-1.5 text-[15px] leading-normal text-gray-600">
        {paragrapheFr('Calculez un salaire, un emprunt, un budget ou les intérêts d’une épargne, en francs CFA.')}
      </p>
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-4 lg:grid-cols-3">
        {SIMULATEURS_MENU.map((s) => {
          const Icone = ICONES[s.href] ?? Calculator;
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                className="flex items-center gap-2.5 whitespace-nowrap py-[11px] text-[15px] font-medium text-foreground underline-offset-4 hover:underline"
              >
                <Icone aria-hidden="true" className="size-5 shrink-0 text-gray-500" strokeWidth={1.75} />
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
