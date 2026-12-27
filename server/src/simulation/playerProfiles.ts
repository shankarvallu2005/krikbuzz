export interface PlayerAttributes {
  name: string;
  role: 'opener' | 'top_order' | 'middle_order' | 'all_rounder' | 'keeper' | 'bowler';
  batting: number; // 0-100
  bowling: number; // 0-100
  aggression: number; // 0-100
  wicketChance: number; // multiplier around 1.0 (lower = safer)
}

export interface TeamSquad {
  name: string;
  shortName: string;
  players: PlayerAttributes[];
}

export const TEAM_SQUADS: Record<string, TeamSquad> = {
  IND: {
    name: 'India',
    shortName: 'IND',
    players: [
      { name: 'A. Sharma', role: 'opener', batting: 88, bowling: 22, aggression: 84, wicketChance: 0.92 },
      { name: 'R. Kohli', role: 'top_order', batting: 93, bowling: 18, aggression: 76, wicketChance: 0.72 },
      { name: 'S. Yadav', role: 'top_order', batting: 90, bowling: 15, aggression: 92, wicketChance: 0.95 },
      { name: 'K. Rahul', role: 'keeper', batting: 84, bowling: 10, aggression: 72, wicketChance: 0.85 },
      { name: 'H. Pandya', role: 'all_rounder', batting: 80, bowling: 76, aggression: 88, wicketChance: 1.05 },
      { name: 'R. Jadeja', role: 'all_rounder', batting: 74, bowling: 80, aggression: 74, wicketChance: 0.96 },
      { name: 'D. Karthik', role: 'middle_order', batting: 72, bowling: 10, aggression: 85, wicketChance: 1.08 },
      { name: 'A. Patel', role: 'all_rounder', batting: 64, bowling: 79, aggression: 68, wicketChance: 1.15 },
      { name: 'M. Iyer', role: 'bowler', batting: 42, bowling: 82, aggression: 45, wicketChance: 1.4 },
      { name: 'M. Siraj', role: 'bowler', batting: 30, bowling: 84, aggression: 40, wicketChance: 1.55 },
      { name: 'J. Bumrah', role: 'bowler', batting: 28, bowling: 95, aggression: 38, wicketChance: 1.6 },
    ],
  },
  AUS: {
    name: 'Australia',
    shortName: 'AUS',
    players: [
      { name: 'T. Head', role: 'opener', batting: 88, bowling: 30, aggression: 91, wicketChance: 0.98 },
      { name: 'D. Warner', role: 'opener', batting: 87, bowling: 12, aggression: 86, wicketChance: 0.9 },
      { name: 'M. Marsh', role: 'top_order', batting: 83, bowling: 62, aggression: 82, wicketChance: 0.94 },
      { name: 'S. Smith', role: 'middle_order', batting: 86, bowling: 20, aggression: 64, wicketChance: 0.78 },
      { name: 'G. Maxwell', role: 'all_rounder', batting: 84, bowling: 68, aggression: 94, wicketChance: 1.12 },
      { name: 'J. Inglis', role: 'keeper', batting: 77, bowling: 10, aggression: 78, wicketChance: 1.0 },
      { name: 'M. Stoinis', role: 'all_rounder', batting: 76, bowling: 70, aggression: 84, wicketChance: 1.05 },
      { name: 'P. Cummins', role: 'bowler', batting: 56, bowling: 88, aggression: 55, wicketChance: 1.25 },
      { name: 'M. Starc', role: 'bowler', batting: 48, bowling: 90, aggression: 60, wicketChance: 1.38 },
      { name: 'A. Zampa', role: 'bowler', batting: 28, bowling: 86, aggression: 35, wicketChance: 1.55 },
      { name: 'J. Hazlewood', role: 'bowler', batting: 24, bowling: 89, aggression: 30, wicketChance: 1.62 },
    ],
  },
  ENG: {
    name: 'England',
    shortName: 'ENG',
    players: [
      { name: 'J. Buttler', role: 'keeper', batting: 91, bowling: 10, aggression: 88, wicketChance: 0.88 },
      { name: 'P. Salt', role: 'opener', batting: 84, bowling: 12, aggression: 92, wicketChance: 1.02 },
      { name: 'H. Brook', role: 'top_order', batting: 85, bowling: 15, aggression: 85, wicketChance: 0.9 },
      { name: 'L. Livingstone', role: 'all_rounder', batting: 79, bowling: 65, aggression: 90, wicketChance: 1.1 },
      { name: 'M. Ali', role: 'all_rounder', batting: 72, bowling: 72, aggression: 78, wicketChance: 1.05 },
      { name: 'S. Curran', role: 'all_rounder', batting: 70, bowling: 80, aggression: 74, wicketChance: 1.08 },
      { name: 'J. Archer', role: 'bowler', batting: 45, bowling: 88, aggression: 55, wicketChance: 1.42 },
      { name: 'M. Wood', role: 'bowler', batting: 34, bowling: 86, aggression: 50, wicketChance: 1.5 },
      { name: 'A. Rashid', role: 'bowler', batting: 32, bowling: 87, aggression: 40, wicketChance: 1.52 },
      { name: 'R. Topley', role: 'bowler', batting: 26, bowling: 82, aggression: 35, wicketChance: 1.6 },
      { name: 'C. Jordan', role: 'bowler', batting: 38, bowling: 81, aggression: 48, wicketChance: 1.48 },
    ],
  },
  SA: {
    name: 'South Africa',
    shortName: 'SA',
    players: [
      { name: 'Q. de Kock', role: 'keeper', batting: 87, bowling: 10, aggression: 84, wicketChance: 0.9 },
      { name: 'R. Hendricks', role: 'opener', batting: 81, bowling: 12, aggression: 76, wicketChance: 0.92 },
      { name: 'A. Markram', role: 'top_order', batting: 84, bowling: 58, aggression: 78, wicketChance: 0.88 },
      { name: 'H. Klaasen', role: 'middle_order', batting: 90, bowling: 10, aggression: 93, wicketChance: 0.95 },
      { name: 'D. Miller', role: 'middle_order', batting: 84, bowling: 10, aggression: 88, wicketChance: 0.96 },
      { name: 'M. Jansen', role: 'all_rounder', batting: 64, bowling: 82, aggression: 70, wicketChance: 1.2 },
      { name: 'K. Maharaj', role: 'bowler', batting: 42, bowling: 83, aggression: 45, wicketChance: 1.42 },
      { name: 'K. Rabada', role: 'bowler', batting: 38, bowling: 90, aggression: 48, wicketChance: 1.48 },
      { name: 'A. Nortje', role: 'bowler', batting: 26, bowling: 88, aggression: 35, wicketChance: 1.6 },
      { name: 'T. Shamsi', role: 'bowler', batting: 24, bowling: 84, aggression: 30, wicketChance: 1.62 },
      { name: 'L. Ngidi', role: 'bowler', batting: 28, bowling: 83, aggression: 32, wicketChance: 1.58 },
    ],
  },
};

