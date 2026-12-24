import type { Metadata } from 'next';
import { AdminDashboard } from '../AdminDashboard';

export const metadata: Metadata = {
  title: 'Ancien tableau de bord administrateur',
  description: 'Les anciens onglets de l’administration et ses exports Excel.',
  robots: { index: false },
};

// Le titre de la page est dans l'en-tête du tableau de bord lui-même : un
// second titre caché faisait deux titres principaux.
export default function AdminLegacyPage() {
  return <AdminDashboard />;
}
