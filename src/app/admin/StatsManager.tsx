'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Eye, TrendingUp, Users, CreditCard, BarChart3,
  FileText, Calendar, ArrowUpRight,
} from 'lucide-react';
import { formatPrice } from '@/config/pricing';
import { appelAdmin } from '@/app/admin/lib/appel-admin';
import { EtatListe } from '@/app/admin/lib/EtatListe';
import { finSoudee, nombreFr, premierDuMois, typographieFr } from '@/lib/typographie-fr';

interface ViewStats {
  total: number;
  today: number;
  week: number;
  month: number;
}

interface TopArticle {
  id: string;
  title: string;
  views: number;
}

interface TopPage {
  path: string;
  views: number;
}

export interface DailyView {
  /** Jour du calendrier de Niamey, « 2026-12-23 ». */
  date: string;
  views: number;
}

interface UserStats {
  total: number;
  newThisMonth: number;
  premiumActive: number;
  conversionRate: number;
}

interface StatsData {
  views: ViewStats;
  topArticles: TopArticle[];
  topPages: TopPage[];
  dailyViews: DailyView[];
  users: UserStats;
  revenueThisMonth: number;
}

/** « 0 vue », « 1 vue », « 1 450 vues » : le pluriel français commence à deux. */
export function vues(nombre: number): string {
  return `${nombreFr(nombre)}\u00a0${nombre >= 2 ? 'vues' : 'vue'}`;
}

