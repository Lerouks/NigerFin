'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Banknote, ChevronDown } from 'lucide-react';
import { PdfDownloadButton } from '@/components/PdfDownloadButton';
import { ChampNombre, ChampUnite } from './ChampNombre';
import { EmptyState } from './EmptyState';
import { pourcentFr, tauxSaisiFr } from './format';
import { paragrapheFr } from '@/lib/typographie-fr';
import { ReglageLignes } from '@/components/article/ReglageLignes';
import { BlocResultat, MiseEnPageSimulateur, Montant } from './MiseEnPageSimulateur';
import { lettreSalaire } from '@/components/pdf/lettre';

/* ─── ITS brackets (Art. 150 nouveau, Ord. N°2025-44) ─── */
const ITS_BRACKETS = [
  { min: 0,       max: 25000,    rate: 0.01 },
  { min: 25001,   max: 50000,    rate: 0.02 },
  { min: 50001,   max: 100000,   rate: 0.06 },
  { min: 100001,  max: 150000,   rate: 0.13 },
  { min: 150001,  max: 300000,   rate: 0.25 },
  { min: 300001,  max: 400000,   rate: 0.30 },
  { min: 400001,  max: 700000,   rate: 0.32 },
  { min: 700001,  max: 1000000,  rate: 0.34 },
  { min: 1000001, max: Infinity, rate: 0.35 },
];

const CNSS_CEIL = 500000;
/*
 * Taux de la CNSS réglés d'office, modifiables par l'abonné (accord de Raouf du
 * 01/12/2026) : 5,25 % pour le salarié, sur lequel trois sources concordent
 * (le simulateur appliquait 3,6 %) ; 16,40 % pour l'employeur, les sources
 * donnant 15,90, 16,40 ou 16,90 %. Voir la fiche « taux CNSS à confirmer ».
 */
export const CNSS_SAL_DEFAUT = 0.0525;
export const CNSS_PAT_DEFAUT = 0.164;
/** Retenue pour la retraite admise en déduction : 6 % au plus de la rémunération principale brute (CGI 2026, art. 143 a). */
const PLAFOND_RETENUE_RETRAITE = 0.06;

export interface TauxCnss {
  salarie: number;
  employeur: number;
}
const INAM_SAL_RATE = 0.025;
const INAM_PAT_RATE = 0.075;
/* Abattement pour frais professionnels : 13 % du salaire imposable, article 143 d)
   du Code général des impôts 2026 (Ordonnance 2025-22), comme l'ancien code
   (Loi 2012-37). Le simulateur appliquait 20 % jusqu'au 01/12/2026 : l'ITS était
   sous-estimé pour 300 000 FCFA brut. Corrigé avec l'accord de Raouf. */
const ABATTEMENT_RATE = 0.13;
const MAX_BRUT = 3000000;
const SHORTCUTS = [50000, 100000, 200000, 300000, 500000, 750000, 1000000, 2000000];

/* ─── Abattement charges de famille (LF 2026, Ord. N°2025-44) ─── */
const CHARGES_FAMILLE: { label: string; rate: number }[] = [
  { label: '0 charge', rate: 0 },
  { label: '1 charge', rate: 0.07 },
  { label: '2 charges', rate: 0.12 },
  { label: '3 charges', rate: 0.17 },
  { label: '4 charges', rate: 0.22 },
  { label: '5 charges', rate: 0.25 },
  { label: '6 charges', rate: 0.27 },
  { label: '7 charges', rate: 0.30 },
];

function fmt(n: number): string {
  return Math.round(n).toLocaleString('fr-FR');
}

/** Raccourcis à la française : « 50 000 », « 1 million », jamais « 50k » ni « 1M ». */
function shortLabel(n: number): string {
  if (n >= 1000000) return `${n / 1000000} million${n >= 2000000 ? 's' : ''}`;
  return fmt(n);
}

/** Retenue au franc près : un bulletin de paie porte des francs entiers. */
const auFranc = (n: number) => Math.round(n);
/** Impôt arrondi à la dizaine de francs CFA la plus proche (CGI 2026, art. 624, 5). */
const aLaDizaine = (n: number) => Math.round(n / 10) * 10;
/** Revenu net mensuel arrondi au millier de francs inférieur (CGI 2026, art. 145). */
const auMillierInferieur = (n: number) => Math.max(0, Math.floor(n / 1000) * 1000);

/**
 * ITS du barème de l'article 150 sur une base déjà arrondie au millier. Chaque
 * tranche va de son minimum à son maximum : « 0 à 25 000 » compte 25 000 FCFA,
 * « 25 001 à 50 000 » aussi (avant le 01/12/2026, la première en comptait 25 001).
 */
