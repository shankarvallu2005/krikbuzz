import { TEAMS } from './teams';

export type PlayerRole = 'Batter' | 'All-Rounder' | 'Wicketkeeper' | 'Bowler';

export interface PlayerProfile {
  id: string;
  name: string;
  teamShort: string;
  teamName: string;
  role: PlayerRole;
  battingStyle: 'Right-hand bat' | 'Left-hand bat';
  bowlingStyle: string;
  age: number;
  jerseyNumber: number;
  iccRanking: number;
  careerRuns: number;
  strikeRate: number;
  average: number;
  highestScore: number;
  fifties: number;
  hundreds: number;
  wickets: number;
  economy: number;
  bestBowling: string;
  recentForm: number[];
}

const REAL_ROSTERS: Record<string, string[]> = {
  IND: ['Rohit Sharma', 'Virat Kohli', 'Suryakumar Yadav', 'Shubman Gill', 'Yashasvi Jaiswal', 'KL Rahul', 'Rishabh Pant', 'Hardik Pandya', 'Ravindra Jadeja', 'Axar Patel', 'Jasprit Bumrah', 'Kuldeep Yadav', 'Mohammed Siraj', 'Mohammed Shami', 'Arshdeep Singh'],
  AUS: ['Travis Head', 'David Warner', 'Steve Smith', 'Marnus Labuschagne', 'Usman Khawaja', 'Josh Inglis', 'Alex Carey', 'Mitchell Marsh', 'Glenn Maxwell', 'Marcus Stoinis', 'Cameron Green', 'Pat Cummins', 'Mitchell Starc', 'Josh Hazlewood', 'Adam Zampa'],
  ENG: ['Jos Buttler', 'Phil Salt', 'Harry Brook', 'Joe Root', 'Ben Duckett', 'Zak Crawley', 'Jonny Bairstow', 'Ben Stokes', 'Liam Livingstone', 'Moeen Ali', 'Sam Curran', 'Jofra Archer', 'Mark Wood', 'Adil Rashid', 'Chris Woakes'],
  SA: ['Quinton de Kock', 'Heinrich Klaasen', 'Aiden Markram', 'Temba Bavuma', 'David Miller', 'Tristan Stubbs', 'Rassie van der Dussen', 'Marco Jansen', 'Kagiso Rabada', 'Anrich Nortje', 'Keshav Maharaj', 'Tabraiz Shamsi', 'Lungi Ngidi', 'Gerald Coetzee'],
  NZ: ['Devon Conway', 'Kane Williamson', 'Rachin Ravindra', 'Daryl Mitchell', 'Glenn Phillips', 'Tom Latham', 'Will Young', 'Mitchell Santner', 'Michael Bracewell', 'Trent Boult', 'Lockie Ferguson', 'Matt Henry', 'Tim Southee', 'Kyle Jamieson'],
  WI: ['Nicholas Pooran', 'Shai Hope', 'Rovman Powell', 'Shimron Hetmyer', 'Brandon King', 'Johnson Charles', 'Andre Russell', 'Jason Holder', 'Romario Shepherd', 'Roston Chase', 'Akeal Hosein', 'Alzarri Joseph', 'Gudakesh Motie', 'Shamar Joseph'],
  PAK: ['Babar Azam', 'Mohammad Rizwan', 'Fakhar Zaman', 'Saim Ayub', 'Saud Shakeel', 'Salman Agha', 'Shadab Khan', 'Iftikhar Ahmed', 'Imad Wasim', 'Shaheen Afridi', 'Haris Rauf', 'Naseem Shah', 'Abrar Ahmed'],
  SL: ['Pathum Nissanka', 'Kusal Mendis', 'Charith Asalanka', 'Kamindu Mendis', 'Dimuth Karunaratne', 'Angelo Mathews', 'Wanindu Hasaranga', 'Dasun Shanaka', 'Dhananjaya de Silva', 'Maheesh Theekshana', 'Matheesha Pathirana', 'Dushmantha Chameera', 'Asitha Fernando'],
  BAN: ['Litton Das', 'Najmul Shanto', 'Tanzid Hasan', 'Mushfiqur Rahim', 'Towhid Hridoy', 'Shakib Al Hasan', 'Mahmudullah', 'Mehidy Hasan Miraz', 'Taskin Ahmed', 'Mustafizur Rahman', 'Shoriful Islam', 'Rishad Hossain', 'Taijul Islam'],
  AFG: ['Rahmanullah Gurbaz', 'Ibrahim Zadran', 'Hashmatullah Shahidi', 'Azmatullah Omarzai', 'Mohammad Nabi', 'Gulbadin Naib', 'Karim Janat', 'Rashid Khan', 'Fazalhaq Farooqi', 'Naveen-ul-Haq', 'Mujeeb Ur Rahman', 'Noor Ahmad'],
  IRE: ['Paul Stirling', 'Andy Balbirnie', 'Lorcan Tucker', 'Harry Tector', 'Curtis Campher', 'George Dockrell', 'Mark Adair', 'Josh Little', 'Barry McCarthy', 'Craig Young', 'Ben White'],
  ZIM: ['Sikandar Raza', 'Craig Ervine', 'Sean Williams', 'Tadiwanashe Marumani', 'Ryan Burl', 'Blessing Muzarabani', 'Richard Ngarava', 'Wellington Masakadza', 'Luke Jongwe', 'Wessly Madhevere'],
  SCO: ['Richie Berrington', 'George Munsey', 'Brandon McMullen', 'Matthew Cross', 'Michael Leask', 'Mark Watt', 'Brad Wheal', 'Chris Greaves', 'Safyaan Sharif', 'Chris Sole'],
  NED: ['Scott Edwards', 'Max ODowd', 'Vikramjit Singh', 'Sybrand Engelbrecht', 'Bas de Leede', 'Logan van Beek', 'Paul van Meekeren', 'Aryan Dutt', 'Roelof van der Merwe', 'Teja Nidamanuru'],
  NAM: ['Gerhard Erasmus', 'Zane Green', 'Nikolaas Davin', 'JJ Smit', 'Jan Frylinck', 'Ruben Trumpelmann', 'Bernard Scholtz', 'David Wiese', 'Michael van Lingen'],
  NEP: ['Rohit Paudel', 'Kushal Bhurtel', 'Aasif Sheikh', 'Dipendra Singh Airee', 'Sompal Kami', 'Karan KC', 'Sandeep Lamichhane', 'Lalit Rajbanshi', 'Gulsan Jha'],
  USA: ['Monank Patel', 'Aaron Jones', 'Andries Gous', 'Nitish Kumar', 'Steven Taylor', 'Corey Anderson', 'Harmeet Singh', 'Shadley van Schalkwyk', 'Saurabh Netravalkar', 'Ali Khan', 'Jasdeep Singh'],
};

