import type { UserRole } from '@/types';

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'reader': return 'Lecteur';
    case 'premium': return 'NFI+';
    case 'admin': return 'Administrateur';
    default: return 'Lecteur';
  }
}