function computeITS(baseITS: number) {
  let remaining = baseITS;
  let total = 0;
  const details: { min: number; max: number; rate: number; taxable: number; tax: number; active: boolean }[] = [];

  for (const br of ITS_BRACKETS) {
    const width = br.max === Infinity ? Infinity : br.max - Math.max(0, br.min - 1);
    const taxable = Math.max(0, Math.min(remaining, width));
    const tax = taxable * br.rate;
    total += tax;
    remaining -= taxable;
    details.push({ ...br, taxable, tax, active: taxable > 0 });
  }
  return { total, details };
}

export function compute(
  brut: number,
  charges: number,
  taux: TauxCnss = { salarie: CNSS_SAL_DEFAUT, employeur: CNSS_PAT_DEFAUT },
) {
  const baseCNSS = Math.min(brut, CNSS_CEIL);
  const cnssSal = auFranc(baseCNSS * taux.salarie);
  const inamSal = auFranc(brut * INAM_SAL_RATE);

  /* Art. 143 a) : seule la retenue pour la retraite (la CNSS) se déduit, dans la
     limite de 6 % du brut ; l'INAM, assurance maladie, ne réduit pas la base. */
  const retenueRetraite = Math.min(cnssSal, auFranc(brut * PLAFOND_RETENUE_RETRAITE));
  const apresRetenue = brut - retenueRetraite;
  const abattement = apresRetenue * ABATTEMENT_RATE; // art. 143 d)

  /* Art. 148 et 149 : l'abattement pour charges de famille réduit le revenu
     imposable, pas l'impôt. Calcul en pour cent entiers, pour qu'aucune erreur
     d'arrondi des décimales ne fasse changer le millier (art. 145). */
  const tauxCharges = CHARGES_FAMILLE[charges]?.rate ?? 0;
  const pctFrais = 100 - Math.round(ABATTEMENT_RATE * 100);
  const pctCharges = 100 - Math.round(tauxCharges * 100);
  const revenuApresFrais = (apresRetenue * pctFrais) / 100;
  const abattementCharges = revenuApresFrais * tauxCharges;
  const baseITS = auMillierInferieur((apresRetenue * pctFrais * pctCharges) / 10000);
  const its = computeITS(baseITS);
  const itsNet = aLaDizaine(its.total);

  /* Ce que les charges de famille font gagner sur l'ITS, par rapport à zéro charge. */
  const itsSansCharges = aLaDizaine(computeITS(auMillierInferieur(revenuApresFrais)).total);
  const economieCharges = itsSansCharges - itsNet;

  const salaireNet = brut - cnssSal - inamSal - itsNet;
  const tauxEffectif = brut > 0 ? ((cnssSal + inamSal + itsNet) / brut) * 100 : 0;

  const cnssPat = auFranc(baseCNSS * taux.employeur);
  const inamPat = auFranc(brut * INAM_PAT_RATE);
  const chargesPat = cnssPat + inamPat;
  const coutTotal = brut + chargesPat;
  const surcout = brut > 0 ? (chargesPat / brut) * 100 : 0;

  const cnssVerser = cnssSal + cnssPat;
  const inamVerser = inamSal + inamPat;

  return {
    brut, baseCNSS, cnssSal, inamSal, retenueRetraite, apresRetenue, abattement,
    revenuApresFrais, abattementCharges, tauxCharges, charges, baseITS,
    its: itsNet, itsSansCharges, economieCharges, itsDetails: its.details, salaireNet, tauxEffectif,
    cnssPat, inamPat, chargesPat, coutTotal, surcout,
    cnssVerser, inamVerser,
    tauxCnssSal: taux.salarie, tauxCnssPat: taux.employeur,
  };
}

/* ─── Animated counter ─── */
function AnimVal({ value, suffix = ' FCFA' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const ref = useRef<number | null>(null);
  const prev = useRef(value);

  useEffect(() => {
    const from = prev.current;
    const to = value;
    prev.current = value;
    if (from === to) return;
    const start = performance.now();
    const dur = 350;
    const step = (now: number) => {
      const t = Math.min((now - start) / dur, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (to - from) * ease));
      if (t < 1) ref.current = requestAnimationFrame(step);
    };
    ref.current = requestAnimationFrame(step);
    return () => { if (ref.current) cancelAnimationFrame(ref.current); };
  }, [value]);

  return <>{fmt(display)}{suffix}</>;
}

