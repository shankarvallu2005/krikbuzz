export interface TeamInfo {
  shortName: string;
  name: string;
  isNational: boolean;
  countryCode: string;
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  captain: string;
  coach: string;
  iccRanking: { t20i: number; odi: number; test: number };
  winPct: number;
  form: Array<'W' | 'L' | 'N'>;
}

export const TEAMS: TeamInfo[] = [
  { shortName: 'IND', name: 'India', isNational: true, countryCode: 'IN', primaryColor: '#1D4ED8', secondaryColor: '#F59E0B', stadium: 'Wankhede Stadium, Mumbai', captain: 'S. Yadav', coach: 'G. Gambhir', iccRanking: { t20i: 1, odi: 1, test: 2 }, winPct: 71.4, form: ['W', 'W', 'W', 'L', 'W'] },
  { shortName: 'AUS', name: 'Australia', isNational: true, countryCode: 'AU', primaryColor: '#CA8A04', secondaryColor: '#15803D', stadium: 'Melbourne Cricket Ground, Melbourne', captain: 'M. Marsh', coach: 'A. McDonald', iccRanking: { t20i: 2, odi: 2, test: 1 }, winPct: 68.2, form: ['W', 'L', 'W', 'W', 'W'] },
  { shortName: 'ENG', name: 'England', isNational: true, countryCode: 'GB', primaryColor: '#1E3A8A', secondaryColor: '#DC2626', stadium: "Lord's Cricket Ground, London", captain: 'J. Buttler', coach: 'B. McCullum', iccRanking: { t20i: 3, odi: 5, test: 3 }, winPct: 62.5, form: ['W', 'L', 'W', 'L', 'W'] },
  { shortName: 'SA', name: 'South Africa', isNational: true, countryCode: 'ZA', primaryColor: '#15803D', secondaryColor: '#FACC15', stadium: 'The Wanderers Stadium, Johannesburg', captain: 'A. Markram', coach: 'R. Walter', iccRanking: { t20i: 4, odi: 3, test: 4 }, winPct: 61.8, form: ['W', 'W', 'L', 'W', 'L'] },
  { shortName: 'NZ', name: 'New Zealand', isNational: true, countryCode: 'NZ', primaryColor: '#111827', secondaryColor: '#9CA3AF', stadium: 'Eden Park, Auckland', captain: 'M. Santner', coach: 'G. Stead', iccRanking: { t20i: 5, odi: 4, test: 5 }, winPct: 58.9, form: ['L', 'W', 'W', 'L', 'W'] },
  { shortName: 'WI', name: 'West Indies', isNational: true, countryCode: 'WI', primaryColor: '#7F1D1D', secondaryColor: '#FBBF24', stadium: 'Kensington Oval, Bridgetown', captain: 'R. Powell', coach: 'D. Sammy', iccRanking: { t20i: 6, odi: 9, test: 8 }, winPct: 54.3, form: ['W', 'L', 'W', 'W', 'L'] },
  { shortName: 'PAK', name: 'Pakistan', isNational: true, countryCode: 'PK', primaryColor: '#166534', secondaryColor: '#86EFAC', stadium: 'Gaddafi Stadium, Lahore', captain: 'S. Agha', coach: 'G. Gillespie', iccRanking: { t20i: 7, odi: 6, test: 6 }, winPct: 57.1, form: ['L', 'W', 'L', 'W', 'W'] },
  { shortName: 'SL', name: 'Sri Lanka', isNational: true, countryCode: 'LK', primaryColor: '#1E40AF', secondaryColor: '#EAB308', stadium: 'R. Premadasa Stadium, Colombo', captain: 'C. Asalanka', coach: 'S. Jayasuriya', iccRanking: { t20i: 8, odi: 7, test: 7 }, winPct: 51.6, form: ['W', 'W', 'L', 'L', 'W'] },
  { shortName: 'BAN', name: 'Bangladesh', isNational: true, countryCode: 'BD', primaryColor: '#047857', secondaryColor: '#DC2626', stadium: 'Shere Bangla National Stadium, Dhaka', captain: 'N. Shanto', coach: 'P. Simmons', iccRanking: { t20i: 9, odi: 8, test: 9 }, winPct: 45.2, form: ['L', 'L', 'W', 'L', 'W'] },
  { shortName: 'AFG', name: 'Afghanistan', isNational: true, countryCode: 'AF', primaryColor: '#1D4ED8', secondaryColor: '#DC2626', stadium: 'Dubai International Stadium, Dubai', captain: 'R. Khan', coach: 'J. Trott', iccRanking: { t20i: 10, odi: 10, test: 10 }, winPct: 53.8, form: ['W', 'W', 'L', 'W', 'L'] },
  { shortName: 'IRE', name: 'Ireland', isNational: true, countryCode: 'IE', primaryColor: '#16A34A', secondaryColor: '#F97316', stadium: "Lord's Cricket Ground, London", captain: 'P. Stirling', coach: 'H. Malan', iccRanking: { t20i: 11, odi: 11, test: 11 }, winPct: 42.7, form: ['L', 'W', 'L', 'L', 'W'] },
  { shortName: 'ZIM', name: 'Zimbabwe', isNational: true, countryCode: 'ZW', primaryColor: '#DC2626', secondaryColor: '#EAB308', stadium: 'Harare Sports Club, Harare', captain: 'S. Raza', coach: 'J. Sammons', iccRanking: { t20i: 12, odi: 12, test: 12 }, winPct: 39.4, form: ['L', 'W', 'L', 'L', 'W'] },
  { shortName: 'SCO', name: 'Scotland', isNational: true, countryCode: 'GB', primaryColor: '#1E3A8A', secondaryColor: '#FFFFFF', stadium: 'The Oval, London', captain: 'R. Berrington', coach: 'D. Watson', iccRanking: { t20i: 13, odi: 13, test: 13 }, winPct: 48.2, form: ['W', 'L', 'W', 'L', 'W'] },
  { shortName: 'NED', name: 'Netherlands', isNational: true, countryCode: 'NL', primaryColor: '#EA580C', secondaryColor: '#1E3A8A', stadium: 'The Oval, London', captain: 'S. Edwards', coach: 'R. Cook', iccRanking: { t20i: 14, odi: 14, test: 14 }, winPct: 46.5, form: ['W', 'W', 'L', 'L', 'W'] },
  { shortName: 'NAM', name: 'Namibia', isNational: true, countryCode: 'NA', primaryColor: '#1D4ED8', secondaryColor: '#DC2626', stadium: 'The Wanderers Stadium, Johannesburg', captain: 'G. Erasmus', coach: 'P. de Bruyn', iccRanking: { t20i: 15, odi: 15, test: 15 }, winPct: 51.0, form: ['W', 'L', 'W', 'W', 'L'] },
  { shortName: 'NEP', name: 'Nepal', isNational: true, countryCode: 'NP', primaryColor: '#B91C1C', secondaryColor: '#1D4ED8', stadium: 'Eden Gardens, Kolkata', captain: 'R. Paudel', coach: 'M. Desai', iccRanking: { t20i: 16, odi: 16, test: 16 }, winPct: 54.0, form: ['W', 'W', 'L', 'W', 'W'] },
  { shortName: 'USA', name: 'United States', isNational: true, countryCode: 'US', primaryColor: '#1E3A8A', secondaryColor: '#EF4444', stadium: 'Kensington Oval, Bridgetown', captain: 'M. Patel', coach: 'S. Law', iccRanking: { t20i: 17, odi: 17, test: 17 }, winPct: 48.0, form: ['W', 'L', 'W', 'L', 'W'] },
];

export const TEAM_BY_SHORT = new Map<string, TeamInfo>(TEAMS.map((t) => [t.shortName, t]));

export function getTeamInfo(shortOrName: string): TeamInfo {
  const byShort = TEAM_BY_SHORT.get(shortOrName.toUpperCase());
  if (byShort) return byShort;
  const byName = TEAMS.find((t) => t.name.toLowerCase() === shortOrName.toLowerCase());
  return byName ?? TEAMS[0];
}