const BOWLING_STYLES = [
  'Right-arm fast',
  'Right-arm fast-medium',
  'Left-arm fast',
  'Right-arm offbreak',
  'Right-arm legbreak',
  'Slow left-arm orthodox',
];

const GENUINE_ROLES: Record<string, PlayerRole> = {
  // Batters
  'Rohit Sharma': 'Batter', 'Virat Kohli': 'Batter', 'Suryakumar Yadav': 'Batter', 'Shubman Gill': 'Batter', 'Yashasvi Jaiswal': 'Batter',
  'Travis Head': 'Batter', 'David Warner': 'Batter', 'Steve Smith': 'Batter', 'Marnus Labuschagne': 'Batter', 'Usman Khawaja': 'Batter',
  'Harry Brook': 'Batter', 'Joe Root': 'Batter', 'Ben Duckett': 'Batter', 'Zak Crawley': 'Batter',
  'Temba Bavuma': 'Batter', 'David Miller': 'Batter', 'Rassie van der Dussen': 'Batter',
  'Kane Williamson': 'Batter', 'Daryl Mitchell': 'Batter', 'Will Young': 'Batter',
  'Rovman Powell': 'Batter', 'Shimron Hetmyer': 'Batter', 'Brandon King': 'Batter',
  'Babar Azam': 'Batter', 'Fakhar Zaman': 'Batter', 'Saim Ayub': 'Batter', 'Saud Shakeel': 'Batter', 'Iftikhar Ahmed': 'Batter',
  'Pathum Nissanka': 'Batter', 'Charith Asalanka': 'Batter', 'Dimuth Karunaratne': 'Batter',
  'Najmul Shanto': 'Batter', 'Towhid Hridoy': 'Batter', 'Tanzid Hasan': 'Batter',
  'Ibrahim Zadran': 'Batter', 'Hashmatullah Shahidi': 'Batter',
  'Paul Stirling': 'Batter', 'Andy Balbirnie': 'Batter', 'Harry Tector': 'Batter',
  'Craig Ervine': 'Batter', 'Richie Berrington': 'Batter', 'George Munsey': 'Batter',
  'Max ODowd': 'Batter', 'Vikramjit Singh': 'Batter', 'Sybrand Engelbrecht': 'Batter', 'Teja Nidamanuru': 'Batter',
  'Nikolaas Davin': 'Batter', 'Michael van Lingen': 'Batter',
  'Rohit Paudel': 'Batter', 'Kushal Bhurtel': 'Batter', 'Aaron Jones': 'Batter', 'Nitish Kumar': 'Batter', 'Steven Taylor': 'Batter',
  // Wicketkeepers
  'KL Rahul': 'Wicketkeeper', 'Rishabh Pant': 'Wicketkeeper', 'Josh Inglis': 'Wicketkeeper', 'Alex Carey': 'Wicketkeeper',
  'Jos Buttler': 'Wicketkeeper', 'Phil Salt': 'Wicketkeeper', 'Jonny Bairstow': 'Wicketkeeper',
  'Quinton de Kock': 'Wicketkeeper', 'Heinrich Klaasen': 'Wicketkeeper', 'Tristan Stubbs': 'Wicketkeeper',
  'Devon Conway': 'Wicketkeeper', 'Tom Latham': 'Wicketkeeper',
  'Nicholas Pooran': 'Wicketkeeper', 'Shai Hope': 'Wicketkeeper', 'Johnson Charles': 'Wicketkeeper',
  'Mohammad Rizwan': 'Wicketkeeper', 'Kusal Mendis': 'Wicketkeeper', 'Litton Das': 'Wicketkeeper', 'Mushfiqur Rahim': 'Wicketkeeper',
  'Rahmanullah Gurbaz': 'Wicketkeeper', 'Lorcan Tucker': 'Wicketkeeper', 'Tadiwanashe Marumani': 'Wicketkeeper',
  'Matthew Cross': 'Wicketkeeper', 'Scott Edwards': 'Wicketkeeper', 'Zane Green': 'Wicketkeeper', 'Aasif Sheikh': 'Wicketkeeper',
  'Monank Patel': 'Wicketkeeper', 'Andries Gous': 'Wicketkeeper',
  // All-Rounders
  'Hardik Pandya': 'All-Rounder', 'Ravindra Jadeja': 'All-Rounder', 'Axar Patel': 'All-Rounder',
  'Mitchell Marsh': 'All-Rounder', 'Glenn Maxwell': 'All-Rounder', 'Marcus Stoinis': 'All-Rounder', 'Cameron Green': 'All-Rounder',
  'Ben Stokes': 'All-Rounder', 'Liam Livingstone': 'All-Rounder', 'Moeen Ali': 'All-Rounder', 'Sam Curran': 'All-Rounder', 'Chris Woakes': 'All-Rounder',
  'Aiden Markram': 'All-Rounder', 'Marco Jansen': 'All-Rounder',
  'Rachin Ravindra': 'All-Rounder', 'Glenn Phillips': 'All-Rounder', 'Mitchell Santner': 'All-Rounder', 'Michael Bracewell': 'All-Rounder',
  'Andre Russell': 'All-Rounder', 'Jason Holder': 'All-Rounder', 'Romario Shepherd': 'All-Rounder', 'Roston Chase': 'All-Rounder',
  'Salman Agha': 'All-Rounder', 'Shadab Khan': 'All-Rounder', 'Imad Wasim': 'All-Rounder',
  'Kamindu Mendis': 'All-Rounder', 'Angelo Mathews': 'All-Rounder', 'Wanindu Hasaranga': 'All-Rounder', 'Dasun Shanaka': 'All-Rounder', 'Dhananjaya de Silva': 'All-Rounder',
  'Shakib Al Hasan': 'All-Rounder', 'Mahmudullah': 'All-Rounder', 'Mehidy Hasan Miraz': 'All-Rounder',
  'Azmatullah Omarzai': 'All-Rounder', 'Mohammad Nabi': 'All-Rounder', 'Gulbadin Naib': 'All-Rounder', 'Karim Janat': 'All-Rounder',
  'Curtis Campher': 'All-Rounder', 'George Dockrell': 'All-Rounder',
  'Sikandar Raza': 'All-Rounder', 'Sean Williams': 'All-Rounder', 'Ryan Burl': 'All-Rounder', 'Wessly Madhevere': 'All-Rounder',
  'Brandon McMullen': 'All-Rounder', 'Michael Leask': 'All-Rounder', 'Bas de Leede': 'All-Rounder', 'Roelof van der Merwe': 'All-Rounder',
  'Gerhard Erasmus': 'All-Rounder', 'JJ Smit': 'All-Rounder', 'Jan Frylinck': 'All-Rounder', 'David Wiese': 'All-Rounder',
  'Dipendra Singh Airee': 'All-Rounder', 'Gulsan Jha': 'All-Rounder',
  'Corey Anderson': 'All-Rounder', 'Harmeet Singh': 'All-Rounder', 'Shadley van Schalkwyk': 'All-Rounder',
  // Bowlers
  'Jasprit Bumrah': 'Bowler', 'Kuldeep Yadav': 'Bowler', 'Mohammed Siraj': 'Bowler', 'Mohammed Shami': 'Bowler', 'Arshdeep Singh': 'Bowler',
  'Pat Cummins': 'Bowler', 'Mitchell Starc': 'Bowler', 'Josh Hazlewood': 'Bowler', 'Adam Zampa': 'Bowler',
  'Jofra Archer': 'Bowler', 'Mark Wood': 'Bowler', 'Adil Rashid': 'Bowler',
  'Kagiso Rabada': 'Bowler', 'Anrich Nortje': 'Bowler', 'Keshav Maharaj': 'Bowler', 'Tabraiz Shamsi': 'Bowler', 'Lungi Ngidi': 'Bowler', 'Gerald Coetzee': 'Bowler',
  'Trent Boult': 'Bowler', 'Lockie Ferguson': 'Bowler', 'Matt Henry': 'Bowler', 'Tim Southee': 'Bowler', 'Kyle Jamieson': 'Bowler',
  'Akeal Hosein': 'Bowler', 'Alzarri Joseph': 'Bowler', 'Gudakesh Motie': 'Bowler', 'Shamar Joseph': 'Bowler',
  'Shaheen Afridi': 'Bowler', 'Haris Rauf': 'Bowler', 'Naseem Shah': 'Bowler', 'Abrar Ahmed': 'Bowler',
  'Maheesh Theekshana': 'Bowler', 'Matheesha Pathirana': 'Bowler', 'Dushmantha Chameera': 'Bowler', 'Asitha Fernando': 'Bowler',
  'Taskin Ahmed': 'Bowler', 'Mustafizur Rahman': 'Bowler', 'Shoriful Islam': 'Bowler', 'Rishad Hossain': 'Bowler', 'Taijul Islam': 'Bowler',
  'Rashid Khan': 'Bowler', 'Fazalhaq Farooqi': 'Bowler', 'Naveen-ul-Haq': 'Bowler', 'Mujeeb Ur Rahman': 'Bowler', 'Noor Ahmad': 'Bowler',
  'Mark Adair': 'Bowler', 'Josh Little': 'Bowler', 'Barry McCarthy': 'Bowler', 'Craig Young': 'Bowler', 'Ben White': 'Bowler',
  'Blessing Muzarabani': 'Bowler', 'Richard Ngarava': 'Bowler', 'Wellington Masakadza': 'Bowler', 'Luke Jongwe': 'Bowler',
  'Mark Watt': 'Bowler', 'Brad Wheal': 'Bowler', 'Chris Greaves': 'Bowler', 'Safyaan Sharif': 'Bowler', 'Chris Sole': 'Bowler',
  'Logan van Beek': 'Bowler', 'Paul van Meekeren': 'Bowler', 'Aryan Dutt': 'Bowler',
  'Ruben Trumpelmann': 'Bowler', 'Bernard Scholtz': 'Bowler',
  'Sompal Kami': 'Bowler', 'Karan KC': 'Bowler', 'Sandeep Lamichhane': 'Bowler', 'Lalit Rajbanshi': 'Bowler',
  'Saurabh Netravalkar': 'Bowler', 'Ali Khan': 'Bowler', 'Jasdeep Singh': 'Bowler',
};

