import { Router } from 'express';
import mongoose from 'mongoose';
import {
  CATALOG_MATCHES,
  CATALOG_NEWS,
  getRankings,
} from '../data/catalogGenerator';
import { PLAYERS, PLAYERS_BY_TEAM } from '../data/players';
import { STADIUMS } from '../data/stadiums';
import { TEAM_BY_SHORT, TEAMS } from '../data/teams';
import { TOURNAMENTS } from '../data/tournaments';
import { PlayerModel } from '../models/Player';
import { StadiumModel } from '../models/Stadium';
import { TeamModel } from '../models/Team';
import { TournamentModel } from '../models/Tournament';

export const catalogRouter = Router();

catalogRouter.get('/catalog/overview', async (_req, res) => {
  const counts = {
    teams: TEAMS.length,
    players: PLAYERS.length,
    stadiums: STADIUMS.length,
    tournaments: TOURNAMENTS.length,
    completedMatches: CATALOG_MATCHES.filter((m) => m.status === 'completed').length,
    liveMatches: CATALOG_MATCHES.filter((m) => m.status === 'live').length,
    upcomingMatches: CATALOG_MATCHES.filter((m) => m.status === 'upcoming').length,
  };

  if (mongoose.connection.readyState === 1) {
    try {
      const [dbTeams, dbPlayers, dbStadiums, dbTournaments] = await Promise.all([
        TeamModel.countDocuments(),
        PlayerModel.countDocuments(),
        StadiumModel.countDocuments(),
        TournamentModel.countDocuments(),
      ]);
      if (dbTeams > 0) counts.teams = dbTeams;
      if (dbPlayers > 0) counts.players = dbPlayers;
      if (dbStadiums > 0) counts.stadiums = dbStadiums;
      if (dbTournaments > 0) counts.tournaments = dbTournaments;
    } catch {
      // fall back to validated live catalog counts
    }
  }

  res.json({
    counts,
    trendingSeries: TOURNAMENTS.slice(0, 6),
    rankings: getRankings().t20i,
    featuredPlayers: PLAYERS.filter((p) => p.role === 'Batter' || p.role === 'All-Rounder').slice(0, 8),
    news: CATALOG_NEWS.slice(0, 4),
  });
});

catalogRouter.get('/matches/catalog', (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const tournamentId = typeof req.query.tournament === 'string' ? req.query.tournament : undefined;
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const limit = Math.min(120, Math.max(1, Number.parseInt(String(req.query.limit ?? '80'), 10) || 80));

  let list = CATALOG_MATCHES;
  if (status && ['live', 'upcoming', 'completed'].includes(status)) {
    list = list.filter((m) => m.status === status);
  }
  if (tournamentId) {
    list = list.filter((m) => m.tournamentId === tournamentId);
  }
  if (search) {
    list = list.filter(
      (m) =>
        m.teamAName.toLowerCase().includes(search) ||
        m.teamBName.toLowerCase().includes(search) ||
        m.tournamentName.toLowerCase().includes(search) ||
        m.venue.toLowerCase().includes(search),
    );
  }
  res.json({
    total: list.length,
    matches: list.slice(0, limit).map(({ innings: _inn, commentary: _com, ...rest }) => rest),
  });
});

catalogRouter.get('/matches/catalog/:id', (req, res) => {
  const match = CATALOG_MATCHES.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  res.json(match);
});

catalogRouter.get('/teams', (_req, res) => {
  res.json({ teams: TEAMS });
});

catalogRouter.get('/teams/:shortName', (req, res) => {
  const short = String(req.params.shortName).toUpperCase();
  const team = TEAM_BY_SHORT.get(short);
  if (!team) {
    res.status(404).json({ error: 'Team not found' });
    return;
  }
  const squad = PLAYERS_BY_TEAM.get(short) ?? [];
  const recentMatches = CATALOG_MATCHES.filter(
    (m) => m.teamAShort === short || m.teamBShort === short,
  )
    .slice(0, 10)
    .map(({ innings: _inn, commentary: _com, ...rest }) => rest);
  res.json({ team, squad, recentMatches });
});

catalogRouter.get('/players', (req, res) => {
  const team = typeof req.query.team === 'string' ? req.query.team.toUpperCase() : '';
  const role = typeof req.query.role === 'string' ? req.query.role.toLowerCase() : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  let list = PLAYERS;
  if (team) list = list.filter((p) => p.teamShort === team);
  if (role && role !== 'all') list = list.filter((p) => p.role.toLowerCase() === role);
  if (search) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.teamName.toLowerCase().includes(search) ||
        p.teamShort.toLowerCase().includes(search),
    );
  }
  res.json({ total: list.length, players: list });
});

catalogRouter.get('/players/:id', (req, res) => {
  const player = PLAYERS.find((p) => p.id === req.params.id);
  if (!player) {
    res.status(404).json({ error: 'Player not found' });
    return;
  }
  const team = TEAM_BY_SHORT.get(player.teamShort) ?? null;
  res.json({ player, team });
});

catalogRouter.get('/tournaments', (_req, res) => {
  res.json({ tournaments: TOURNAMENTS });
});

catalogRouter.get('/tournaments/:id', (req, res) => {
  const tournament = TOURNAMENTS.find((t) => t.id === req.params.id);
  if (!tournament) {
    res.status(404).json({ error: 'Tournament not found' });
    return;
  }
  const matches = CATALOG_MATCHES.filter((m) => m.tournamentId === tournament.id).map(
    ({ innings: _inn, commentary: _com, ...rest }) => rest,
  );
  res.json({ tournament, matches });
});

catalogRouter.get('/rankings', (_req, res) => {
  res.json(getRankings());
});

catalogRouter.get('/stadiums', (_req, res) => {
  res.json({ stadiums: STADIUMS });
});

catalogRouter.get('/news', (_req, res) => {
  res.json({ articles: CATALOG_NEWS });
});
