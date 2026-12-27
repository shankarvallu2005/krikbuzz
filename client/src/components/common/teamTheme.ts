export interface TeamBrandColors {
  primary: string;
  secondary: string;
}

export const TEAM_COLORS: Record<string, TeamBrandColors> = {
  IND: { primary: '#1D4ED8', secondary: '#F59E0B' },
  AUS: { primary: '#CA8A04', secondary: '#15803D' },
  ENG: { primary: '#1E3A8A', secondary: '#DC2626' },
  SA: { primary: '#15803D', secondary: '#FACC15' },
  NZ: { primary: '#111827', secondary: '#9CA3AF' },
  WI: { primary: '#7F1D1D', secondary: '#FBBF24' },
  PAK: { primary: '#166534', secondary: '#86EFAC' },
  SL: { primary: '#1E40AF', secondary: '#EAB308' },
  BAN: { primary: '#047857', secondary: '#DC2626' },
  AFG: { primary: '#1D4ED8', secondary: '#DC2626' },
  IRE: { primary: '#16A34A', secondary: '#F97316' },
  ZIM: { primary: '#DC2626', secondary: '#EAB308' },
  SCO: { primary: '#1E3A8A', secondary: '#FFFFFF' },
  NED: { primary: '#EA580C', secondary: '#1E3A8A' },
  NAM: { primary: '#1D4ED8', secondary: '#DC2626' },
  NEP: { primary: '#B91C1C', secondary: '#1D4ED8' },
  USA: { primary: '#1E3A8A', secondary: '#EF4444' },
};

export function resolveTeamShort(shortOrName: string): string {
  const s = shortOrName.trim().toUpperCase();
  if (TEAM_COLORS[s]) return s;
  const map: Record<string, string> = {
    INDIA: 'IND',
    AUSTRALIA: 'AUS',
    ENGLAND: 'ENG',
    'SOUTH AFRICA': 'SA',
    'NEW ZEALAND': 'NZ',
    'WEST INDIES': 'WI',
    PAKISTAN: 'PAK',
    'SRI LANKA': 'SL',
    BANGLADESH: 'BAN',
    AFGHANISTAN: 'AFG',
    IRELAND: 'IRE',
    ZIMBABWE: 'ZIM',
    SCOTLAND: 'SCO',
    NETHERLANDS: 'NED',
    NAMIBIA: 'NAM',
    NEPAL: 'NEP',
    'UNITED STATES': 'USA',
  };
  return map[s] ?? s.slice(0, 3);
}