/* ─── Styles ─── */
const S = {
  card: { background: '#fff', border: '1px solid rgba(0,0,0,0.06)', borderRadius: 12, padding: '24px' } as React.CSSProperties,
  cardDark: { background: '#111', borderRadius: 12, padding: '24px', color: '#fff' } as React.CSSProperties,
  label: { fontSize: 13, color: '#6b7280', marginBottom: 4, fontWeight: 400 },
  bigVal: { fontSize: 28, fontWeight: 700, lineHeight: 1.2 },
  row: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 8, fontSize: 14 } as React.CSSProperties,
  rowBg: { background: '#fafaf9' },
  rowDark: { background: '#111', color: '#fff' },
  rowLabel: { color: '#6b7280', fontSize: 13 },
  // Un montant ne se coupe jamais en deux lignes (« 10 800 F » / « CFA »).
  rowVal: { fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap' as const, flexShrink: 0 },
  sousTitre: { fontSize: 13, fontWeight: 600, color: '#374151', margin: '2px 0 2px' } as React.CSSProperties,
  sectionTitle: { fontSize: 15, fontWeight: 600, color: '#111', marginBottom: 16 },
  toggle: (active: boolean) => ({
    flex: 1, padding: '12px 16px', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600,
    cursor: 'pointer', transition: 'all 0.2s',
    background: active ? '#111' : 'transparent',
    color: active ? '#fff' : '#6b7280',
  } as React.CSSProperties),
  slider: {
    width: '100%', height: 6, borderRadius: 3, appearance: 'none' as const, background: '#e5e5e5',
    outline: 'none', cursor: 'pointer', WebkitAppearance: 'none' as const,
  } as React.CSSProperties,
  shortcut: {
    minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    padding: '0 14px', borderRadius: 6, border: '1px solid rgba(0,0,0,0.08)', background: '#fafaf9',
    fontSize: 14, cursor: 'pointer', fontWeight: 500, transition: 'all 0.15s', color: '#374151',
  } as React.CSSProperties,
  // La bordure entière, jamais « borderColor » seul : mêlée au raccourci « border »,
  // React l'effaçait au changement de choix et la case quittée perdait sa couleur.
  shortcutActive: {
    background: '#111', color: '#fff', border: '1px solid #111',
  },
  warning: {
    background: '#f5f5f4', border: '1px solid rgba(0,0,0,0.06)', borderRadius: 10, padding: '14px 18px',
    fontSize: 13, color: '#4b5563', lineHeight: 1.6,
  } as React.CSSProperties,
  contextBox: {
    background: '#f9fafb', border: '1px solid rgba(0,0,0,0.06)', borderRadius: 10, padding: '16px 20px',
    fontSize: 14, color: '#374151', lineHeight: 1.7,
  } as React.CSSProperties,
  accordion: {
    background: '#fff', border: '1px solid rgba(0,0,0,0.06)', borderRadius: 12, overflow: 'hidden',
  } as React.CSSProperties,
  accordionHead: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 52, padding: '14px 20px',
    cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#111', background: '#fff', border: 'none', width: '100%', textAlign: 'left' as const,
  } as React.CSSProperties,
  barSegment: (color: string, pct: number) => ({
    background: color, height: 14, borderRadius: 7, minWidth: pct > 0 ? 4 : 0,
    width: `${pct}%`, transition: 'width 0.4s ease',
  } as React.CSSProperties),
};

/* ─── Context phrase generators ─── */
function salaryPhrase(c: ReturnType<typeof compute>) {
  const b = fmt(c.brut);
  const n = fmt(c.salaireNet);
  const i = fmt(c.its);
  const cn = fmt(c.cnssSal);
  const inam = fmt(c.inamSal);
  const tx = pourcentFr(c.tauxEffectif, 1);
  const totalRet = fmt(c.cnssSal + c.inamSal + c.its);
  const chargesInfo = c.charges > 0
    ? ` Grâce à vos ${c.charges} charge${c.charges > 1 ? 's' : ''} de famille, votre revenu imposable baisse de ${pourcentFr(c.tauxCharges * 100, 0)} et votre ITS de ${fmt(c.economieCharges)} FCFA par mois.`
    : '';

  if (c.tauxEffectif < 10) {
    return `Avec un salaire brut de ${b} FCFA, vos prélèvements restent faibles. Vous percevez ${n} FCFA nets par mois, soit seulement ${tx} de retenues au total.${chargesInfo}`;
  } else if (c.tauxEffectif < 20) {
    return `Pour un brut de ${b} FCFA, l'État et les organismes sociaux retiennent ${totalRet} FCFA au total, dont ${i} FCFA d'ITS. Vous touchez ${n} FCFA nets chaque mois.${chargesInfo}`;
  } else if (c.tauxEffectif < 30) {
    return `Sur ${b} FCFA bruts, plus d'un quart est prélevé entre l'ITS (${i} FCFA), la CNSS (${cn} FCFA) et l'INAM (${inam} FCFA). Votre salaire net est de ${n} FCFA.${chargesInfo}`;
  }
  return `À ce niveau de salaire, les prélèvements représentent plus de 30% du brut. Sur ${b} FCFA, vous percevez ${n} FCFA nets après ${i} FCFA d'ITS, ${cn} FCFA de CNSS et ${inam} FCFA d'INAM.${chargesInfo}`;
}

