export interface StadiumInfo {
  id: string;
  name: string;
  city: string;
  country: string;
  capacity: number;
  avgFirstInningsScore: number;
  pitchType: 'Batting Friendly' | 'Balanced' | 'Pace & Bounce' | 'Spin Friendly';
}

export const STADIUMS: StadiumInfo[] = [
  { id: 'lords', name: "Lord's Cricket Ground", city: 'London', country: 'England', capacity: 31100, avgFirstInningsScore: 162, pitchType: 'Balanced' },
  { id: 'oval', name: 'The Oval', city: 'London', country: 'England', capacity: 27500, avgFirstInningsScore: 172, pitchType: 'Batting Friendly' },
  { id: 'mcg', name: 'Melbourne Cricket Ground', city: 'Melbourne', country: 'Australia', capacity: 100024, avgFirstInningsScore: 164, pitchType: 'Pace & Bounce' },
  { id: 'scg', name: 'Sydney Cricket Ground', city: 'Sydney', country: 'Australia', capacity: 48000, avgFirstInningsScore: 168, pitchType: 'Balanced' },
  { id: 'adelaide', name: 'Adelaide Oval', city: 'Adelaide', country: 'Australia', capacity: 53583, avgFirstInningsScore: 171, pitchType: 'Batting Friendly' },
  { id: 'eden-park', name: 'Eden Park', city: 'Auckland', country: 'New Zealand', capacity: 50000, avgFirstInningsScore: 178, pitchType: 'Batting Friendly' },
  { id: 'basin', name: 'Basin Reserve', city: 'Wellington', country: 'New Zealand', capacity: 11600, avgFirstInningsScore: 160, pitchType: 'Pace & Bounce' },
  { id: 'gaddafi', name: 'Gaddafi Stadium', city: 'Lahore', country: 'Pakistan', capacity: 27000, avgFirstInningsScore: 178, pitchType: 'Batting Friendly' },
  { id: 'karachi', name: 'National Stadium Karachi', city: 'Karachi', country: 'Pakistan', capacity: 34228, avgFirstInningsScore: 174, pitchType: 'Batting Friendly' },
  { id: 'wankhede', name: 'Wankhede Stadium', city: 'Mumbai', country: 'India', capacity: 33108, avgFirstInningsScore: 181, pitchType: 'Batting Friendly' },
  { id: 'narendra-modi', name: 'Narendra Modi Stadium', city: 'Ahmedabad', country: 'India', capacity: 132000, avgFirstInningsScore: 175, pitchType: 'Balanced' },
  { id: 'eden', name: 'Eden Gardens', city: 'Kolkata', country: 'India', capacity: 68000, avgFirstInningsScore: 179, pitchType: 'Batting Friendly' },
  { id: 'chinnaswamy', name: 'M. Chinnaswamy Stadium', city: 'Bengaluru', country: 'India', capacity: 40000, avgFirstInningsScore: 192, pitchType: 'Batting Friendly' },
  { id: 'chepauk', name: 'M. A. Chidambaram Stadium', city: 'Chennai', country: 'India', capacity: 38200, avgFirstInningsScore: 161, pitchType: 'Spin Friendly' },
  { id: 'wanderers', name: 'The Wanderers Stadium', city: 'Johannesburg', country: 'South Africa', capacity: 34000, avgFirstInningsScore: 176, pitchType: 'Pace & Bounce' },
  { id: 'premadasa', name: 'R. Premadasa Stadium', city: 'Colombo', country: 'Sri Lanka', capacity: 35000, avgFirstInningsScore: 158, pitchType: 'Spin Friendly' },
  { id: 'kensington', name: 'Kensington Oval', city: 'Bridgetown', country: 'West Indies', capacity: 28000, avgFirstInningsScore: 166, pitchType: 'Balanced' },
  { id: 'dubai', name: 'Dubai International Stadium', city: 'Dubai', country: 'UAE', capacity: 25000, avgFirstInningsScore: 163, pitchType: 'Balanced' },
  { id: 'dhaka', name: 'Shere Bangla National Stadium', city: 'Dhaka', country: 'Bangladesh', capacity: 26000, avgFirstInningsScore: 149, pitchType: 'Spin Friendly' },
  { id: 'harare', name: 'Harare Sports Club', city: 'Harare', country: 'Zimbabwe', capacity: 10000, avgFirstInningsScore: 159, pitchType: 'Balanced' },
];

const TOURNAMENT_COUNTRIES: Record<string, string[]> = {
  'asia-cup': ['UAE', 'Sri Lanka', 'India', 'Bangladesh', 'Pakistan'],
  'icc-wc': ['South Africa'],
  'champions-trophy': ['Pakistan', 'UAE'],
};

/** Returns host-appropriate international stadiums for a tournament. */
export function getStadiumsForTournament(tournamentId: string): StadiumInfo[] {
  const allowed = TOURNAMENT_COUNTRIES[tournamentId];
  if (!allowed || allowed.length === 0) return STADIUMS;
  const matched = STADIUMS.filter((s) => allowed.includes(s.country));
  return matched.length > 0 ? matched : STADIUMS;
}

export function isStadiumValidForTournament(venueName: string, tournamentId: string): boolean {
  const allowed = TOURNAMENT_COUNTRIES[tournamentId];
  if (!allowed || allowed.length === 0) return true;
  const stadium = STADIUMS.find((s) => s.name === venueName);
  return stadium ? allowed.includes(stadium.country) : true;
}
