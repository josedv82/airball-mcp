import { z } from "zod";
import { app, season, toTeam, toDate, toSeason, today, teamName, short, TEAMS, players, toPlayer, logs, allLogs, reports, appData, r1, km, link, thisSeason, label, nextGame, DAY, played, line, noBoxYet, weekOf, waiting } from "./league.js";
import { api, Problem } from "./data.js";
import { args } from "./team-tools.js";
import { stat } from "./game-tools.js";

const { team, day } = args;
const player = z.string().describe("Player name or part of it. Accents don't matter");
const his = z.string().optional().describe("His team, only needed when two players share a name");
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const sum = (l, f) => l.reduce((n, x) => n + (+f(x) || 0), 0);

/* A player's games this season, also those with an earlier team. */
async function gamesOf(p, y = thisSeason()) {
  const ts = p.teams.size ? [...p.teams] : [p.team];
  return (await Promise.all(ts.map((t) => logs(t, y)))).flat().filter((l) => l.player_id === p.id).sort((a, b) => a._ms - b._ms);
}
/* Last seven days against a usual week, up to the last game his team has played. */
async function week(p, list) { return weekOf(await season(), p.team, list, await logs(p.team)); }
const against = (now, usual) => (usual ? `${now > usual ? "+" : ""}${now - usual} minutes, ${Math.round((100 * now) / usual)}% of a usual week` : "not enough weeks yet");
const absent = (x) => ({ reason: x.reason, part_of_the_body: (app.bodyPart(x.reason) || {}).name, last_played: x.last, first_game_missed: x.first, back: x.back || "not yet", games_missed: x.games, days: x.days });

