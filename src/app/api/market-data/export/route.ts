import { NextResponse } from 'next/server';
import { sessionVerifiee } from '@/lib/admin-auth';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { SESSION_EXPIREE, SERVICE_INDISPONIBLE } from '@/lib/api/messages';

// LOW-PERF-1 : ExcelJS (~1 MB) charge dynamiquement uniquement quand l'export
// XLSX est demande. Sans ca, le cold start de cette route inclut ExcelJS meme
// si l'auth echoue tot.

export const dynamic = 'force-dynamic';

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const TYPE_LABELS: Record<string, string> = {
  currency: 'Devise',
  commodity: 'Matière première',
  index: 'Indice',
  crypto: 'Crypto',
};

/** Une variation non renseignée laisse la case vide, au lieu d'une variation « mesurée » à zéro. */
const nombreOuVide = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export async function GET() {
  // Authenticate user
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: SESSION_EXPIREE }, { status: 401 });
  }

  // Check for premium or admin role
  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });
  }

  const { data: profile } = await serviceClient
    .from('user_profiles')
    .select('role, subscription_status, subscription_end')
    .eq('id', user.id)
    .single();

  // Même règle que les articles : un accès NFI+ échu ne compte plus, même
  // avant le passage de la tâche de nuit qui retire le rôle.
  const membreActif =
    profile?.role === 'premium' &&
    profile.subscription_status === 'active' &&
    !!profile.subscription_end &&
    new Date(profile.subscription_end) > new Date();
  const adminVerifie = profile?.role === 'admin' && (await sessionVerifiee(supabase));
  if (!membreActif && !adminVerifie) {
    return NextResponse.json({ error: 'Réservé aux membres NFI+' }, { status: 403 });
  }

  // Fetch market data
  const { data, error } = await serviceClient
    .from('market_data')
    .select('*')
    .order('type')
    .order('name');

  // Un cours sans valeur n'entre pas dans le fichier : `Number(null)` vaut 0, et
  // le tableur du membre aurait affiché une matière première « à 0,00 ».
  const lignes = (data ?? []).filter((item) => item.value !== null);
  if (error || lignes.length === 0) {
    return NextResponse.json({ error: 'Aucune donnée disponible' }, { status: 404 });
  }

  // Build XLSX workbook (ExcelJS dynamic-loaded ici)
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NFI REPORT';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Données de marché');

  const headers = ['Nom', 'Symbole', 'Type', 'Valeur', 'Variation', 'Variation %', 'Unité', 'Source', 'Mis à jour le', 'Description'];
  sheet.addRow(headers);

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF111111' },
  };
  headerRow.alignment = { vertical: 'middle' };

  // Add data rows
  for (const item of lignes) {
    const updatedAt = item.updated_at
      ? new Date(item.updated_at).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    sheet.addRow([
      item.name,
      item.symbol || '',
      TYPE_LABELS[item.type] || item.type,
      Number(item.value),
      nombreOuVide(item.change),
      nombreOuVide(item.change_percent),
      item.unit || '',
      item.source || '',
      updatedAt,
      item.description || '',
    ]);
  }

  // Auto-size columns
  sheet.columns.forEach((column, colIdx) => {
    let maxLength = headers[colIdx]?.length ?? 10;
    lignes.forEach((_, rowIdx) => {
      const cell = sheet.getRow(rowIdx + 2).getCell(colIdx + 1);
      const len = cell.value != null ? String(cell.value).length : 0;
      if (len > maxLength) maxLength = len;
    });
    column.width = Math.min(maxLength + 4, 50);
  });

  // Format numeric columns (Valeur, Variation, Variation %)
  for (let rowIdx = 2; rowIdx <= lignes.length + 1; rowIdx++) {
    sheet.getRow(rowIdx).getCell(4).numFmt = '#,##0.00';
    sheet.getRow(rowIdx).getCell(5).numFmt = '#,##0.00';
    sheet.getRow(rowIdx).getCell(6).numFmt = '0.00"%"';
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const dateStr = new Date().toISOString().slice(0, 10);

  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      'Content-Type': XLSX_CONTENT_TYPE,
      'Content-Disposition': `attachment; filename="donnees_marche_${dateStr}.xlsx"`,
    },
  });
}
