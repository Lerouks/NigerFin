import { NextRequest, NextResponse } from 'next/server';
import { sessionVerifiee } from '@/lib/admin-auth';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase';
import { sanitizeHtml } from '@/lib/sanitize-html';
import { marquerIntertitres, typographierHtml } from '@/lib/typographie';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const service = createServiceClient();
  if (!service) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const { data: article } = await service
    .from('articles')
    .select('id, content_type, body')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  if (!article) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // Never cache this response, content_type can change at any time
  const noCacheHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
  };

  // Free articles: return body directly
  if (article.content_type === 'free') {
    return NextResponse.json({ body: bodyToHtml(article.body || ''), contentType: 'free' }, { headers: noCacheHeaders });
  }

  // Premium articles: require auth
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Auth unavailable' }, { status: 503 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { data: profile } = await service
    .from('user_profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 403 });
  }

  // Un admin lit tout, une fois le code à six chiffres tapé (aal2).
  if (profile.role === 'admin' && (await sessionVerifiee(supabase))) {
    return NextResponse.json({ body: bodyToHtml(article.body || '') }, { headers: noCacheHeaders });
  }

  // Premium users: verify subscription is still active
  if (profile.role === 'premium') {
    // Check user_profiles.subscription_end first (canonical source)
    const { data: profileFull } = await service
      .from('user_profiles')
      .select('subscription_end, subscription_status')
      .eq('id', user.id)
      .single();

    const subEnd = profileFull?.subscription_end;
    const isActive = profileFull?.subscription_status === 'active' && subEnd && new Date(subEnd) > new Date();

    if (isActive) {
      return NextResponse.json({ body: bodyToHtml(article.body || '') }, { headers: noCacheHeaders });
    }

    // Abonnement fini ou absent : pas de rétrogradation ici (la tâche planifiée s'en charge).
  }

  // Le Premium est réservé aux abonnés : un compte gratuit n'ouvre plus aucun
  // article Premium (décision du propriétaire, 01/12/2026).
  return NextResponse.json({ error: 'Réservé aux membres NFI+' }, { status: 403, headers: noCacheHeaders });
}

// Sec H-1 : defense-en-profondeur. Meme si l'editeur admin (TipTap) sanitize
// l'input, on re-passe le body au moment du serve. Couvre les cas :
//   - articles ecrits avant l'introduction du sanitize cote ecriture
//   - compromission d'un compte admin qui ecrirait du HTML brut via SQL
//   - bug futur dans le pipeline editeur
function bodyToHtml(raw: string): string {
  if (!raw.trim()) return '';
  let html: string;
  if (/<(?:p|div|h[1-6]|ul|ol|blockquote|figure|table|section|article)\b/i.test(raw)) {
    html = raw;
  } else {
    html = raw
      .split(/\n{2,}/)
      .filter(block => block.trim())
      .map(block => `<p>${block.trim().replace(/\n/g, '<br>')}</p>`)
      .join('\n');
  }
  // Typographie française après le nettoyage : elle ne change que des
  // caractères dans les nœuds texte, jamais les balises. Les intertitres écrits
  // en gras reçoivent leur classe, qui ne change que l'alignement.
  return typographierHtml(marquerIntertitres(sanitizeHtml(html)));
}