export const playerTools = {
  find_player: {
    title: "Find a player",
    text: "Finds players by name or part of it, with their team, games and minutes this season. Other tools accept names directly, so use this only when a name is unclear.",
    input: { name: player, team: his },
    async run(a) {
      const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), q = plain(a.name), t = a.team && toTeam(a.team), all = (await players()).filter((p) => plain(p.name).includes(q) && (!t || p.team === t)).sort((x, y) => y.minutes - x.minutes);
      if (!all.length) { const p = await toPlayer(a.name, a.team); all.push(p); }
      return { found: all.length, players: all.slice(0, 10).map((p) => ({ player: p.name, team: teamName(p.team), games: p.games, minutes_a_game: p.games ? r1(p.minutes / p.games) : 0 })) };
    } },

  player_load: {
    title: "Is a player doing more than usual?",
    text: "A player's minutes in the last seven days next to his usual week, game by game with days of rest and load, back-to-backs played, and his injury record in one line.",
    input: { player, team: his, games: z.number().int().min(3).max(25).default(10).describe("How many of his last games to list") },
    async run(a) {
      const p = await toPlayer(a.player, a.team), list = await gamesOf(p), w = await week(p, list), part = teamShare(await logs(p.team), p.id), hist = (await appData("injury-history.json").catch(() => null))?.players?.[p.id];
      if (!list.length) throw new Problem(`${p.name} has not played this season.`);
      return { player: p.name, team: teamName(p.team), not_complete: waiting(w.wait), last_seven_days_end: w.end && iso(w.end), minutes_last_seven_days: w.acute7, usual_week: w.chronicWeekly || undefined, compared: against(w.acute7, w.chronicWeekly),
        this_season: { games: list.length, minutes: w.minutes, minutes_a_game: r1(sum(list, (l) => l.minutes) / list.length), part_of_team_games: part + "%", back_to_backs_played: list.filter((l) => l.player_rest_days === 0).length, average_load: r1(sum(list, (l) => l.load) / list.length) },
        last_games: list.slice(-a.games).reverse().map((l) => ({ date: l.game_date, game: (l.is_home ? "vs " : "at ") + teamName(l.opponent), minutes: Math.round(+l.minutes), days_of_rest: l.player_rest_days, load: l.load })),
        injuries: hist ? { short_ones_in_the_last_four_weeks: hist.recent, long_ones_this_season: hist.season, long_ones_last_season: hist.last } : undefined,
        note: "A usual week is the four weeks before, divided by four. Load goes from 0 to 100: minutes weighted by his days of rest. It says how much he has done, not how likely he is to get hurt.", link: link({ view: "players", team: p.team, player: p.id }) };
    } },

  player_games: {
    title: "A player's games and averages",
    text: "A player's box scores and averages, this season or since 2018-19: last games, between two dates, home or away, against a team, or by days of rest.",
    input: { player, team: z.string().optional().describe("His team that season. Needed for older seasons if he has changed teams"), season: args.seasonArg, from: day("First day,"), to: day("Last day,"), opponent: z.string().optional(), where: z.enum(["home", "away"]).optional(),
      days_of_rest: z.enum(["0", "1", "2", "3_or_more"]).optional().describe("His own days off before the game. 0 is a back-to-back"), list: z.number().int().min(0).max(25).default(5).describe("How many games to list, newest first") },
    async run(a) {
      const y = toSeason(a.season), old = y < thisSeason(), from = toDate(a.from, null), to = toDate(a.to, null), opp = a.opponent && toTeam(a.opponent);
      const p = await toPlayer(a.player, old ? null : a.team);
      let all = old ? (await logs(a.team ? toTeam(a.team) : p.team, y)).filter((l) => l.player_id === p.id).sort((m, n) => m._ms - n._ms) : await gamesOf(p);
      if (!all.length) throw new Problem(old ? `${p.name} has no games with ${short(a.team ? toTeam(a.team) : p.team)} in ${label(y)}. If he was with another team, name it.` : `${p.name} has not played this season.`);
      const avg = (l) => { const m = (f) => r1(sum(l, f) / l.length), pct = (k) => { const at = sum(l, (x) => x[k][1]); return at ? r1((100 * sum(l, (x) => x[k][0])) / at) : null; };
        return l.length ? { games: l.length, minutes: m((x) => x.minutes), points: m((x) => x.points), rebounds: m((x) => x.rebounds), assists: m((x) => x.assists), steals: m((x) => x.steals), blocks: m((x) => x.blocks), turnovers: m((x) => x.turnovers), shooting_percent: pct("fg"), threes_percent: pct("fg3"), free_throws_percent: pct("ft"), plus_minus: m((x) => x.plus_minus) } : { games: 0 }; };
      const rest = (x) => (a.days_of_rest === "3_or_more" ? x.player_rest_days >= 3 : String(x.player_rest_days) === a.days_of_rest);
      const l = all.filter((x) => (!from || x.game_date >= from) && (!to || x.game_date <= to) && (!opp || x.opponent === opp) && (!a.where || x.is_home === (a.where === "home")) && (!a.days_of_rest || rest(x)));
      return { player: p.name, team: teamName(all[all.length - 1].team), season: label(y), averages: avg(l), whole_season: l.length === all.length ? undefined : avg(all), games: l.slice(-a.list || l.length).reverse().slice(0, a.list).map((x) => { const { player: _, ...o } = stat(x); return { date: x.game_date, game: (x.is_home ? "vs " : "at ") + teamName(x.opponent), ...o }; }), link: old ? undefined : link({ view: "players", team: p.team, player: p.id }) };
    } },

  injury_history: {
    title: "A player's injury history",
    text: "Every time a player missed games with an injury in the last five seasons: reason, part of the body, games and days missed, and when he was back. From the NBA's official report. Facts only, no prediction.",
    input: { player, team: his, part_of_the_body: z.string().optional().describe("Only this part, for example knee, ankle or hamstring") },
    async run(a) {
      const p = await toPlayer(a.player, a.team), all = ((await appData("absences.json")).players[p.id] || []).map(app.readAbsence), q = a.part_of_the_body?.toLowerCase(), fit = (x) => !q || String(x.reason).toLowerCase().includes(q) || (app.bodyPart(x.reason)?.name || "").toLowerCase().includes(q), list = all.filter(fit), parts = {};
      list.forEach((x) => { const n = app.bodyPart(x.reason)?.name || "Not said"; parts[n] = parts[n] || { times: 0, games_missed: 0 }; parts[n].times++; parts[n].games_missed += x.games; });
      const y = thisSeason();
      return { player: p.name, team: teamName(p.team), seasons: `${label(y - 4)} to ${label(y)}`, times_out_injured: list.length, games_missed: sum(list, (x) => x.games), longer_than_a_week: list.filter((x) => x.long).length,
        by_season: Object.fromEntries([4, 3, 2, 1, 0].map((n) => { const l = list.filter((x) => x.season === y - n); return [label(y - n), { times: l.length, games_missed: sum(l, (x) => x.games) }]; })), by_part: Object.fromEntries(Object.entries(parts).sort((m, n) => n[1].games_missed - m[1].games_missed)), latest: list.slice(-12).reverse().map(absent),
        note: "Illness and rest don't count. What teams wrote on the official report, not medical records. If he comes back and goes out again, it counts twice.", link: link({ view: "players", team: p.team, player: p.id }) };
    } },

  who_is_out: {
    title: "Who is out",
    text: "The newest official injury report of a team, or of all 30: status, reason and games missed so far. Give a date for the report of that game, back to December 2018.",
    input: { team: z.string().optional().describe("Only this team. All teams if left out"), date: day("Report for the game on this day. The newest one if left out."), status: z.enum(["out", "all"]).default("all").describe("out: only players listed Out") },
    async run(a) {
      const t = a.team && toTeam(a.team), d = toDate(a.date, null), y = d ? app.seasonForDate(d) : thisSeason(), s = await season(y);
      if (!t && d && y < thisSeason()) throw new Problem("For older seasons, name one team.");
      const one = async (x) => {
        const rows = s.byTeam[x], g = d && rows.find((r) => r.game_date_local === d), list = await reports(x, y, !d), f = app.reportFor(list, d || undefined, !!(g && played(g)));
        if (d && !g) return t ? { team: teamName(x), note: `They don't play on ${d}.` } : null;
        if (!f) return { team: teamName(x), note: "There is no report." };
        const next = !d && nextGame(s, x), own = d ? f.own : next && f.report.date === next.game_date_local, who = app.listedPlayers(f.report).filter((p) => a.status === "all" || p.status === "Out");
        return { team: teamName(x), report_for: `${f.report.date} ${f.report.is_home ? "vs" : "at"} ${teamName(f.report.opponent)}`, report_time: t ? f.report.report_time : undefined, note: own || (d && f.own) || (!d && !next) ? undefined : "This is the list of their last game. The one for the next game has not been sent yet.",
          players: who.map((p) => (t ? { player: p.player, status: p.status, reason: p.reason, out_since: p.status === "Out" ? p.out_since : undefined, games_missed_so_far: p.missed_before || 0 } : `${p.player}, ${p.status}: ${p.reason}`)) };
      };
      const teams = (await Promise.all((t ? [t] : TEAMS).map(one))).filter(Boolean);
      return { ...(t ? teams[0] : { teams }), about: "The NBA's official report, as teams sent it. Teams can change it until tip-off.", link: t && !d ? link({ view: "players", team: t }) : undefined };
    } },

  just_back: {
    title: "Players just back from injury",
    text: "Regulars who missed up to a week with an injury in the last four weeks and are playing again: what it was, games missed and games since.",
    input: { team: z.string().optional().describe("Only this team. All teams if left out") },
    async run(a) {
      const t = a.team && toTeam(a.team), b = await appData("back.json"), l = b.players.filter((p) => !t || p.team === t);
      return { players: l.map((p) => ({ player: p.player, team: teamName(p.team), injury: p.reason, games_missed: p.missed, back_on: p.back, games_since: p.games, times_in_four_weeks: p.times })), answer: l.length ? undefined : "Nobody right now.",
        note: "Across the league, players like these got a new injury of more than a week in about 3 of every 100 games, others in 1.5. That is a rate for the league, not a prediction for one player." };
    } },

  roster_load: {
    title: "A team's players, by recent minutes",
    text: "Every player of a team: minutes in the last seven days next to his usual week, minutes a game, back-to-backs played, days since his last game, and who is out.",
    input: { team },
    async run(a) {
      const t = toTeam(a.team), s = await season(), l = await logs(t), rep = await reports(t, s.y, true).catch(() => []), f = app.reportFor(rep), out = new Map((f ? app.listedPlayers(f.report) : []).map((p) => [String(p.player_id || p.player), p])), now = app.parseDate(today()), all = await players(), by = {}, wait = noBoxYet(s, t, l);
      l.forEach((x) => (by[x.player_id] = by[x.player_id] || []).push(x));
      const rows = Object.entries(by).map(([id, g]) => { const w = weekOf(s, t, g, l), last = g[g.length - 1], p = all.find((q) => q.id === id), o = out.get(id);
        return { player: last.player, minutes_last_seven_days: w.acute7, usual_week: w.chronicWeekly, more_than_usual: w.acute7 - w.chronicWeekly, minutes_a_game: r1(w.minutes / g.length), games: g.length, part_of_team_games: teamShare(l, id) + "%", back_to_backs_played: g.filter((x) => x.player_rest_days === 0).length, last_played: last.game_date, days_since: wait.length ? undefined : Math.round((now - last._ms) / DAY), status: o ? `${o.status}: ${o.reason}` : undefined, now_with: p && p.team !== t ? teamName(p.team) : undefined }; }).sort((x, y) => y.minutes_last_seven_days - x.minutes_last_seven_days || y.games * y.minutes_a_game - x.games * x.minutes_a_game);
      const next = nextGame(s, t), end = s.byTeam[t].filter((r) => played(r) && !wait.includes(r.game_date_local)).pop();
      return { team: teamName(t), not_complete: waiting(wait), last_seven_days_end: end?.game_date_local, next_game: next && line(next), players: rows, note: "A usual week is the four weeks before, divided by four. Minutes done, not risk.", link: link({ view: "players", team: t }) };
    } },

  player_travel: {
    title: "How far each player travelled",
    text: "For a team and a window of 7 to 31 days: each player's games, minutes, back-to-backs, shortest rest and kilometres travelled between the games he played.",
    input: { team, from: day("First day. Two weeks ago if left out."), days: z.number().int().min(7).max(31).default(14) },
    async run(a) {
      const t = toTeam(a.team), from = toDate(a.from, app.addDays(today(), -a.days)), d = (await api(`/v1/teams/${t}/players/road-trip?from=${from}&days=${a.days}`)).data;
      return { team: teamName(t), from, to: d.window.end_date, games_known_up_to: d.logs_through, team_games: d.team_summary.team_games, team_travel_km: km(d.team_summary.team_travel_km),
        players: d.players.map((p) => ({ player: p.player, games: p.games_played, minutes: p.minutes_total, back_to_backs: p.back_to_backs_played, shortest_rest_days: p.min_player_rest_days, travel_km: p.player_travel_incomplete ? undefined : km(p.player_travel_km) })), note: "Travel counts the trips between games he played. If he sat a game out he probably still travelled, so the real number can be higher." };
    } },

  league_player_loads: {
    title: "Players with the most minutes lately",
    text: "All players of the league, or of one conference or team, ranked by minutes in the last seven days, by how much more than usual, or over the season.",
    input: { rank_by: z.enum(["last_seven_days", "more_than_usual", "minutes_a_game", "total_minutes", "average_load", "back_to_backs"]).default("last_seven_days"), team: z.string().optional(), conference: z.enum(["East", "West"]).optional(), limit: z.number().int().min(1).max(30).default(15) },
    async run(a) {
      const t = a.team && toTeam(a.team), all = await allLogs(), end = all.reduce((n, l) => Math.max(n, l._ms), 0), by = new Map();
      all.forEach((l) => { const k = l.team + "|" + l.player_id; (by.get(k) || by.set(k, []).get(k)).push(l); });
      const between = (g, f, u) => Math.round(sum(g.filter((l) => l._ms > end - f * DAY && l._ms <= end - u * DAY), (l) => l.minutes));
      const rows = [...by.values()].filter((g) => (!t || g[0].team === t) && (!a.conference || app.CONFERENCE[g[0].team] === a.conference)).map((g) => { const m = sum(g, (l) => l.minutes), last = between(g, 7, 0), usual = Math.round(sum(g.filter((l) => l._ms > end - 35 * DAY && l._ms <= end - 7 * DAY), (l) => l.minutes) / 4);
        return { player: g[0].player, team: teamName(g[0].team), last_seven_days: last, usual_week: usual, more_than_usual: last - usual, minutes_a_game: r1(m / g.length), total_minutes: Math.round(m), average_load: r1(sum(g, (l) => l.load) / g.length), back_to_backs: g.filter((l, i) => i && l._ms - g[i - 1]._ms === DAY).length, games: g.length }; }).filter((r) => a.rank_by !== "minutes_a_game" && a.rank_by !== "average_load" ? true : r.games >= 5);
      rows.sort((x, y) => y[a.rank_by] - x[a.rank_by]);
      const last = (await season()).rows.filter(played).reduce((n, r) => (r.game_date_local > n ? r.game_date_local : n), "");
      return { seven_days_end: iso(end), not_complete: last > iso(end) ? waiting([last]) : undefined, ranked_by: a.rank_by, players: rows.slice(0, a.limit).map((r, i) => ({ place: i + 1, ...r })), note: "The same seven days for everyone. Minutes done, not risk.", link: link({ view: "league", tab: "loads" }) };
    } },
};
function teamShare(l, id) { const days = new Set(l.map((x) => x.game_date)).size; return days ? Math.round((100 * l.filter((x) => x.player_id === id).length) / days) : 0; }