function employerPhrase(c: ReturnType<typeof compute>) {
  const b = fmt(c.brut);
  const ct = fmt(c.coutTotal);
  const ch = fmt(c.chargesPat);
  const sc = pourcentFr(c.surcout, 1);
  const cnss = fmt(c.cnssVerser);
  const inam = fmt(c.inamVerser);
  const its = fmt(c.its);

  if (c.surcout < 20) {
    return `Pour un salarié à ${b} FCFA bruts, votre coût réel mensuel est de ${ct} FCFA, soit ${sc} au-dessus du salaire négocié.`;
  } else if (c.surcout <= 25) {
    return `Embaucher à ${b} FCFA bruts vous revient à ${ct} FCFA par mois une fois les charges patronales incluses. Vous versez ${cnss} FCFA à la CNSS, ${inam} FCFA à l'INAM et ${its} FCFA d'ITS à la DGI.`;
  }
  return `Les charges patronales représentent plus du quart du salaire brut. Un brut de ${b} FCFA engendre un coût total de ${ct} FCFA, soit ${ch} FCFA de charges sociales en dehors du salaire négocié.`;
}

/** Taux saisi en pour cent ; champ vide ou illisible : le taux réglé d'office ; jamais plus de 30 %. */
function lireTaux(brute: string, defaut: number): number {
  const n = Number(brute);
  if (brute.trim() === '' || !Number.isFinite(n)) return defaut;
  return Math.min(Math.max(n, 0), 30) / 100;
}

