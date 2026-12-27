export interface TournamentStanding {
  teamShort: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  nr: number;
  points: number;
  nrr: string;
  form: Array<'W' | 'L' | 'N'>;
}

export interface TournamentInfo {
  id: string;
  name: string;
  shortName: string;
  season: string;
  status: 'Live' | 'Upcoming' | 'Completed';
  format: 'T20' | 'ODI' | 'Test';
  category: 'ICC' | 'Bilateral';
  teams: string[];
  groups?: Array<{ name: string; standings: TournamentStanding[] }>;
  standings: TournamentStanding[];
  playoffs?: Array<{ stage: string; teamA: string; teamB: string; status: string }>;
}

// Single simulated platform clock: April 15, 2027
export const SIMULATED_SEASON_DATE = new Date('2027-04-15T14:00:00.000Z');
export const SIMULATED_SEASON_LABEL = 'April 2027';

function makeStandings(teamShorts: Array<[string, string, number, number, string, Array<'W' | 'L' | 'N'>]>): TournamentStanding[] {
  return teamShorts.map(([teamShort, teamName, won, lost, nrr, form]) => ({
    teamShort,
    teamName,
    played: won + lost,
    won,
    lost,
    nr: 0,
    points: won * 2,
    nrr,
    form,
  }));
}

