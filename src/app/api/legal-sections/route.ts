import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase';
import { serverError } from '@/lib/api-error';
import { SERVICE_INDISPONIBLE } from '@/lib/api/messages';

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('page');
  if (!slug) return NextResponse.json({ error: 'page parameter required' }, { status: 400 });

  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: SERVICE_INDISPONIBLE }, { status: 503 });

  const { data, error } = await supabase
    .from('legal_sections')
    .select('*')
    .eq('page_slug', slug)
    .order('display_order', { ascending: true });

  if (error) return serverError(error, 'legal-sections');

  return NextResponse.json(data || []);
}
