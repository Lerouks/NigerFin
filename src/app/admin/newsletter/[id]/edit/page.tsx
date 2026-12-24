import { notFound } from 'next/navigation';
import { exigerAdminPage } from '@/lib/admin-auth';
import { getIssue } from '@/lib/newsletter/issues';
import { EditorClient } from './EditorClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function EditNewsletterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  await exigerAdminPage();

  const issue = await getIssue(id);
  if (!issue) notFound();

  return <EditorClient issue={issue} />;
}
