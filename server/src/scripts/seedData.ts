import { CATALOG_MATCHES, type CatalogMatch } from '../data/catalogGenerator';
import { auditCatalogMatches, maxOversForFormat } from '../data/matchValidator';
import { PLAYERS, type PlayerProfile } from '../data/players';
import { STADIUMS } from '../data/stadiums';
import { TEAMS, type TeamInfo } from '../data/teams';
import { SIMULATED_SEASON_DATE, TOURNAMENTS } from '../data/tournaments';

export interface SeedBundle {
  internationalTeams: TeamInfo[];
  franchiseTeams: TeamInfo[];
  teams: TeamInfo[];
  players: Array<PlayerProfile & { country: string; avatarUrl: string | null }>;
  stadiums: typeof STADIUMS;
  tournaments: typeof TOURNAMENTS;
  completedMatches: CatalogMatch[];
  upcomingMatches: CatalogMatch[];
  liveMatches: CatalogMatch[];
  matches: CatalogMatch[];
}

function cloneWithId(template: CatalogMatch, newId: string, dateOffsetDays: number): CatalogMatch {
  const newDate = new Date(SIMULATED_SEASON_DATE.getTime() + dateOffsetDays * 86_400_000);
  return {
    ...structuredClone(template),
    id: newId,
    date: newDate.toISOString(),
  };
}

/** Builds a pure international-cricket seed bundle passing 100% validation. */
export function buildSeedBundle(): SeedBundle {
  const internationalTeams = TEAMS.filter((t) => t.isNational); // 17 international teams
  const franchiseTeams: TeamInfo[] = []; // Zero IPL / franchise teams
  const teams = internationalTeams;

  const players = PLAYERS.map((p) => ({
    ...p,
    country: p.teamName,
    avatarUrl: null as string | null,
  }));

  const existingCompleted = CATALOG_MATCHES.filter((m) => m.status === 'completed');
  const existingUpcoming = CATALOG_MATCHES.filter((m) => m.status === 'upcoming');
  const existingLive = CATALOG_MATCHES.filter((m) => m.status === 'live');

  const completedPool: CatalogMatch[] = [...existingCompleted];
  let idx = 0;
  while (completedPool.length < 100 && existingCompleted.length > 0) {
    const src = existingCompleted[idx % existingCompleted.length];
    completedPool.push(cloneWithId(src, `seed-comp-${completedPool.length + 1}`, -(completedPool.length + 5) * 2));
    idx += 1;
  }

  const upcomingPool = existingUpcoming.slice(0, 10);
  const livePool = existingLive.slice(0, 5);

  const allCandidates = [...completedPool, ...upcomingPool, ...livePool].filter((m) => {
    const maxOvers = maxOversForFormat(m.format);
    return m.innings.every((inn) => {
      const [ov = '0'] = inn.overs.split('.');
      return (Number.parseInt(ov, 10) || 0) <= maxOvers && inn.wickets <= 10;
    });
  });

  const { validMatches } = auditCatalogMatches(allCandidates, false);

  return {
    internationalTeams,
    franchiseTeams,
    teams,
    players,
    stadiums: STADIUMS,
    tournaments: TOURNAMENTS,
    completedMatches: validMatches.filter((m) => m.status === 'completed'),
    upcomingMatches: validMatches.filter((m) => m.status === 'upcoming'),
    liveMatches: validMatches.filter((m) => m.status === 'live'),
    matches: validMatches,
  };
}
