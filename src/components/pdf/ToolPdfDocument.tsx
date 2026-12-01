import { Document, Font, Image, Line, Page, Path, Rect, Svg, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { paragrapheFr, typographieFr } from '@/lib/typographie-fr';
import type { GraphiquePdf, LettrePdf, LignePdf } from './lettre';
import { montant, nombre, PROTECTION, propre } from './lettre';

/**
 * PDF des simulateurs, maquette B « La lettre » choisie par Raouf le 01/12/2026 :
 * page 1, bandeau noir (logo et slogan), la phrase qui dit le résultat, trois
 * chiffres, un graphique, trois points à retenir et un QR code pour refaire le
 * calcul ; page 2, le détail (données, résultats, tableau), la méthode et les
 * sources. Polices du site (Inter, Playfair pour NFI REPORT), servies par le
 * site lui-même en graisses fixes (public/fonts/pdf). Noir, gris et blanc.
 */

const NOIR = '#111111';
const GRIS = '#6b7280';
const GRIS_CLAIR = '#9ca3af';
const FILET = '#e4e4e7';
const TEXTE = '#3f3f46';
const TEINTES = [NOIR, '#52525b', '#a1a1aa', '#d4d4d8'];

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
  emprunt: 'L’échéancier',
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
/**
 * Texte courant : débuts et fins de phrase soudés. La fin soudée va jusqu'à
 * 44 caractères : à 32, un début de phrase déjà soudé l'empêchait de prendre
 * ses quatre mots (« pas au capital. » seul en dernière ligne).
 */
const phrase = (s: string, longueur = 44) => paragrapheFr(souder(propre(s)), longueur);

export interface ToolPdfData {
  title: string;
  eyebrow?: string;
  params: LignePdf[];
  results: LignePdf[];
  table?: { head: string[]; body: (string | number)[][] };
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

function etiquetteValeur(n: number): string {
  if (n >= 1e9) return `${nombre(n / 1e9)} Md`;
  if (n >= 1e6) return `${nombre(n / 1e6)} M`;
  return montant(n);
}

function Courbe({ g, largeur, hauteur }: { g: Extract<GraphiquePdf, { type: 'courbe' }>; largeur: number; hauteur: number }) {
  const gauche = 38;
  const droite = 4;
  const haut = 8;
  const bas = 20;
  const n = Math.max(...g.series.map((s) => s.points.length));
  const max = arrondiHaut(g.max);
  const x = (i: number) => gauche + (n > 1 ? i / (n - 1) : 0) * (largeur - gauche - droite);
  const y = (v: number) => haut + (1 - Math.min(Math.max(v, 0), max) / max) * (hauteur - haut - bas);
  const trace = (pts: number[]) => pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const premiere = g.series[0]!;
  const aire = `${trace(premiere.points)} L${x(premiere.points.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  const styleTexte = { fontSize: 7, fontFamily: 'Inter', fill: GRIS };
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
      {[1, 0.5, 0].map((k) => (
        <Text key={k} x={0} y={y(max * k) + 2.5} style={styleTexte}>{etiquetteValeur(max * k)}</Text>
      ))}
      {g.axe.map((etiquette, i) => {
        const position = g.axe.length > 1 ? i / (g.axe.length - 1) : 0;
        const ancre = gauche + position * (largeur - gauche - droite);
        const decalage = i === 0 ? 0 : i === g.axe.length - 1 ? etiquette.length * 3.6 : etiquette.length * 1.8;
        return (
          <Text key={`${etiquette}-${i}`} x={ancre - decalage} y={hauteur - 5} style={styleTexte}>{etiquette}</Text>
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

function Graphique({ g }: { g: GraphiquePdf }) {
  const largeur = 467;
  let corps: ReactNode;
  if (g.type === 'courbe') {
    corps = (
      <View>
        <Courbe g={g} largeur={largeur} hauteur={156} />
        <Legende
          elements={g.series.map((s) => ({ nom: s.nom, couleur: s.style === 'plein' ? NOIR : GRIS, trait: true, tirets: s.style === 'tirets' }))}
        />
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
        <View key={`${i}-${l.label}`} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: FILET }}>
          <Text style={{ fontSize: 9.5, color: GRIS, flex: 1, paddingRight: 10 }}>{court(l.label)}</Text>
          <Text style={{ fontSize: 9.5, fontWeight: 600 }}>{court(l.value)}</Text>
        </View>
      ))}
    </View>
  );
}

function Tableau({ entetes, lignes, taille = 9 }: { entetes: string[]; lignes: string[][]; taille?: number }) {
  const n = entetes.length;
  const largeurs = n === 4 ? ['37%', '13%', '25%', '25%'] : n === 3 ? ['24%', '38%', '38%'] : entetes.map(() => `${100 / n}%`);
  return (
    <View>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: NOIR, paddingBottom: 5 }}>
        {entetes.map((h, i) => (
          <Text key={h} style={{ width: largeurs[i], fontSize: taille - 1, fontWeight: 500, color: GRIS, textAlign: i ? 'right' : 'left' }}>{court(h)}</Text>
        ))}
      </View>
      {lignes.map((ligne, k) => (
        <View key={k} wrap={false} style={{ flexDirection: 'row', paddingVertical: 3.6, backgroundColor: k % 2 ? '#fafafa' : undefined, borderBottomWidth: 0.5, borderBottomColor: FILET }}>
          {ligne.map((cellule, i) => (
            <Text key={i} style={{ width: largeurs[i], fontSize: taille, textAlign: i ? 'right' : 'left' }}>{court(cellule)}</Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function TableauComplet({ table }: { table: NonNullable<ToolPdfData['table']> }) {
  const lignes = table.body.map((l) => l.map((c) => String(c)));
  if (lignes.length > 20) {
    // Un long tableau tient en deux colonnes plutôt que de se couper entre deux pages.
    const moitie = Math.ceil(lignes.length / 2);
    return (
      <View style={{ flexDirection: 'row', gap: 22 }}>
        <View style={{ flex: 1 }}><Tableau entetes={table.head} lignes={lignes.slice(0, moitie)} taille={8.5} /></View>
        <View style={{ flex: 1 }}><Tableau entetes={table.head} lignes={lignes.slice(moitie)} taille={8.5} /></View>
      </View>
    );
  }
  return <Tableau entetes={table.head} lignes={lignes} />;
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
        <View style={{ marginTop: 24 }}>
          <Text style={{ fontSize: 11, fontWeight: 600, marginBottom: 8 }}>{court((data.slug && TABLEAUX_PDF[data.slug]) || 'Le détail du calcul')}</Text>
          <TableauComplet table={data.table} />
        </View>
      )}
      <View wrap={false} style={{ marginTop: 24, borderTopWidth: 0.5, borderTopColor: FILET, paddingTop: 12 }}>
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
            <View style={{ paddingHorizontal: 48, paddingTop: 26 }}>
              {destinataire ? <Text style={{ fontSize: 9, color: GRIS, marginBottom: 8 }}>{court(`Pour ${destinataire}`)}</Text> : null}
              <Text style={{ fontWeight: 600, fontSize: 19, lineHeight: 1.32, maxWidth: 480 }}>{phrase(lettre.phrase, 30)}</Text>

              <View style={{ flexDirection: 'row', gap: 16, marginTop: 22 }}>
                {lettre.chiffres.map((l) => (
                  <View key={l.label} style={{ flex: 1, borderTopWidth: 2, borderTopColor: NOIR, paddingTop: 8 }}>
                    <Text style={{ fontSize: 8.5, color: GRIS }}>{court(l.label)}</Text>
                    <Text style={{ fontSize: 16, fontWeight: 700, marginTop: 3, lineHeight: 1.2 }}>{court(l.value)}</Text>
                  </View>
                ))}
              </View>

              {lettre.graphique ? <Graphique g={lettre.graphique} /> : null}

              <View wrap={false}>
                <Text style={{ fontSize: 11, fontWeight: 600, marginTop: 24, marginBottom: 6 }}>À retenir</Text>
                {lettre.retenir.map((r) => (
                  <View key={r} style={{ flexDirection: 'row', marginTop: 5 }}>
                    <Text style={{ width: 14, fontSize: 10 }}>•</Text>
                    <Text style={{ flex: 1, fontSize: 10, lineHeight: 1.5 }}>{phrase(r)}</Text>
                  </View>
                ))}
              </View>

              <View wrap={false} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: FILET, gap: 14 }}>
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
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: NOIR, paddingBottom: 8, marginBottom: 18 }}>
              <Text style={{ fontFamily: 'Playfair', fontWeight: 900, fontSize: 13, lineHeight: 1.2 }}>NFI REPORT</Text>
              <Text style={{ fontSize: 9, color: GRIS }}>{court(`${titre}, le détail`)}</Text>
            </View>
            {detail}
            <PiedDePage reference={data.reference} />
          </Page>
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
