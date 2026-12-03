/**
 * Les sociétés cotées à la BRVM, écrites à la française (03/12/2026).
 *
 * La BRVM publie leurs noms en capitales, sans accents, le pays collé au nom
 * (« SERVAIR ABIDJAN COTE D'IVOIRE ») : sur téléphone, « D'IVOIRE » finissait
 * seul sur sa ligne dans le palmarès de la séance. Ici, le nom de la société
 * tel qu'elle l'écrit, et son pays à part. Les sigles restent en capitales.
 * Liste relevée le 03/12/2026 sur brvm.org/fr/cours-actions/0 (48 actions).
 */

export interface SocieteBrvm {
  nom: string;
  pays: string;
}

const CI = 'Côte d’Ivoire';

const SOCIETES: Record<string, SocieteBrvm> = {
  ABJC: { nom: 'Servair Abidjan', pays: CI },
  BBGC: { nom: 'Bridge Bank Group', pays: CI },
  BICB: { nom: 'BIIC', pays: 'Bénin' },
  BICC: { nom: 'BICI', pays: CI },
  BNBC: { nom: 'Bernabé', pays: CI },
  BOAB: { nom: 'Bank of Africa', pays: 'Bénin' },
  BOABF: { nom: 'Bank of Africa', pays: 'Burkina Faso' },
  BOAC: { nom: 'Bank of Africa', pays: CI },
  BOAM: { nom: 'Bank of Africa', pays: 'Mali' },
  BOAN: { nom: 'Bank of Africa', pays: 'Niger' },
  BOAS: { nom: 'Bank of Africa', pays: 'Sénégal' },
  CABC: { nom: 'Sicable', pays: CI },
  CBIBF: { nom: 'Coris Bank International', pays: 'Burkina Faso' },
  CFAC: { nom: 'CFAO Motors', pays: CI },
  CIEC: { nom: 'CIE', pays: CI },
  ECOC: { nom: 'Ecobank', pays: CI },
  ETIT: { nom: 'Ecobank Transnational', pays: 'Togo' },
  FTSC: { nom: 'Filtisac', pays: CI },
  LNBB: { nom: 'Loterie nationale', pays: 'Bénin' },
  NEIC: { nom: 'NEI-CEDA', pays: CI },
  NSBC: { nom: 'NSIA Banque', pays: CI },
  NTLC: { nom: 'Nestlé', pays: CI },
  ONTBF: { nom: 'Onatel', pays: 'Burkina Faso' },
  ORAC: { nom: 'Orange', pays: CI },
  ORGT: { nom: 'Oragroup', pays: 'Togo' },
  PALC: { nom: 'Palm', pays: CI },
  PRSC: { nom: 'Tractafric Motors', pays: CI },
  SAFC: { nom: 'SAFCA', pays: CI },
  SCRC: { nom: 'Sucrivoire', pays: CI },
  SDCC: { nom: 'SODECI', pays: CI },
  SDSC: { nom: 'Africa Global Logistics', pays: CI },
  SEMC: { nom: 'Eviosys Packaging SIEM', pays: CI },
  SGBC: { nom: 'Société Générale', pays: CI },
  SHEC: { nom: 'Vivo Energy', pays: CI },
  SIBC: { nom: 'Société Ivoirienne de Banque', pays: CI },
  SICC: { nom: 'SICOR', pays: CI },
  SIVC: { nom: 'Erium', pays: CI },
  SLBC: { nom: 'Solibra', pays: CI },
  SMBC: { nom: 'SMB', pays: CI },
  SNTS: { nom: 'Sonatel', pays: 'Sénégal' },
  SOGC: { nom: 'SOGB', pays: CI },
  SPHC: { nom: 'SAPH', pays: CI },
  STAC: { nom: 'SETAO', pays: CI },
  STBC: { nom: 'SITAB', pays: CI },
  TTLC: { nom: 'TotalEnergies Marketing', pays: CI },
  TTLS: { nom: 'TotalEnergies Marketing', pays: 'Sénégal' },
  UNLC: { nom: 'Unilever', pays: CI },
  UNXC: { nom: 'Uniwax', pays: CI },
};

/** Les pays de l'UEMOA tels que la BRVM les écrit en fin de nom, et leur nom en français. */
const PAYS: [RegExp, string][] = [
  [/\s+(?:DE\s+|DU\s+)?(?:LA\s+)?C[OÔ]TE\s+D['’]IVOIRE$/i, CI],
  [/\s+(?:DU\s+)?S[EÉ]N[EÉ]GAL$/i, 'Sénégal'],
  [/\s+(?:DU\s+)?B[EÉ]NIN$/i, 'Bénin'],
  [/\s+(?:DU\s+)?BURKINA\s+FASO$/i, 'Burkina Faso'],
  [/\s+(?:DU\s+)?MALI$/i, 'Mali'],
  [/\s+(?:DU\s+)?NIGER$/i, 'Niger'],
  [/\s+(?:DU\s+)?TOGO$/i, 'Togo'],
  [/\s+(?:DE\s+(?:LA\s+)?)?GUIN[EÉ]E[\s-]+BISSAU$/i, 'Guinée-Bissau'],
];

/**
 * Le nom et le pays d'une société cotée. Une société entrée en Bourse après le
 * 03/12/2026 n'est pas dans la liste : son pays est séparé et écrit avec ses
 * accents, son nom reste tel que la BRVM le donne.
 */
export function societeBrvm(symbole: string, nomBrvm: string): SocieteBrvm | { nom: string; pays: null } {
  const connue = SOCIETES[symbole];
  if (connue) return connue;
  const brut = nomBrvm.trim().replace(/\s+/g, ' ');
  for (const [motif, pays] of PAYS) {
    if (motif.test(brut)) {
      const nom = brut.replace(motif, '').trim();
      if (nom) return { nom, pays };
    }
  }
  return { nom: brut, pays: null };
}

/** Les symboles connus, pour les tests. */
export const SYMBOLES_CONNUS = Object.keys(SOCIETES);