/** Un jour « 2026-12-23 » lu à midi UTC : aucun fuseau ne le fait changer de date. */
function jour(cle: string, mois: 'long' | 'short'): string {
  const texte = new Date(`${cle}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: mois,
    timeZone: 'UTC',
  });
  return premierDuMois(texte).replace(/ /g, '\u00a0');
}

/** « 23 décembre », « 1er décembre ». */
export const jourLong = (cle: string) => jour(cle, 'long');

/** « 23 déc. », « 1er déc. ». */
export const jourCourt = (cle: string) => jour(cle, 'short');

/** « 6,9 % » */
function pourcentage(valeur: number): string {
  return `${Number(valeur).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0%`;
}

const titre = (texte: string) => finSoudee(typographieFr(texte));

export function StatsManager() {
  const [data, setData] = useState<StatsData | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [horsLigne, setHorsLigne] = useState(false);

  const fetchStats = useCallback(async () => {
    setChargement(true);
    const resultat = await appelAdmin<StatsData>('/api/admin/views');
    if (resultat.ok) {
      setData(resultat.donnees);
      setErreur(null);
      setHorsLigne(false);
    } else {
      // Un échec ne doit jamais passer pour une absence de statistiques.
      setData(null);
      setErreur(resultat.message);
      setHorsLigne(resultat.horsLigne);
    }
    setChargement(false);
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  if (chargement || erreur || !data) {
    return (
      <EtatListe
        chargement={chargement}
        erreur={erreur}
        horsLigne={horsLigne}
        vide={!data}
        texteVide="Aucune statistique disponible pour le moment."
        onReessayer={fetchStats}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Vues */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard icon={<Eye className="w-4 h-4" />} label="Vues aujourd’hui" value={nombreFr(data.views.today)} color="text-blue-600" bg="bg-blue-50" />
        <KpiCard icon={<BarChart3 className="w-4 h-4" />} label="Vues sur 7 jours" value={nombreFr(data.views.week)} color="text-emerald-600" bg="bg-emerald-50" />
        <KpiCard icon={<Calendar className="w-4 h-4" />} label="Vues sur 30 jours" value={nombreFr(data.views.month)} color="text-purple-600" bg="bg-purple-50" />
        <KpiCard icon={<Eye className="w-4 h-4" />} label="Vues au total" value={nombreFr(data.views.total)} color="text-gray-700" bg="bg-gray-100" />
      </div>

      {/* Inscrits et membres */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard icon={<Users className="w-4 h-4" />} label="Inscrits au total" value={nombreFr(data.users.total)} color="text-blue-600" bg="bg-blue-50" />
        <KpiCard icon={<ArrowUpRight className="w-4 h-4" />} label="Inscrits ce mois" value={nombreFr(data.users.newThisMonth)} color="text-emerald-600" bg="bg-emerald-50" />
        <KpiCard icon={<CreditCard className="w-4 h-4" />} label="Membres NFI+" value={nombreFr(data.users.premiumActive)} color="text-amber-600" bg="bg-amber-50" />
        <KpiCard icon={<TrendingUp className="w-4 h-4" />} label="Inscrits en NFI+" value={pourcentage(data.users.conversionRate)} color="text-purple-600" bg="bg-purple-50" />
      </div>

      {/* Encaissé ce mois : la même définition qu'au Cockpit et dans Argent. */}
      <div className="bg-white rounded-xl border border-black/6 p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] text-gray-500 mb-1">Encaissé ce mois</p>
            <p className="text-2xl sm:text-3xl font-bold tabular-nums">{formatPrice(data.revenueThisMonth)}</p>
            <p className="text-[12px] text-gray-500 mt-1">
              {typographieFr('Paiements validés depuis le 1er du mois, frais d’iPay déduits.')}
            </p>
          </div>
          <div className="hidden sm:flex w-12 h-12 rounded-xl bg-emerald-50 items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6 text-emerald-600" />
          </div>
        </div>
      </div>

      {/* Vues par jour */}
      <div className="bg-white rounded-xl border border-black/6 p-5 sm:p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-gray-500 shrink-0" />
          {titre('Vues des 30 derniers jours')}
        </h3>
        <GraphiqueVues jours={data.dailyViews} />
      </div>

      {/* Les plus lus, les plus vues */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-black/6 p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-gray-500 shrink-0" />
            {titre('Articles les plus lus sur 30 jours')}
          </h3>
          {data.topArticles.length === 0 ? (
            <p className="text-[13px] text-gray-500 py-4 text-center">{typographieFr('Aucune vue d’article sur 30 jours.')}</p>
          ) : (
            <div className="space-y-2">
              {data.topArticles.map((article, i) => (
                <div key={article.id} className="flex items-center gap-3 py-2 border-b border-black/3 last:border-0">
                  <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[11px] font-bold text-gray-500 shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-[13px] flex-1 min-w-0 line-clamp-1">{article.title}</span>
                  <span className="text-[12px] font-medium text-gray-500 shrink-0 whitespace-nowrap">{vues(article.views)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-black/6 p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Eye className="w-4 h-4 text-gray-500 shrink-0" />
            {titre('Pages les plus vues sur 30 jours')}
          </h3>
          {data.topPages.length === 0 ? (
            <p className="text-[13px] text-gray-500 py-4 text-center">Aucune page vue sur 30 jours.</p>
          ) : (
            <div className="space-y-2">
              {data.topPages.map((page, i) => (
                <div key={page.path} className="flex items-center gap-3 py-2 border-b border-black/3 last:border-0">
                  <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[11px] font-bold text-gray-500 shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-[13px] font-mono flex-1 min-w-0 truncate">{page.path}</span>
                  <span className="text-[12px] font-medium text-gray-500 shrink-0 whitespace-nowrap">{vues(page.views)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Le graphique des vues par jour. Le chiffre d'un jour ne s'affichait qu'au
 * survol, ce qu'un iPhone ne connaît pas : chaque barre est désormais un
 * bouton, le doigt qui glisse sur le graphique passe d'un jour à l'autre, et
 * le jour choisi s'écrit au-dessus (le dernier jour par défaut). Le haut du
 * graphique porte son chiffre, écrit au-dessus de la ligne pointillée plutôt
 * que dans une colonne à gauche : sur un iPhone de 320 points, cette colonne
 * prenait aux barres la place des dates. Une date sur cinq s'écrit en
 * dessous, à plat, en 11 points.
 */
export function GraphiqueVues({ jours }: { jours: DailyView[] }) {
  const [choisi, setChoisi] = useState<string | null>(null);
  if (jours.length === 0) return null;

  const maximum = Math.max(...jours.map((j) => j.views), 0);
  const affiche = jours.find((j) => j.date === choisi) ?? jours[jours.length - 1]!;
  const colonnes = { gridTemplateColumns: `repeat(${jours.length}, minmax(0, 1fr))` };

  const choisirSousLeDoigt = (e: React.PointerEvent<HTMLDivElement>) => {
    const cadre = e.currentTarget.getBoundingClientRect();
    if (cadre.width <= 0) return;
    const rang = Math.floor(((e.clientX - cadre.left) / cadre.width) * jours.length);
    const jourSous = jours[Math.min(jours.length - 1, Math.max(0, rang))];
    if (jourSous) setChoisi(jourSous.date);
  };

  return (
    <div>
      <p className="text-[13px] text-gray-700 mb-3 tabular-nums" aria-live="polite">
        {jourLong(affiche.date)}&nbsp;: <span className="font-semibold">{vues(affiche.views)}</span>
      </p>
      {/* L'échelle : le haut du graphique vaut le jour le plus lu. */}
      <p className="text-[11px] text-gray-500 tabular-nums mb-1" aria-hidden="true">
        {vues(maximum)}
      </p>
      <div className="relative">
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-black/15" aria-hidden="true" />
        <div
          className="grid items-end gap-px sm:gap-1 h-40 border-b border-black/10"
          style={{ ...colonnes, touchAction: 'pan-y' }}
          onPointerMove={choisirSousLeDoigt}
        >
          {jours.map((j) => {
            const hauteur = maximum > 0 ? (j.views / maximum) * 100 : 0;
            const estAffiche = j.date === affiche.date;
            return (
              <button
                key={j.date}
                type="button"
                onClick={() => setChoisi(j.date)}
                onFocus={() => setChoisi(j.date)}
                aria-label={`${jourLong(j.date)}\u00a0: ${vues(j.views)}`}
                aria-pressed={estAffiche}
                className="h-full flex items-end rounded-t focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
              >
                <span
                  className={`block w-full rounded-t transition-colors ${estAffiche ? 'bg-blue-600' : 'bg-[#111]'}`}
                  style={{ height: `${Math.max(hauteur, 1.5)}%` }}
                />
              </button>
            );
          })}
        </div>
      </div>
      {/* Une date sur cinq, en partant du dernier jour, alignée à droite sous sa barre. Mêmes colonnes et mêmes écarts que les barres.
          Sous 360 px (iPhone SE), une sur dix : cinq colonnes n'y font que 37 px pour une date de 38 px (24/12/2026). */}
      <div className="grid gap-px sm:gap-1 mt-1.5 text-[11px] text-gray-500" style={colonnes} aria-hidden="true">
        {jours.map((j, i) =>
          (jours.length - 1 - i) % 5 === 0 && i >= 4 ? (
            <span
              key={j.date}
              className={`text-right whitespace-nowrap${(jours.length - 1 - i) % 10 === 0 ? '' : ' hidden min-[360px]:block'}`}
              style={{ gridColumn: `${i - 3} / span 5` }}
            >
              {jourCourt(j.date)}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

/**
 * Une carte chiffrée. L'étiquette a toute la largeur de la carte, l'icône au-
 * dessus : à côté de l'icône, sur un iPhone à deux cartes par ligne,
 * l'étiquette n'avait plus la place d'un mot et se coupait en morceaux.
 */
function KpiCard({ icon, label, value, color, bg }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
  bg: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-black/6 p-4 sm:p-5 min-w-0">
      <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center mb-3`}>
        <span className={color}>{icon}</span>
      </div>
      <p className="text-[12px] sm:text-[13px] text-gray-500 leading-snug">{label}</p>
      <p className={`mt-1 text-2xl sm:text-3xl font-bold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}