const DEFAULT_BATTER: PlayerAttributes = {
  name: 'Batter',
  role: 'middle_order',
  batting: 70,
  bowling: 20,
  aggression: 70,
  wicketChance: 1.0,
};

const DEFAULT_BOWLER: PlayerAttributes = {
  name: 'Bowler',
  role: 'bowler',
  batting: 35,
  bowling: 75,
  aggression: 45,
  wicketChance: 1.35,
};

export function getSquad(shortName: string): PlayerAttributes[] {
  return TEAM_SQUADS[shortName]?.players ?? TEAM_SQUADS.IND.players;
}

export function getBowlingAttack(shortName: string): PlayerAttributes[] {
  const squad = getSquad(shortName);
  const bowlers = squad.filter((p) => p.role === 'bowler' || p.role === 'all_rounder');
  return bowlers.length >= 4 ? bowlers : squad.slice(-5);
}

export function getPlayerAttributes(shortName: string, name: string): PlayerAttributes {
  const squad = getSquad(shortName);
  return squad.find((p) => p.name === name) ?? { ...(squad.some((p) => p.role === 'bowler' && p.name === name) ? DEFAULT_BOWLER : DEFAULT_BATTER), name };
}

export function getNextBatterName(
  shortName: string,
  dismissed: Set<string>,
  atCrease: Set<string>,
): string | null {
  const squad = getSquad(shortName);
  for (const player of squad) {
    if (!dismissed.has(player.name) && !atCrease.has(player.name)) {
      return player.name;
    }
  }
  return null;
}

export function getNextBowlerName(shortName: string, currentBowler: string): string {
  const attack = getBowlingAttack(shortName);
  const idx = attack.findIndex((p) => p.name === currentBowler);
  return attack[(idx + 1) % attack.length].name;
}