export const TOURNAMENTS: TournamentInfo[] = [
  {
    id: 'wtc-2027',
    name: 'ICC World Test Championship',
    shortName: 'WTC 2025-27',
    season: '2025-27',
    status: 'Live',
    format: 'Test',
    category: 'ICC',
    teams: ['AUS', 'IND', 'SA', 'ENG', 'NZ', 'SL', 'PAK', 'WI', 'BAN'],
    standings: makeStandings([
      ['AUS', 'Australia', 9, 3, '64.3%', ['W', 'W', 'L', 'W', 'W']],
      ['IND', 'India', 8, 4, '58.8%', ['W', 'L', 'W', 'W', 'L']],
      ['SA', 'South Africa', 7, 3, '55.6%', ['W', 'W', 'L', 'W', 'W']],
      ['ENG', 'England', 7, 5, '50.0%', ['L', 'W', 'L', 'W', 'W']],
      ['NZ', 'New Zealand', 6, 5, '47.9%', ['W', 'L', 'W', 'L', 'W']],
    ]),
    playoffs: [
      { stage: 'Final', teamA: 'AUS', teamB: 'IND', status: 'June 2027 · Lord\'s' },
    ],
  },
  {
    id: 'bilateral-t20i',
    name: 'Bilateral T20I Series',
    shortName: 'T20I 2027',
    season: '2027',
    status: 'Live',
    format: 'T20',
    category: 'Bilateral',
    teams: ['IND', 'AUS', 'ENG', 'SA', 'PAK', 'NZ', 'SL', 'BAN', 'WI', 'AFG'],
    standings: makeStandings([
      ['IND', 'India', 4, 1, '+1.240', ['W', 'W', 'L', 'W', 'W']],
      ['AUS', 'Australia', 3, 2, '+0.520', ['W', 'L', 'W', 'W', 'L']],
      ['ENG', 'England', 3, 2, '+0.390', ['L', 'W', 'W', 'L', 'W']],
      ['SA', 'South Africa', 2, 3, '-0.180', ['W', 'L', 'L', 'W', 'L']],
    ]),
  },
  {
    id: 'tri-series',
    name: 'International Tri-Series',
    shortName: 'Tri-Series',
    season: '2027',
    status: 'Live',
    format: 'ODI',
    category: 'Bilateral',
    teams: ['PAK', 'NZ', 'SA'],
    standings: makeStandings([
      ['NZ', 'New Zealand', 2, 1, '+0.710', ['W', 'L', 'W']],
      ['PAK', 'Pakistan', 2, 1, '+0.420', ['W', 'W', 'L']],
      ['SA', 'South Africa', 1, 2, '-0.540', ['L', 'W', 'L']],
    ]),
    playoffs: [
      { stage: 'Final', teamA: 'NZ', teamB: 'PAK', status: 'Live Series' },
    ],
  },
  {
    id: 'asia-cup',
    name: 'Asia Cup',
    shortName: 'Asia Cup 2027',
    season: '2027',
    status: 'Upcoming',
    format: 'T20',
    category: 'ICC',
    teams: ['IND', 'PAK', 'SL', 'BAN', 'AFG', 'NEP'],
    standings: makeStandings([
      ['IND', 'India', 0, 0, '0.000', []],
      ['PAK', 'Pakistan', 0, 0, '0.000', []],
      ['SL', 'Sri Lanka', 0, 0, '0.000', []],
      ['BAN', 'Bangladesh', 0, 0, '0.000', []],
      ['AFG', 'Afghanistan', 0, 0, '0.000', []],
      ['NEP', 'Nepal', 0, 0, '0.000', []],
    ]),
  },
  {
    id: 'icc-wc',
    name: 'ICC Cricket World Cup',
    shortName: 'WC 2027',
    season: '2027',
    status: 'Upcoming',
    format: 'ODI',
    category: 'ICC',
    teams: ['IND', 'AUS', 'SA', 'NZ', 'ENG', 'PAK', 'SL', 'AFG', 'WI', 'BAN', 'ZIM', 'IRE'],
    standings: makeStandings([
      ['IND', 'India', 0, 0, '0.000', []],
      ['AUS', 'Australia', 0, 0, '0.000', []],
      ['SA', 'South Africa', 0, 0, '0.000', []],
      ['ENG', 'England', 0, 0, '0.000', []],
    ]),
  },
  {
    id: 'bilateral-odi',
    name: 'Bilateral ODI Series',
    shortName: 'ODI 2027',
    season: '2027',
    status: 'Upcoming',
    format: 'ODI',
    category: 'Bilateral',
    teams: ['IND', 'AUS', 'ENG', 'SA', 'NZ', 'SL', 'PAK', 'WI'],
    standings: makeStandings([
      ['IND', 'India', 0, 0, '0.000', []],
      ['AUS', 'Australia', 0, 0, '0.000', []],
    ]),
  },
  {
    id: 'icc-t20-wc',
    name: 'ICC T20 World Cup',
    shortName: 'T20 WC 2026',
    season: '2026',
    status: 'Completed',
    format: 'T20',
    category: 'ICC',
    teams: ['IND', 'PAK', 'USA', 'IRE', 'AUS', 'ENG', 'SA', 'NZ', 'WI', 'SL', 'BAN', 'AFG', 'NED', 'SCO', 'NAM', 'NEP'],
    groups: [
      {
        name: 'Group A',
        standings: makeStandings([
          ['IND', 'India', 4, 0, '+1.842', ['W', 'W', 'W', 'W']],
          ['USA', 'United States', 3, 1, '+0.612', ['W', 'W', 'L', 'W']],
          ['PAK', 'Pakistan', 2, 2, '+0.145', ['L', 'L', 'W', 'W']],
          ['IRE', 'Ireland', 1, 3, '-0.892', ['L', 'W', 'L', 'L']],
        ]),
      },
      {
        name: 'Group B',
        standings: makeStandings([
          ['AUS', 'Australia', 4, 0, '+1.530', ['W', 'W', 'W', 'W']],
          ['ENG', 'England', 3, 1, '+0.910', ['W', 'L', 'W', 'W']],
          ['SA', 'South Africa', 2, 2, '+0.204', ['W', 'W', 'L', 'L']],
          ['NZ', 'New Zealand', 1, 3, '-0.640', ['L', 'L', 'W', 'L']],
        ]),
      },
    ],
    standings: makeStandings([
      ['IND', 'India', 4, 0, '+1.842', ['W', 'W', 'W', 'W']],
      ['AUS', 'Australia', 4, 0, '+1.530', ['W', 'W', 'W', 'W']],
      ['ENG', 'England', 3, 1, '+0.910', ['W', 'L', 'W', 'W']],
      ['SA', 'South Africa', 2, 2, '+0.204', ['W', 'W', 'L', 'L']],
    ]),
    playoffs: [
      { stage: 'Semi-Final 1', teamA: 'IND', teamB: 'ENG', status: 'Completed' },
      { stage: 'Semi-Final 2', teamA: 'AUS', teamB: 'SA', status: 'Completed' },
      { stage: 'Final', teamA: 'IND', teamB: 'AUS', status: 'Completed' },
    ],
  },
  {
    id: 'champions-trophy',
    name: 'ICC Champions Trophy',
    shortName: 'CT 2026',
    season: '2026',
    status: 'Completed',
    format: 'ODI',
    category: 'ICC',
    teams: ['IND', 'PAK', 'NZ', 'BAN', 'AUS', 'ENG', 'SA', 'AFG'],
    standings: makeStandings([
      ['IND', 'India', 3, 0, '+1.120', ['W', 'W', 'W']],
      ['NZ', 'New Zealand', 2, 1, '+0.480', ['W', 'W', 'L']],
      ['SA', 'South Africa', 2, 1, '+0.320', ['W', 'L', 'W']],
      ['AUS', 'Australia', 1, 2, '-0.210', ['L', 'W', 'L']],
    ]),
  },
  {
    id: 'bilateral-test',
    name: 'Bilateral Test Series',
    shortName: 'Test 2026',
    season: '2026',
    status: 'Completed',
    format: 'Test',
    category: 'Bilateral',
    teams: ['IND', 'AUS', 'ENG', 'SA', 'NZ', 'SL', 'PAK', 'WI', 'ZIM'],
    standings: makeStandings([
      ['IND', 'India', 3, 1, '75.0%', ['W', 'W', 'L', 'W']],
      ['AUS', 'Australia', 3, 2, '60.0%', ['W', 'L', 'W', 'W', 'L']],
      ['ENG', 'England', 2, 2, '50.0%', ['L', 'W', 'L', 'W']],
    ]),
  },
];
