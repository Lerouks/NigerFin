import { Document, Font, Image, Line, Page, Path, Rect, Svg, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { debutsSoudes, finSoudee, typographieFr } from '@/lib/typographie-fr';
import type { GraphiquePdf, GrillePdf, LettrePdf, LignePdf, TableauPdf } from './lettre';
import { montant, montantLisible, nombre, PROTECTION, propre } from './lettre';

/**
 * PDF des simulateurs, maquette B « La lettre » choisie par le propriétaire le 01/12/2026 :
 * page 1, bandeau noir (logo et slogan), la phrase qui dit le résultat, trois
 * chiffres, un graphique, trois points à retenir et un QR code pour refaire le
 * calcul ; page 2, le détail (données, résultats, tableau), les tableaux qui
 * refont la simulation pour d'autres réglages, la méthode et les sources ;
 * enfin, pour l'emprunt, l'échéancier complet sur ses propres pages, son
 * en-tête répété en haut de chacune. Polices du site (Inter, Playfair pour NFI
 * REPORT), servies par le site lui-même en graisses fixes (public/fonts/pdf).
 * Noir, gris et blanc.
 */

const NOIR = '#111111';
const GRIS = '#6b7280';
const GRIS_CLAIR = '#9ca3af';
const FILET = '#e4e4e7';
const TEXTE = '#3f3f46';
const TEINTES = [NOIR, '#52525b', '#a1a1aa', '#d4d4d8'];
/** Colonnes de l'emprunt : le capital remboursé en noir, les intérêts en gris au-dessus. */
const TEINTES_COLONNES = [NOIR, '#a1a1aa'];

const SLOGAN = 'La connaissance, votre meilleur capital.';
/** Fin de la page 2 ; l'avertissement qui protège NFI REPORT (PROTECTION) est en pied de chaque page. */
const EVOLUTION = 'Les taux et barèmes cités peuvent évoluer : l’organisme concerné fait foi.';

export const TITRES_PDF: Record<string, string> = {
  emprunt: 'Simulation d’emprunt',
  'interets-simples': 'Simulation d’intérêts simples',
  'interets-composes': 'Simulation d’intérêts composés',
  salaire: 'Simulation de salaire',
  'budget-familial': 'Simulation de budget familial',
};

/** Titre du tableau de la page 2, selon le simulateur. */
const TABLEAUX_PDF: Record<string, string> = {
  'interets-simples': 'Année par année',
  'interets-composes': 'Année par année',
  salaire: 'Le barème de l’ITS appliqué',
  'budget-familial': 'Poste par poste',
};

let policesDe: string | null = null;

/**
 * Polices du PDF, servies par le site (même origine, permises par la politique
 * de sécurité). `base` : l'origine du site dans le navigateur, ou le dossier
 * `public` dans les tests.
 */
export function registerPdfFonts(base = ''): void {
  if (policesDe === base) return;
  policesDe = base;
  Font.register({
    family: 'Inter',
    fonts: [
      { src: `${base}/fonts/pdf/Inter-Regular.otf`, fontWeight: 400 },
      { src: `${base}/fonts/pdf/Inter-Medium.otf`, fontWeight: 500 },
      { src: `${base}/fonts/pdf/Inter-SemiBold.otf`, fontWeight: 600 },
      { src: `${base}/fonts/pdf/Inter-Bold.otf`, fontWeight: 700 },
    ],
  });
  Font.register({
    family: 'Playfair',
    fonts: [
      { src: `${base}/fonts/pdf/PlayfairDisplay-400.ttf`, fontWeight: 400 },
      { src: `${base}/fonts/pdf/PlayfairDisplay-900.ttf`, fontWeight: 900 },
    ],
  });
  // Jamais de mot coupé par un trait d'union en fin de ligne.
  Font.registerHyphenationCallback((mot) => [mot]);
}

/** Dates et articles de loi soudés, en plus de la typographie française du site. */
function souder(s: string): string {
  return s
    .replace(/(\d{1,2}(?:er)?) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/g, '$1\u00a0$2')
    .replace(/(articles?) (\d)/g, '$1\u00a0$2');
}

const court = (s: string) => typographieFr(souder(propre(s)));
/** Caractère de travail : soude les tranches d'un nombre le temps de compter les mots. */
const TRANCHE = '\ue000';

/**
 * Texte courant : débuts et fins de phrase soudés. La fin soudée va jusqu'à
 * 44 caractères : à 32, un début de phrase déjà soudé l'empêchait de prendre
 * ses quatre mots (« pas au capital. » seul en dernière ligne). Un nombre
 * compte pour un seul mot : « 157 625 » n'en fait plus deux, et la dernière
 * ligne garde quatre vrais mots (« placement rapporterait 157 625 FCFA. »).
 */
const phrase = (s: string, longueur = 44) => {
  const texte = typographieFr(souder(propre(s))).replace(/(\d)\u202f(?=\d)/g, `$1${TRANCHE}`);
  return finSoudee(debutsSoudes(texte, 4, longueur), 4, longueur).replaceAll(TRANCHE, '\u202f');
};

/* ─── Hauteur du graphique de la page 1 ─── */

/** Chasse moyenne des caractères d'Inter, en em, mesurée sur les polices du PDF le 05/12/2026. */
function chasse(c: string, gras: boolean): number {
  if (c === ' ' || c === '\u00a0') return gras ? 0.252 : 0.281;
  if (c === '\u202f') return gras ? 0.166 : 0.182;
  if (/[0-9]/.test(c)) return gras ? 0.612 : 0.593;
  if (/[A-ZÀ-Ý]/.test(c)) return gras ? 0.693 : 0.679;
  if (/[.,;:’'%()«»!?-]/.test(c)) return gras ? 0.416 : 0.392;
  return gras ? 0.548 : 0.531;
}

/**
 * Nombre de lignes d'un texte, en simulant le retour à la ligne : coupure aux
 * seules espaces ordinaires (les insécables soudent leurs mots), 4 % de marge.
 */
function lignesDe(texte: string, largeur: number, taille: number, gras = false): number {
  const espace = chasse(' ', gras) * taille;
  let n = 1;
  let ligne = 0;
  for (const mot of texte.split(' ')) {
    const w = [...mot].reduce((s, c) => s + chasse(c, gras), 0) * taille * 1.04;
    if (ligne > 0 && ligne + espace + w > largeur) {
      n += 1;
      ligne = w;
    } else {
      ligne += (ligne > 0 ? espace : 0) + w;
    }
  }
  return n;
}

/** Chasse d'Inter Bold (700), en em, mesurée le 05/12/2026 : les caractères des chiffres clés de la page 1. */
const CHASSE_CHIFFRES: Record<string, number> = {
  '0': 0.674, '1': 0.431, '2': 0.63, '3': 0.646, '4': 0.676, '5': 0.622, '6': 0.649, '7': 0.582, '8': 0.651, '9': 0.649,
  ' ': 0.237, '\u00a0': 0.237, '\u202f': 0.157, F: 0.587, C: 0.74, A: 0.747, '%': 1.016, ',': 0.334, '\u2212': 0.679, '+': 0.679,
};

/**
 * Corps des trois chiffres clés de la page 1 : 16 points, et un peu moins pour
 * tous les trois quand le plus long ne tient pas sur une ligne (au-delà du
 * milliard de FCFA). Un montant ne se coupe donc jamais avant « FCFA ».
 */
function tailleChiffres(lettre: LettrePdf): number {
  const colonne = (595.28 - 2 * 48 - 2 * 16) / 3; // trois colonnes séparées de 16 points
  const plusLong = Math.max(...lettre.chiffres.map((c) => [...court(c.value)].reduce((s, ch) => s + (CHASSE_CHIFFRES[ch] ?? 0.6), 0)));
  return Math.min(16, Math.floor(((colonne * 0.97) / plusLong) * 10) / 10);
}

/**
 * Hauteur de la courbe ou des colonnes de la page 1 : la place que laissent la
 * phrase, les chiffres, les points à retenir et le QR code, entre 100 et 180
 * points. Une phrase de trois lignes ne pousse plus le QR code sur une page à
 * part ; une phrase courte ne laisse plus une bande vide en bas de page.
 */
function hauteurGraphique(lettre: LettrePdf, destinataire: boolean): number {
  const utile = 841.89 - 76; // le pied de page réserve 76 points
  const bandeau = 103.2;
  const haut = 26 + (destinataire ? 9 * 1.21 + 8 : 0);
  const titre = lignesDe(phrase(lettre.phrase, 30), 480, 19, true) * 19 * 1.32;
  const libelles = Math.max(...lettre.chiffres.map((c) => lignesDe(court(c.label), 155, 8.5)));
  const chiffres = 22 + 2 + 8 + libelles * 8.5 * 1.21 + 3 + tailleChiffres(lettre) * 1.2;
  const cadre = 24 + 32 + 10 * 1.21 + 10 + 9 + 8.5 * 1.21; // marges, titre et légende du graphique
  const retenir = 24 + 11 * 1.21 + 6 + lettre.retenir.reduce((s, r) => s + 5 + lignesDe(phrase(r), 485, 10) * 15, 0);
  const qr = 16 + 12 + 52; // espace minimal, filet et QR code
  const marge = 12;
  const reste = utile - bandeau - haut - titre - chiffres - cadre - retenir - qr - marge;
  return Math.max(100, Math.min(180, Math.floor(reste)));
}

export interface ToolPdfData {
  title: string;
  eyebrow?: string;
  params: LignePdf[];
  results: LignePdf[];
  table?: TableauPdf;
  recommendations?: string[];
  generatedAt: string;
  recipientCivility?: 'M.' | 'Mme' | null;
  recipientName?: string;
  /** Référence stable NFI-AAAA-NNNN, donnée par /api/tools/pdf-create. */
  reference?: string;
  /** Simulateur d'origine (emprunt, salaire…) : titre du document et QR code. */
  slug?: string;
  lettre?: LettrePdf;
  /** Adresse de l'image du QR code qui ramène au simulateur. */
  qr?: string;
}

/* ─── Graphiques ─── */

/** Plus petit nombre « rond » supérieur ou égal à n (1, 1,2, 1,5, 2, 2,5, 3, 4, 5, 6 ou 8 fois une puissance de 10). */
function arrondiHaut(n: number): number {
  if (n <= 0) return 1;
  const puissance = Math.pow(10, Math.floor(Math.log10(n)));
  const pas = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * puissance >= n - 1e-9) ?? 10;
  return pas * puissance;
}

/**
 * Graduations de l'axe vertical, en toutes lettres (« 2,5 millions », jamais
 * « 2,5 M »), et la marge de gauche qu'il leur faut.
 */
function graduations(max: number) {
  const etiquettes = [1, 0.5, 0].map((k) => ({ k, texte: montantLisible(max * k) }));
  const gauche = Math.max(38, Math.max(...etiquettes.map((e) => e.texte.length)) * 3.9 + 6);
  return { etiquettes, gauche };
}

const STYLE_AXE = { fontSize: 7, fontFamily: 'Inter', fill: GRIS };

function Courbe({ g, largeur, hauteur }: { g: Extract<GraphiquePdf, { type: 'courbe' }>; largeur: number; hauteur: number }) {
  const max = arrondiHaut(g.max);
  const { etiquettes, gauche } = graduations(max);
  const droite = 4;
  const haut = 8;
  const bas = 20;
  const n = Math.max(...g.series.map((s) => s.points.length));
  const x = (i: number) => gauche + (n > 1 ? i / (n - 1) : 0) * (largeur - gauche - droite);
  const y = (v: number) => haut + (1 - Math.min(Math.max(v, 0), max) / max) * (hauteur - haut - bas);
  const trace = (pts: number[]) => pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const premiere = g.series[0]!;
  const aire = `${trace(premiere.points)} L${x(premiere.points.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  return (
    <Svg width={largeur} height={hauteur}>
      {[0, 0.5, 1].map((k) => (
        <Line key={k} x1={gauche} x2={largeur - droite} y1={y(max * k)} y2={y(max * k)} strokeWidth={0.5} stroke={FILET} />
      ))}
      <Path d={aire} fill="#ececea" />
      {g.series.map((s) => (
        <Path
          key={s.nom}
          d={trace(s.points)}
          stroke={s.style === 'plein' ? NOIR : GRIS}
          strokeWidth={s.style === 'plein' ? 1.6 : 1.2}
          strokeDasharray={s.style === 'tirets' ? '3 2' : undefined}
          fill="none"
        />
      ))}
      {etiquettes.map((e) => (
        <Text key={e.k} x={0} y={y(max * e.k) + 2.5} style={STYLE_AXE}>{e.texte}</Text>
      ))}
      {g.axe.map((etiquette, i) => {
        const position = g.axe.length > 1 ? i / (g.axe.length - 1) : 0;
        const ancre = gauche + position * (largeur - gauche - droite);
        const decalage = i === 0 ? 0 : i === g.axe.length - 1 ? etiquette.length * 3.6 : etiquette.length * 1.8;
        return (
          <Text key={`${etiquette}-${i}`} x={ancre - decalage} y={hauteur - 5} style={STYLE_AXE}>{etiquette}</Text>
        );
      })}
    </Svg>
  );
}

/**
 * Colonnes empilées : une par mensualité (ou par année d'un long emprunt), le
 * capital remboursé en bas, les intérêts au-dessus. Toutes les colonnes d'un
 * mois ont la hauteur de la mensualité : on voit la part des intérêts fondre.
 */
function Colonnes({ g, largeur, hauteur }: { g: Extract<GraphiquePdf, { type: 'colonnes' }>; largeur: number; hauteur: number }) {
  const sommes = g.colonnes.map((c) => c.reduce((a, b) => a + b, 0));
  const max = arrondiHaut(Math.max(1, ...sommes));
  const { etiquettes, gauche } = graduations(max);
  const droite = 4;
  const haut = 8;
  const bas = 20;
  const n = Math.max(1, g.colonnes.length);
  const pas = (largeur - gauche - droite) / n;
  const epaisseur = Math.max(1, pas * (n > 40 ? 0.8 : 0.66));
  const y = (v: number) => haut + (1 - Math.min(Math.max(v, 0), max) / max) * (hauteur - haut - bas);
  return (
    <Svg width={largeur} height={hauteur}>
      {[0, 0.5, 1].map((k) => (
        <Line key={k} x1={gauche} x2={largeur - droite} y1={y(max * k)} y2={y(max * k)} strokeWidth={0.5} stroke={FILET} />
      ))}
      {g.colonnes.flatMap((parts, i) => {
        const x = gauche + i * pas + (pas - epaisseur) / 2;
        let cumul = 0;
        return parts.map((v, j) => {
          const pied = y(cumul);
          cumul += Math.max(0, v);
          return (
            <Rect key={`${i}-${j}`} x={x} y={y(cumul)} width={epaisseur} height={Math.max(0, pied - y(cumul))} fill={TEINTES_COLONNES[j % TEINTES_COLONNES.length]} />
          );
        });
      })}
      {etiquettes.map((e) => (
        <Text key={e.k} x={0} y={y(max * e.k) + 2.5} style={STYLE_AXE}>{e.texte}</Text>
      ))}
      {g.axe.map(({ colonne, texte }) => {
        const largeurTexte = texte.length * 3.6;
        const centre = gauche + (colonne + 0.5) * pas;
        const x = Math.min(Math.max(centre - largeurTexte / 2, gauche), largeur - droite - largeurTexte);
        return (
          <Text key={texte} x={x} y={hauteur - 5} style={STYLE_AXE}>{texte}</Text>
        );
      })}
    </Svg>
  );
}

function Legende({ elements }: { elements: { nom: string; couleur: string; trait?: boolean; tirets?: boolean }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 9, columnGap: 16, rowGap: 4 }}>
      {elements.map((e) => (
        <View key={e.nom} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {e.trait ? (
            <View style={{ width: 14, height: e.tirets ? 1.2 : 1.6, backgroundColor: e.couleur }} />
          ) : (
            <View style={{ width: 8, height: 8, backgroundColor: e.couleur }} />
          )}
          <Text style={{ fontSize: 8.5, color: GRIS }}>{court(e.nom)}</Text>
        </View>
      ))}
    </View>
  );
}

function Repartition({ g, largeur }: { g: Extract<GraphiquePdf, { type: 'repartition' }>; largeur: number }) {
  const total = g.total > 0 ? g.total : 1;
  let curseur = 0;
  return (
    <View>
      <Svg width={largeur} height={26}>
        {g.parts.map((p, i) => {
          const w = (Math.max(p.valeur, 0) / total) * largeur;
          const bloc = <Rect key={p.nom} x={curseur} y={0} width={Math.max(w - 1.5, 0.5)} height={26} fill={TEINTES[i % TEINTES.length]} />;
          curseur += w;
          return bloc;
        })}
      </Svg>
      <Legende elements={g.parts.map((p, i) => ({ nom: `${p.nom} ${montant(p.valeur)} FCFA`, couleur: TEINTES[i % TEINTES.length]! }))} />
    </View>
  );
}

function Postes({ g, largeur }: { g: Extract<GraphiquePdf, { type: 'postes' }>; largeur: number }) {
  const nom = 96;
  const valeur = 40;
  const piste = largeur - nom - valeur - 12;
  const echelle = Math.max(60, ...g.postes.map((p) => p.part + 5));
  const w = (v: number) => (Math.max(0, Math.min(v, echelle)) / echelle) * piste;
  return (
    <View>
      {g.postes.map((p) => (
        <View key={p.nom} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 7 }}>
          <Text style={{ width: nom, fontSize: 8.5, color: TEXTE }}>{court(p.nom)}</Text>
          <Svg width={piste} height={12}>
            <Rect x={0} y={5} width={piste} height={2} fill={FILET} />
            <Rect x={w(p.min)} y={1} width={Math.max(w(p.max) - w(p.min), 1)} height={10} fill="#e4e4e7" />
            <Rect x={0} y={3} width={Math.max(w(p.part), 1)} height={6} fill={NOIR} />
          </Svg>
          <Text style={{ width: valeur, fontSize: 8.5, fontWeight: 600, textAlign: 'right', marginLeft: 12 }}>{`${nombre(p.part, 0)} %`}</Text>
        </View>
      ))}
      <Legende
        elements={[
          { nom: 'Part du revenu', couleur: NOIR },
          { nom: 'Fourchette de repère', couleur: '#e4e4e7' },
        ]}
      />
    </View>
  );
}

function Graphique({ g, hauteur = 156 }: { g: GraphiquePdf; hauteur?: number }) {
  const largeur = 467;
  let corps: ReactNode;
  if (g.type === 'courbe') {
    corps = (
      <View>
        <Courbe g={g} largeur={largeur} hauteur={hauteur} />
        <Legende
          elements={g.series.map((s) => ({ nom: s.nom, couleur: s.style === 'plein' ? NOIR : GRIS, trait: true, tirets: s.style === 'tirets' }))}
        />
      </View>
    );
  } else if (g.type === 'colonnes') {
    corps = (
      <View>
        <Colonnes g={g} largeur={largeur} hauteur={hauteur} />
        <Legende elements={g.parts.map((nom, j) => ({ nom, couleur: TEINTES_COLONNES[j % TEINTES_COLONNES.length]! }))} />
      </View>
    );
  } else if (g.type === 'repartition') {
    corps = <Repartition g={g} largeur={largeur} />;
  } else {
    corps = <Postes g={g} largeur={largeur} />;
  }
  return (
    <View wrap={false} style={{ marginTop: 24, backgroundColor: '#fafafa', borderRadius: 6, padding: 16 }}>
      <Text style={{ fontSize: 10, fontWeight: 600, marginBottom: 10 }}>{court(g.titre)}</Text>
      {corps}
    </View>
  );
}

/* ─── Morceaux communs ─── */

function Liste({ lignes }: { lignes: LignePdf[] }) {
  return (
    <View>
      {lignes.map((l, i) => (
        <View key={`${i}-${l.label}`} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4.5, borderBottomWidth: 0.5, borderBottomColor: FILET }}>
          <Text style={{ fontSize: 9.5, color: GRIS, flex: 1, paddingRight: 10 }}>{court(l.label)}</Text>
          <Text style={{ fontSize: 9.5, fontWeight: 600 }}>{court(l.value)}</Text>
        </View>
      ))}
    </View>
  );
}

function largeursPar(n: number): string[] {
  return n === 4 ? ['37%', '13%', '25%', '25%'] : n === 3 ? ['24%', '38%', '38%'] : Array.from({ length: n }, () => `${100 / n}%`);
}

/** Ligne d'en-tête d'un tableau. `gras(colonne)` : la colonne de la simulation du document. */
function EnTete({ entetes, largeurs, taille, gras }: { entetes: string[]; largeurs: string[]; taille: number; gras?: (colonne: number) => boolean }) {
  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: NOIR, paddingBottom: 5 }}>
      {entetes.map((h, i) => (
        <Text
          key={`${h}-${i}`}
          style={{ width: largeurs[i], fontSize: taille - 1, fontWeight: gras?.(i) ? 700 : 500, color: gras?.(i) ? NOIR : GRIS, textAlign: i ? 'right' : 'left' }}
        >
          {court(h)}
        </Text>
      ))}
    </View>
  );
}

/** Une ligne de tableau ; `fin` marque d'un filet plus net la fin d'une année d'un échéancier. */
function LigneTableau({ cellules, largeurs, taille, k, fin, gras }: { cellules: string[]; largeurs: string[]; taille: number; k: number; fin?: boolean; gras?: (colonne: number) => boolean }) {
  return (
    <View
      wrap={false}
      style={{ flexDirection: 'row', paddingVertical: taille < 9 ? 3 : 3.6, backgroundColor: k % 2 ? '#fafafa' : undefined, borderBottomWidth: fin ? 0.9 : 0.5, borderBottomColor: fin ? GRIS_CLAIR : FILET }}
    >
      {cellules.map((cellule, i) => (
        <Text key={i} style={{ width: largeurs[i], fontSize: taille, fontWeight: gras?.(i) ? 700 : 400, textAlign: i ? 'right' : 'left' }}>{court(cellule)}</Text>
      ))}
    </View>
  );
}

function Tableau({
  entetes,
  lignes,
  taille = 9,
  largeurs,
  gras,
}: {
  entetes: string[];
  lignes: string[][];
  taille?: number;
  largeurs?: string[];
  /** Cases en gras ; la ligne -1 est l'en-tête. */
  gras?: (ligne: number, colonne: number) => boolean;
}) {
  const l = largeurs ?? largeursPar(entetes.length);
  return (
    <View>
      <EnTete entetes={entetes} largeurs={l} taille={taille} gras={gras ? (i) => gras(-1, i) : undefined} />
      {lignes.map((ligne, k) => (
        <LigneTableau key={k} cellules={ligne} largeurs={l} taille={taille} k={k} gras={gras ? (i) => gras(k, i) : undefined} />
      ))}
    </View>
  );
}

function NoteSous({ texte }: { texte?: string }) {
  return texte ? <Text style={{ fontSize: 7.5, color: GRIS, marginTop: 6, lineHeight: 1.45 }}>{phrase(texte)}</Text> : null;
}

function TableauComplet({ table }: { table: TableauPdf }) {
  const lignes = table.body.map((l) => l.map((c) => String(c)));
  if (lignes.length > 10) {
    // Un long tableau tient en deux colonnes : la page 2 garde la place des autres tableaux.
    const moitie = Math.ceil(lignes.length / 2);
    return (
      <View>
        <View style={{ flexDirection: 'row', gap: 22 }}>
          <View style={{ flex: 1 }}><Tableau entetes={table.head} lignes={lignes.slice(0, moitie)} taille={8.5} largeurs={table.largeurs} /></View>
          <View style={{ flex: 1 }}><Tableau entetes={table.head} lignes={lignes.slice(moitie)} taille={8.5} largeurs={table.largeurs} /></View>
        </View>
        <NoteSous texte={table.note} />
      </View>
    );
  }
  return (
    <View>
      <Tableau entetes={table.head} lignes={lignes} largeurs={table.largeurs} />
      <NoteSous texte={table.note} />
    </View>
  );
}

/**
 * Tableau qui refait la simulation pour d'autres réglages : la simulation du
 * document en gras (sa ligne, sa colonne, ou la case où elles se croisent,
 * avec l'en-tête de sa ligne et de sa colonne).
 */
function Grille({ g }: { g: GrillePdf }) {
  const n = g.entetes.length;
  const premiere = n > 6 ? 22 : 20;
  const largeurs = [`${premiere}%`, ...Array.from({ length: n - 1 }, () => `${(100 - premiere) / (n - 1)}%`)];
  const a = g.actuelle;
  const gras = (ligne: number, colonne: number): boolean => {
    if (!a) return false;
    if (a.ligne !== undefined && a.colonne !== undefined) {
      return (ligne === a.ligne && (colonne === a.colonne || colonne === 0)) || (ligne === -1 && colonne === a.colonne);
    }
    if (a.ligne !== undefined) return ligne === a.ligne;
    if (a.colonne !== undefined) return colonne === a.colonne;
    return false;
  };
  return (
    <View wrap={false} style={{ marginTop: 20 }}>
      <Text style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>{court(g.titre)}</Text>
      <Tableau entetes={g.entetes} lignes={g.lignes} largeurs={largeurs} gras={gras} taille={8.5} />
      <NoteSous texte={g.note} />
    </View>
  );
}

/**
 * Pages de l'échéancier, après la page 2 : le haut de page, le titre et la
 * ligne d'en-tête se répètent sur chaque page ; les lignes ne se coupent jamais.
 */
/** Début de chaque bloc insécable de l'annexe : une année (`separateur` lignes), ou tout le tableau d'un bloc s'il n'a pas d'années. */
function debutsDesBlocs(n: number, separateur?: number): number[] {
  if (!separateur) return [0];
  return Array.from({ length: Math.ceil(n / separateur) }, (_, i) => i * separateur);
}

function PagesAnnexe({ table, titre, reference }: { table: TableauPdf; titre: string; reference?: string }) {
  const largeurs = table.largeurs ?? largeursPar(table.head.length);
  const lignes = table.body.map((l) => l.map((c) => String(c)));
  const nom = court(table.titre ?? 'Le détail du calcul');
  return (
    <Page size="A4" style={{ fontFamily: 'Inter', fontSize: 9, color: NOIR, paddingTop: 40, paddingBottom: 76, paddingHorizontal: 48 }}>
      <View fixed>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: NOIR, paddingBottom: 8, marginBottom: 18 }}>
          <Text style={{ fontFamily: 'Playfair', fontWeight: 900, fontSize: 13, lineHeight: 1.2 }}>NFI REPORT</Text>
          <Text style={{ fontSize: 9, color: GRIS }}>{court(`${titre}, le détail`)}</Text>
        </View>
        <Text fixed style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }} render={({ subPageNumber }) => (subPageNumber > 1 ? `${nom}, suite` : nom)} />
        <EnTete entetes={table.head} largeurs={largeurs} taille={8.5} />
      </View>
      {/* Une année ne se coupe jamais entre deux pages : chaque page commence au début d'une année. */}
      {debutsDesBlocs(lignes.length, table.separateur).map((debut, b, debuts) => (
        <View key={debut} wrap={!table.separateur}>
          {lignes.slice(debut, debuts[b + 1] ?? lignes.length).map((ligne, j) => {
            const k = debut + j;
            return (
              <LigneTableau
                key={k}
                cellules={ligne}
                largeurs={largeurs}
                taille={8.5}
                k={k}
                fin={!!table.separateur && (k + 1) % table.separateur === 0 && k < lignes.length - 1}
              />
            );
          })}
        </View>
      ))}
      <View wrap={false}>
        <NoteSous texte={table.note} />
      </View>
      <PiedDePage reference={reference} />
    </Page>
  );
}

/** Pied de chaque page : l'avertissement qui protège NFI REPORT, un filet, puis la marque et la référence. */
function PiedDePage({ reference }: { reference?: string }) {
  return (
    <View fixed style={{ position: 'absolute', left: 48, right: 48, bottom: 20 }}>
      <Text style={{ fontSize: 6.8, color: GRIS, lineHeight: 1.4, marginBottom: 6 }}>{phrase(PROTECTION)}</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: FILET, paddingTop: 6 }}>
        <Text style={{ fontSize: 7.5, color: GRIS }}>NFI REPORT  ·  nfireport.com</Text>
        <Text
          style={{ fontSize: 7.5, color: GRIS }}
          render={({ pageNumber, totalPages }) => `${reference ? `Référence ${reference}  ·  ` : ''}page ${pageNumber} sur ${totalPages}`}
        />
      </View>
    </View>
  );
}

/* ─── Document ─── */

export function ToolPdfDocument({ data }: { data: ToolPdfData }) {
  const titre = (data.slug && TITRES_PDF[data.slug]) || propre(data.title);
  const date = propre(data.generatedAt);
  const nom = (data.recipientName ?? '').trim();
  const civilite = data.recipientCivility === 'M.' || data.recipientCivility === 'Mme' ? `${data.recipientCivility} ` : '';
  const destinataire = nom ? `${civilite}${propre(nom)}` : '';
  const lettre = data.lettre;
  const adresse = data.slug ? `nfireport.com/simulateurs/${data.slug}` : 'nfireport.com/simulateurs';

  const detail = (
    <>
      <View style={{ flexDirection: 'row', gap: 28 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: 600, marginBottom: 6 }}>Les données saisies</Text>
          <Liste lignes={data.params} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: 600, marginBottom: 6 }}>Les résultats</Text>
          <Liste lignes={data.results} />
        </View>
      </View>
      {data.table && data.table.body.length > 0 && (
        <View wrap={false} style={{ marginTop: 20 }}>
          <Text style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>
            {court(data.table.titre || (data.slug && TABLEAUX_PDF[data.slug]) || 'Le détail du calcul')}
          </Text>
          <TableauComplet table={data.table} />
        </View>
      )}
      {(lettre?.grilles ?? []).map((g) => (
        <Grille key={g.titre} g={g} />
      ))}
      {/* 12 points au-dessus du filet : un salaire de 2 millions ou plus avec des charges de famille garde sa méthode en page 2 (il manquait 0,3 point à 18). */}
      <View wrap={false} style={{ marginTop: 12, borderTopWidth: 0.5, borderTopColor: FILET, paddingTop: 10 }}>
        {lettre && (
          <>
            <Text style={{ fontSize: 9.5, fontWeight: 600, marginBottom: 4 }}>Méthode et sources</Text>
            <Text style={{ fontSize: 8.5, color: TEXTE, lineHeight: 1.45 }}>{phrase(lettre.methode)}</Text>
            <Text style={{ fontSize: 8.5, color: TEXTE, marginTop: 4, lineHeight: 1.45 }}>{phrase(lettre.sources)}</Text>
          </>
        )}
        <Text style={{ fontSize: 7.5, color: GRIS, marginTop: lettre ? 10 : 0, lineHeight: 1.45 }}>{phrase(EVOLUTION)}</Text>
      </View>
    </>
  );

  const bandeau = (
    <View style={{ backgroundColor: NOIR, paddingHorizontal: 48, paddingTop: 34, paddingBottom: 26, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <View>
        <Text style={{ fontFamily: 'Playfair', fontWeight: 900, fontSize: 24, color: '#ffffff', lineHeight: 1.2 }}>NFI REPORT</Text>
        <Text style={{ fontFamily: 'Playfair', fontWeight: 400, fontSize: 9.5, color: GRIS_CLAIR, marginTop: 2, lineHeight: 1.3 }}>{SLOGAN}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 10, color: '#ffffff', fontWeight: 600 }}>{court(titre)}</Text>
        <Text style={{ fontSize: 8.5, color: GRIS_CLAIR, marginTop: 3 }}>{court(`Le ${date}`)}</Text>
      </View>
    </View>
  );

  return (
    <Document title={`NFI REPORT, ${titre}`} author="NFI REPORT" subject={titre} keywords="Niger, finance, simulateur, NFI REPORT">
      {lettre ? (
        <>
          <Page size="A4" style={{ fontFamily: 'Inter', fontSize: 10, color: NOIR, paddingBottom: 76 }}>
            {bandeau}
            <View style={{ paddingHorizontal: 48, paddingTop: 26, flexGrow: 1 }}>
              {destinataire ? <Text style={{ fontSize: 9, color: GRIS, marginBottom: 8 }}>{court(`Pour ${destinataire}`)}</Text> : null}
              <Text style={{ fontWeight: 600, fontSize: 19, lineHeight: 1.32, maxWidth: 480 }}>{phrase(lettre.phrase, 30)}</Text>

              <View style={{ flexDirection: 'row', gap: 16, marginTop: 22 }}>
                {lettre.chiffres.map((l) => (
                  <View key={l.label} style={{ flex: 1, borderTopWidth: 2, borderTopColor: NOIR, paddingTop: 8 }}>
                    <Text style={{ fontSize: 8.5, color: GRIS }}>{court(l.label)}</Text>
                    <Text style={{ fontSize: tailleChiffres(lettre), fontWeight: 700, marginTop: 3, lineHeight: 1.2 }}>{court(l.value)}</Text>
                  </View>
                ))}
              </View>

              {lettre.graphique ? <Graphique g={lettre.graphique} hauteur={hauteurGraphique(lettre, !!destinataire)} /> : null}

              <View wrap={false}>
                <Text style={{ fontSize: 11, fontWeight: 600, marginTop: 24, marginBottom: 6 }}>À retenir</Text>
                {lettre.retenir.map((r) => (
                  <View key={r} style={{ flexDirection: 'row', marginTop: 5 }}>
                    <Text style={{ width: 14, fontSize: 10 }}>•</Text>
                    <Text style={{ flex: 1, fontSize: 10, lineHeight: 1.5 }}>{phrase(r)}</Text>
                  </View>
                ))}
              </View>

              {/* Le bloc du QR code se pose en bas de la page 1, quelle que soit la longueur de ce qui précède. */}
              <View style={{ flexGrow: 1, minHeight: 16 }} />
              <View wrap={false} style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 12, borderTopWidth: 0.5, borderTopColor: FILET, gap: 14 }}>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- Image de @react-pdf/renderer : le format PDF n'a pas d'attribut alt. */}
                {data.qr ? <Image src={data.qr} style={{ width: 52, height: 52 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 9.5, fontWeight: 600 }}>Refaire ou ajuster ce calcul</Text>
                  <Text style={{ fontSize: 9, color: GRIS, marginTop: 2 }}>{adresse}</Text>
                </View>
              </View>
            </View>
            <PiedDePage reference={data.reference} />
          </Page>

          <Page size="A4" style={{ fontFamily: 'Inter', fontSize: 9.5, color: NOIR, paddingTop: 40, paddingBottom: 76, paddingHorizontal: 48 }}>
            <View fixed style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: NOIR, paddingBottom: 8, marginBottom: 18 }}>
              <Text style={{ fontFamily: 'Playfair', fontWeight: 900, fontSize: 13, lineHeight: 1.2 }}>NFI REPORT</Text>
              <Text style={{ fontSize: 9, color: GRIS }}>{court(`${titre}, le détail`)}</Text>
            </View>
            {detail}
            <PiedDePage reference={data.reference} />
          </Page>

          {lettre.annexe && lettre.annexe.body.length > 0 ? <PagesAnnexe table={lettre.annexe} titre={titre} reference={data.reference} /> : null}
        </>
      ) : (
        <Page size="A4" style={{ fontFamily: 'Inter', fontSize: 9.5, color: NOIR, paddingBottom: 76 }}>
          {bandeau}
          <View style={{ paddingHorizontal: 48, paddingTop: 26 }}>
            {destinataire ? <Text style={{ fontSize: 9, color: GRIS, marginBottom: 14 }}>{court(`Pour ${destinataire}`)}</Text> : null}
            {detail}
          </View>
          <PiedDePage reference={data.reference} />
        </Page>
      )}
    </Document>
  );
}