/* ─── Main component ─── */
export default function SimulateurSalaireNiger() {
  const [brut, setBrut] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [mode, setMode] = useState<'salarie' | 'employeur'>('salarie');
  const [itsOpen, setItsOpen] = useState(false);
  const [charges, setCharges] = useState(0);
  // Taux de la CNSS modifiables, en chaîne brute comme les autres champs (« 5.25 »).
  const [tauxSal, setTauxSal] = useState('5.25');
  const [tauxPat, setTauxPat] = useState('16.40');

  const setGross = (v: number) => {
    const clamped = Math.max(0, Math.min(MAX_BRUT, v));
    setBrut(clamped);
    setInputVal(clamped > 0 ? String(clamped) : '');
  };

  const taux = useMemo<TauxCnss>(
    () => ({ salarie: lireTaux(tauxSal, CNSS_SAL_DEFAUT), employeur: lireTaux(tauxPat, CNSS_PAT_DEFAUT) }),
    [tauxSal, tauxPat],
  );
  const c = useMemo(() => brut > 0 ? compute(brut, charges, taux) : null, [brut, charges, taux]);

  return (
    <MiseEnPageSimulateur
      long
      formulaire={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* ─── Input section ─── */}
      <div style={S.card}>
        <div style={S.sectionTitle}>Salaire brut mensuel</div>
        {/* L'unité dans la case, comme les autres simulateurs (présentation B, 30/11/2026). */}
        <div style={{ position: 'relative', marginBottom: 16 }}>
          <ChampNombre
            id="salaire-brut"
            valeur={inputVal}
            surChange={(raw) => {
              setInputVal(raw);
              setGross(Number(raw) || 0);
            }}
            placeholder="Ex : 300 000"
            milliers
            aria-label="Salaire brut mensuel"
            className="tabular-nums"
            style={{
              width: '100%', border: '1px solid rgba(0,0,0,0.08)', padding: '14px 64px 14px 16px', borderRadius: 10,
              fontSize: 16, background: '#fafaf9', outline: 'none', fontWeight: 500,
            }}
          />
          <span style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#6b7280', whiteSpace: 'nowrap', pointerEvents: 'none' }}>FCFA</span>
        </div>
        <input
          type="range" min={0} max={MAX_BRUT} step={5000} value={brut}
          onChange={(e) => setGross(Number(e.target.value))}
          aria-label="Salaire brut mensuel"
          aria-valuemin={0}
          aria-valuemax={MAX_BRUT}
          aria-valuenow={brut}
          aria-valuetext={`${fmt(brut)} FCFA`}
          style={S.slider}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#6b7280', marginTop: 6 }}>
          <span>0</span><span>{fmt(MAX_BRUT)} FCFA</span>
        </div>
        {/* Grille à colonnes égales, réglée sur la place du bloc (01/12/2026) :
            2 colonnes sur iPhone SE, 3 sur les autres téléphones, 4 sur ordinateur,
            8 sur iPad en portrait. En flex, les rangées finissaient à des bords
            droits différents. */}
        <div className="@container" style={{ marginTop: 16 }}>
          <div className="grid grid-cols-2 gap-2 @xs:grid-cols-3 @sm:grid-cols-4 @2xl:grid-cols-8">
            {SHORTCUTS.map((v) => (
              <button key={v} onClick={() => setGross(v)}
                style={{ ...S.shortcut, ...(brut === v ? S.shortcutActive : {}), padding: '0 6px', whiteSpace: 'nowrap' }}>
                {shortLabel(v)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Charges de famille ─── */}
      <div style={S.card}>
        <div style={S.sectionTitle}>Charges de famille</div>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 12, lineHeight: 1.5 }}>
          {/* Texte validé par Raouf le 01/12/2026 (« ok »). */}
          {paragrapheFr('Le nombre de personnes à charge fixe l’abattement, de 7\u00a0pour\u00a0cent pour une à 30\u00a0pour\u00a0cent pour sept (article\u00a0149 du Code général des impôts 2026).')}
        </p>
        {/* De 0 à 7 sur une seule ligne dès que le bloc fait 384 px (ordinateur, iPad),
            deux rangées de quatre sur téléphone ; chaque case garde 44 px au moins.
            En flex, le « 7 » tombait seul à la ligne sur ordinateur (Raouf, 01/12/2026). */}
        <div className="@container">
          <div className="grid grid-cols-4 gap-2 @sm:grid-cols-8 @sm:gap-1">
          {CHARGES_FAMILLE.map((cf, i) => (
            <button
              key={i}
              onClick={() => setCharges(i)}
              style={{
                ...S.shortcut,
                ...(charges === i ? S.shortcutActive : {}),
                padding: 0,
              }}
            >
              {i}
            </button>
          ))}
          </div>
        </div>
        {charges > 0 && (
          <div style={{ marginTop: 12, fontSize: 13, color: '#374151', background: '#f5f5f4', border: '1px solid rgba(0,0,0,0.06)', borderRadius: 8, padding: '10px 14px' }}>
            Abattement de <strong>{pourcentFr((CHARGES_FAMILLE[charges]?.rate ?? 0) * 100, 0)}</strong> sur le revenu imposable pour {charges} charge{charges > 1 ? 's' : ''} de famille.
          </div>
        )}
      </div>

      {/* ─── Taux de la CNSS, modifiables (accord de Raouf du 01/12/2026) ─── */}
      <div style={S.card}>
        <div style={S.sectionTitle}>Taux de la CNSS</div>
        <ReglageLignes>
          <p data-taux-cnss style={{ fontSize: 13, color: '#6b7280', marginBottom: 12, lineHeight: 1.5 }}>
            {paragrapheFr('Les taux sont réglés d’office à 5,25\u00a0% pour le salarié et à 16,40\u00a0% pour l’employeur. Modifiez-les si la CNSS vous applique un autre taux.')}
          </p>
        </ReglageLignes>
        <div className="grid grid-cols-2 gap-4">
          <ChampUnite id="salaire-cnss-salarie" libelle="Salarié" unite="%" valeur={tauxSal} surChange={setTauxSal} placeholder="5,25" decimales />
          <ChampUnite id="salaire-cnss-employeur" libelle="Employeur" unite="%" valeur={tauxPat} surChange={setTauxPat} placeholder="16,40" decimales />
        </div>
      </div>

      {/* ─── Toggle ─── */}
      <div style={{ ...S.card, padding: '6px', display: 'flex', gap: 4 }}>
        <button onClick={() => setMode('salarie')} style={S.toggle(mode === 'salarie')}>
          Je suis salarié
        </button>
        <button onClick={() => setMode('employeur')} style={S.toggle(mode === 'employeur')}>
          Je suis employeur
        </button>
      </div>
        </div>
      }
      vide={<EmptyState icon={Banknote} message="Saisissez un salaire brut pour lancer la simulation." />}
      resultat={
        c ? (
          mode === 'salarie' ? (
            <BlocResultat
              rappel={<>Salaire brut&nbsp;: {fmt(c.brut)}&nbsp;FCFA{c.charges > 0 ? <>, {c.charges}&nbsp;charge{c.charges > 1 ? 's' : ''} de famille</> : null}</>}
              libelle="Salaire NET perçu"
              valeur={<Montant valeur={<AnimVal value={c.salaireNet} suffix="" />} unite="FCFA" />}
              secondaires={[
                { libelle: 'ITS du mois', valeur: <Montant valeur={<AnimVal value={c.its} suffix="" />} unite="FCFA" /> },
                { libelle: 'Taux effectif de prélèvement', valeur: pourcentFr(c.tauxEffectif, 2) },
              ]}
              parts={[
                { libelle: 'Net', valeur: c.salaireNet },
                { libelle: 'ITS', valeur: c.its },
                { libelle: 'CNSS', valeur: c.cnssSal },
                { libelle: 'INAM', valeur: c.inamSal },
              ]}
            />
          ) : (
            <BlocResultat
              rappel={<>Salaire brut&nbsp;: {fmt(c.brut)}&nbsp;FCFA</>}
              libelle="Coût total employeur"
              valeur={<Montant valeur={<AnimVal value={c.coutTotal} suffix="" />} unite="FCFA" />}
              secondaires={[
                { libelle: 'Charges patronales', valeur: <Montant valeur={<AnimVal value={c.chargesPat} suffix="" />} unite="FCFA" /> },
                { libelle: 'Surcoût par rapport au brut', valeur: pourcentFr(c.surcout, 2) },
              ]}
              parts={[
                { libelle: 'Brut', valeur: c.brut },
                { libelle: 'CNSS patronal', valeur: c.cnssPat },
                { libelle: 'INAM patronal', valeur: c.inamPat },
              ]}
            />
          )
        ) : null
      }
      suite={
        c ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {mode === 'salarie' ? (
              <>
          {/* Context phrase */}
          <div style={S.contextBox}>{salaryPhrase(c)}</div>

          {/* Warning */}
          <div style={S.warning}>
            Simulation indicative basée sur le barème fiscal 2026. Les montants peuvent varier selon votre situation personnelle (primes, avantages en nature, régimes spéciaux, conventions collectives, etc.).
          </div>

          {/* Calculation table */}
          <div style={S.card}>
            <div style={S.sectionTitle}>Détail du calcul</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={S.sousTitre}>La base de l&apos;ITS</div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Salaire brut</span>
                <span style={S.rowVal}><AnimVal value={c.brut} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>-{'\u00a0'}Retenue pour la retraite (CNSS salarié)</span>
                <span style={S.rowVal}><AnimVal value={c.retenueRetraite} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>-{'\u00a0'}Abattement forfaitaire {pourcentFr(ABATTEMENT_RATE * 100, 0)} (frais professionnels présumés)</span>
                <span style={S.rowVal}><AnimVal value={c.abattement} /></span>
              </div>
              {c.charges > 0 && (
                <div style={{ ...S.row, ...S.rowBg }}>
                  <span style={S.rowLabel}>-{'\u00a0'}Abattement charges de famille ({pourcentFr(c.tauxCharges * 100, 0)} · {c.charges} charge{c.charges > 1 ? 's' : ''})</span>
                  <span style={S.rowVal}><AnimVal value={c.abattementCharges} /></span>
                </div>
              )}
              <div style={{ ...S.row, background: '#f3f4f6' }}>
                <span style={{ ...S.rowLabel, fontWeight: 600, color: '#374151' }}>={'\u00a0'}Base imposable ITS, arrondie au millier inférieur</span>
                <span style={S.rowVal}><AnimVal value={c.baseITS} /></span>
              </div>
              <div style={{ ...S.row, background: '#f3f4f6' }}>
                <span style={{ ...S.rowLabel, fontWeight: 600, color: '#374151' }}>ITS du mois (barème de l&apos;article 150)</span>
                <span style={S.rowVal}><AnimVal value={c.its} /></span>
              </div>

              <div style={{ ...S.sousTitre, marginTop: 14 }}>Du brut au net</div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Salaire brut</span>
                <span style={S.rowVal}><AnimVal value={c.brut} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>-{'\u00a0'}CNSS salarié ({tauxSaisiFr(c.tauxCnssSal * 100)} · plafonné à 500 000 FCFA)</span>
                <span style={S.rowVal}><AnimVal value={c.cnssSal} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>-{'\u00a0'}INAM salarié (2,5{'\u202f'}%)</span>
                <span style={S.rowVal}><AnimVal value={c.inamSal} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>-{'\u00a0'}ITS du mois</span>
                <span style={S.rowVal}><AnimVal value={c.its} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowDark }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>={'\u00a0'}SALAIRE NET PERÇU</span>
                <span style={{ fontSize: 18, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}><AnimVal value={c.salaireNet} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg, marginTop: 4 }}>
                <span style={S.rowLabel}>Taux effectif de prélèvement</span>
                <span style={{ ...S.rowVal, color: '#111' }}>{pourcentFr(c.tauxEffectif, 2)}</span>
              </div>
            </div>
          </div>

          {/* ITS accordion */}
          <div style={S.accordion}>
            <button onClick={() => setItsOpen(!itsOpen)} style={S.accordionHead}>
              <span>Détail ITS par tranche</span>
              <ChevronDown aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0, transition: 'transform 0.2s', transform: itsOpen ? 'rotate(180deg)' : 'rotate(0)' }} />
            </button>
            {itsOpen && (
              <div style={{ padding: '0 20px 20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {c.itsDetails.map((tr, i) => (
                    <div key={i} style={{
                      ...S.row, ...(tr.active ? S.rowBg : {}),
                      opacity: tr.active ? 1 : 0.35,
                    }}>
                      <span style={{ fontSize: 13, color: '#6b7280' }}>
                        {tr.max === Infinity
                          ? `Au-delà de ${fmt(tr.min)} FCFA`
                          : `${fmt(tr.min)} - ${fmt(tr.max)} FCFA`}
                        {' '}({pourcentFr(tr.rate * 100, 0)})
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {tr.active ? `${fmt(tr.tax)} FCFA` : '-'}
                      </span>
                    </div>
                  ))}
                  <div style={{ ...S.row, background: '#f3f4f6', marginTop: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>Total ITS</span>
                    <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>{fmt(c.its)} FCFA</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Annual projection */}
          <div style={S.card}>
            <div style={S.sectionTitle}>Projection annuelle (x 12)</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Net / an</span>
                <span style={S.rowVal}><AnimVal value={c.salaireNet * 12} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>ITS / an</span>
                <span style={S.rowVal}><AnimVal value={c.its * 12} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Cotisations / an (CNSS + INAM)</span>
                <span style={S.rowVal}><AnimVal value={(c.cnssSal + c.inamSal) * 12} /></span>
              </div>
            </div>
          </div>
              </>
            ) : (
              <>
          {/* Context phrase */}
          <div style={S.contextBox}>{employerPhrase(c)}</div>

          {/* Warning */}
          <div style={S.warning}>
            Simulation indicative basée sur le barème fiscal 2026. Les montants peuvent varier selon votre situation personnelle (primes, avantages en nature, régimes spéciaux, conventions collectives, etc.).
          </div>

          {/* Calculation table */}
          <div style={S.card}>
            <div style={S.sectionTitle}>Détail du coût employeur</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Salaire brut négocié</span>
                <span style={S.rowVal}><AnimVal value={c.brut} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>+{'\u00a0'}CNSS patronal ({tauxSaisiFr(c.tauxCnssPat * 100)} · plafonné à 500 000 FCFA)</span>
                <span style={S.rowVal}><AnimVal value={c.cnssPat} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>+{'\u00a0'}INAM patronal (7,5%)</span>
                <span style={S.rowVal}><AnimVal value={c.inamPat} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowDark }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>={'\u00a0'}COÛT TOTAL EMPLOYEUR</span>
                <span style={{ fontSize: 18, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}><AnimVal value={c.coutTotal} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg, marginTop: 4 }}>
                <span style={S.rowLabel}>Surcoût par rapport au brut</span>
                <span style={{ ...S.rowVal, color: '#111' }}>{pourcentFr(c.surcout, 2)}</span>
              </div>
            </div>
          </div>

          {/* Ventilation */}
          <div style={S.card}>
            <div style={S.sectionTitle}>Ventilation du coût total</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Net en main du salarié</span>
                <span style={S.rowVal}><AnimVal value={c.salaireNet} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Cotisations salariales (CNSS + INAM)</span>
                <span style={S.rowVal}><AnimVal value={c.cnssSal + c.inamSal} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>ITS versé à l&apos;État</span>
                <span style={S.rowVal}><AnimVal value={c.its} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Charges patronales</span>
                <span style={S.rowVal}><AnimVal value={c.chargesPat} /></span>
              </div>
            </div>
          </div>

          {/* Versements par organisme */}
          <div style={S.card}>
            <div style={S.sectionTitle}>Versements par organisme</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>CNSS ({fmt(c.cnssSal)} sal. + {fmt(c.cnssPat)} pat.)</span>
                <span style={S.rowVal}><AnimVal value={c.cnssVerser} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>INAM ({fmt(c.inamSal)} sal. + {fmt(c.inamPat)} pat.)</span>
                <span style={S.rowVal}><AnimVal value={c.inamVerser} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>DGI (ITS précompté)</span>
                <span style={S.rowVal}><AnimVal value={c.its} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowDark, marginTop: 4 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Total décaissé</span>
                <span style={{ fontSize: 18, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}><AnimVal value={c.coutTotal} /></span>
              </div>
            </div>
          </div>

          {/* Annual projection */}
          <div style={S.card}>
            <div style={S.sectionTitle}>Projection annuelle (x 12)</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Coût total / an</span>
                <span style={S.rowVal}><AnimVal value={c.coutTotal * 12} /></span>
              </div>
              <div style={{ ...S.row, ...S.rowBg }}>
                <span style={S.rowLabel}>Charges patronales / an</span>
                <span style={S.rowVal}><AnimVal value={c.chargesPat * 12} /></span>
              </div>
            </div>
          </div>
              </>
            )}
      {/* ─── PDF Download ─── */}
      {(
        <PdfDownloadButton
          hasResults={!!c}
          options={{
            title: 'Simulateur Salaire Niger',
            lettre: lettreSalaire(c, mode, compute(c.brut, 1, taux).its),
            params: [
              { label: 'Salaire brut mensuel', value: `${fmt(c.brut)} FCFA` },
              { label: 'Charges de famille', value: `${c.charges} (abattement ${pourcentFr(c.tauxCharges * 100, 0)})` },
              { label: 'Taux CNSS salarié', value: tauxSaisiFr(c.tauxCnssSal * 100) },
              { label: 'Taux CNSS employeur', value: tauxSaisiFr(c.tauxCnssPat * 100) },
              { label: 'Mode', value: mode === 'salarie' ? 'Salarié' : 'Employeur' },
            ],
            results: mode === 'salarie'
              ? [
                  { label: 'Salaire NET perçu', value: `${fmt(c.salaireNet)} FCFA` },
                  ...(c.charges > 0 ? [{ label: `Abattement charges (${pourcentFr(c.tauxCharges * 100, 0)})`, value: `- ${fmt(c.abattementCharges)} FCFA` }] : []),
                  { label: 'Base imposable ITS', value: `${fmt(c.baseITS)} FCFA` },
                  { label: 'ITS retenu', value: `${fmt(c.its)} FCFA` },
                  { label: 'CNSS salarié', value: `${fmt(c.cnssSal)} FCFA` },
                  { label: 'INAM salarié', value: `${fmt(c.inamSal)} FCFA` },
                  { label: 'Taux effectif', value: pourcentFr(c.tauxEffectif, 2) },
                  { label: 'Net annuel', value: `${fmt(c.salaireNet * 12)} FCFA` },
                  { label: 'ITS annuel', value: `${fmt(c.its * 12)} FCFA` },
                ]
              : [
                  { label: 'Coût total employeur', value: `${fmt(c.coutTotal)} FCFA` },
                  { label: 'Charges patronales', value: `${fmt(c.chargesPat)} FCFA` },
                  { label: 'CNSS patronal', value: `${fmt(c.cnssPat)} FCFA` },
                  { label: 'INAM patronal', value: `${fmt(c.inamPat)} FCFA` },
                  { label: 'Surcoût / brut', value: pourcentFr(c.surcout, 2) },
                  { label: 'Coût total annuel', value: `${fmt(c.coutTotal * 12)} FCFA` },
                ],
            table: mode === 'salarie'
              ? {
                  head: ['Tranche', 'Taux', 'Base imposable', 'Impôt'],
                  body: c.itsDetails
                    .filter((tr) => tr.active)
                    .map((tr) => [
                      tr.max === Infinity ? `Au-delà de ${fmt(tr.min)} FCFA` : `${fmt(tr.min)} - ${fmt(tr.max)} FCFA`,
                      pourcentFr(tr.rate * 100, 0),
                      `${fmt(tr.taxable)} FCFA`,
                      `${fmt(tr.tax)} FCFA`,
                    ]),
                }
              : undefined,
          }}
        />
      )}

          </div>
        ) : null
      }
    />
  );
}

/* Named export for backward compat with ToolContent */
export { SimulateurSalaireNiger as SimulateurSalaire };