const REAL_BAT_RANK_ORDER = [
  'Suryakumar Yadav', 'Travis Head', 'Phil Salt', 'Babar Azam', 'Mohammad Rizwan',
  'Jos Buttler', 'Virat Kohli', 'Rohit Sharma', 'Nicholas Pooran', 'Yashasvi Jaiswal',
];
const REAL_BOWL_RANK_ORDER = [
  'Jasprit Bumrah', 'Rashid Khan', 'Adam Zampa', 'Adil Rashid', 'Shaheen Afridi',
  'Kagiso Rabada', 'Josh Hazlewood', 'Trent Boult', 'Pat Cummins', 'Kuldeep Yadav',
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function slugify(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function buildPlayers(): PlayerProfile[] {
  const result: PlayerProfile[] = [];
  for (const team of TEAMS) {
    const names = REAL_ROSTERS[team.shortName] ?? [];
    names.forEach((name, idx) => {
      const seed = hashString(`${team.shortName}:${name}`);
      const role: PlayerRole = GENUINE_ROLES[name] ?? (idx < 4 ? 'Batter' : idx < 7 ? 'All-Rounder' : 'Bowler');
      const isBatFocused = role === 'Batter' || role === 'Wicketkeeper';
      const isBowlFocused = role === 'Bowler';
      const isAllRound = role === 'All-Rounder';

      const careerRuns = isBatFocused
        ? 2400 + (seed % 8500)
        : isAllRound
          ? 1200 + (seed % 3800)
          : 150 + (seed % 850);
      const strikeRate = Number(
        (isBatFocused ? 124 + (seed % 38) : isAllRound ? 128 + (seed % 34) : 82 + (seed % 38) + (seed % 9) / 10).toFixed(1),
      );
      const average = Number(
        (isBatFocused ? 31 + (seed % 22) : isAllRound ? 23 + (seed % 14) : 9 + (seed % 10) + (seed % 9) / 10).toFixed(1),
      );
      const highestScore = isBatFocused
        ? 92 + (seed % 104)
        : isAllRound
          ? 64 + (seed % 58)
          : 18 + (seed % 34);
      const hundreds = isBatFocused ? Math.floor((seed % 24) + 1) : isAllRound ? seed % 4 : 0;
      const fifties = isBatFocused ? 14 + (seed % 46) : isAllRound ? 6 + (seed % 18) : seed % 2;
      const wickets = isBowlFocused ? 55 + (seed % 185) : isAllRound ? 35 + (seed % 115) : seed % 12;
      const economy = Number((isBowlFocused ? 6.2 + ((seed % 22) / 10) : 7.1 + ((seed % 24) / 10)).toFixed(2));
      const bestW = isBowlFocused ? 4 + (seed % 3) : isAllRound ? 3 + (seed % 2) : 1;
      const bestR = 14 + (seed % 28);

      const batRankIdx = REAL_BAT_RANK_ORDER.indexOf(name);
      const bowlRankIdx = REAL_BOWL_RANK_ORDER.indexOf(name);
      const iccRanking =
        batRankIdx >= 0 ? batRankIdx + 1 : bowlRankIdx >= 0 ? bowlRankIdx + 1 : 12 + ((seed + idx * 7) % 88);

      result.push({
        id: `${team.shortName.toLowerCase()}-${slugify(name)}`,
        name,
        teamShort: team.shortName,
        teamName: team.name,
        role,
        battingStyle: seed % 4 === 0 ? 'Left-hand bat' : 'Right-hand bat',
        bowlingStyle: isBatFocused && seed % 2 === 0 ? 'Part-time offbreak' : BOWLING_STYLES[seed % BOWLING_STYLES.length],
        age: 22 + (seed % 14),
        jerseyNumber: 1 + (seed % 99),
        iccRanking,
        careerRuns,
        strikeRate,
        average,
        highestScore,
        fifties,
        hundreds,
        wickets,
        economy,
        bestBowling: wickets > 0 ? `${bestW}/${bestR}` : '—',
        recentForm: Array.from({ length: 5 }, (_, f) =>
          isBowlFocused ? (seed + f * 3) % 4 : 12 + ((seed + f * 17) % 68),
        ),
      });
    });
  }
  return result;
}

export const PLAYERS: PlayerProfile[] = buildPlayers();

export const PLAYERS_BY_TEAM = new Map<string, PlayerProfile[]>();
for (const p of PLAYERS) {
  const arr = PLAYERS_BY_TEAM.get(p.teamShort) ?? [];
  arr.push(p);
  PLAYERS_BY_TEAM.set(p.teamShort, arr);
}
