import { z } from "zod";
import { app, season, toTeam, toDate, toSeason, teamName, TEAMS, r1, km, link, thisSeason, label, wl, played, today, GLOSSARY, FIRST, nextGame, appData } from "./league.js";
import { pageFile, modelFile, appFile, Problem } from "./data.js";
import { args, record, REST } from "./team-tools.js";

const KEYS = { density: "avgIndex", back_to_backs: "b2b", three_in_four: "threeInFour", travel_km: "travelKm", less_rest_than_the_opponent: "restDeficit2", trips_east: "east" };
/* 95% range of a percentage, also right with few games (Wilson). */
export function range(w, n) { const z = 1.96, p = w / n, m = (p + (z * z) / (2 * n)) / (1 + (z * z) / n), h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n); return [m - h, m + h]; }

export const leagueTools = {
  league_ranking: {
    title: "All 30 teams, ranked",
    text: "Ranks the teams by schedule density, back-to-backs, three games in four days, travel, less rest than the opponent, games, strength (Elo) or record. For a whole season or for a window of days, for example who has the hardest next two weeks.",
    input: { rank_by: z.enum([...Object.keys(KEYS), "games", "elo", "record"]).default("density"), season: args.seasonArg, from: args.day("Only a window that starts on this day,"), days: z.number().int().min(3).max(31).default(14).describe("Length of the window, with from"), conference: z.enum(["East", "West"]).optional(), order: z.enum(["most_first", "least_first"]).default("most_first") },
    async run(a) {
      const from = toDate(a.from, null), s = await season(from ? app.seasonForDate(from) : toSeason(a.season));
      if (from && ["three_in_four", "trips_east", "elo", "record"].includes(a.rank_by)) throw new Problem("For a window of days, rank by density, back_to_backs, travel_km, less_rest_than_the_opponent or games.");
      const rows = TEAMS.filter((t) => !a.conference || app.CONFERENCE[t] === a.conference).map((t) => {
        const x = from ? app.stretchSummary(s.byTeam[t], from, a.days) : s.sums[t], w = wl(s.byTeam[t].filter(app.countsRegular));
        const v = { density: x.avgIndex, back_to_backs: x.b2b, travel_km: x.travelKm, games: x.games, less_rest_than_the_opponent: from ? x.lessRest : x.restDeficit2, three_in_four: x.threeInFour, trips_east: x.east, elo: Math.round(s.elo[t] ?? 1500), record: w.games ? w.won / w.games : 0 };
        return { t, v: v[a.rank_by] ?? 0, show: { density: v.density, back_to_backs: v.back_to_backs, travel_km: v.travel_km, ...(from ? { games: v.games } : { record: record(s.byTeam[t].filter(app.countsRegular)), elo: v.elo }), ...(a.rank_by === "record" ? {} : { [a.rank_by]: v[a.rank_by] }) } }; });
      rows.sort((x, y) => (a.order === "most_first" ? y.v - x.v : x.v - y.v) || (x.t < y.t ? -1 : 1));
      return { ranked_by: a.rank_by, over: from ? `${from}, ${a.days} days` : `${s.label}, whole season`, teams: rows.map((r) => ({ place: 1 + rows.filter((q) => (a.order === "most_first" ? q.v > r.v : q.v < r.v)).length, team: teamName(r.t), ...r.show })), note: "Density and the counts cover the whole schedule, also games still to come. Ties share a place.", link: link({ view: "league", tab: a.rank_by === "travel_km" ? "travel" : "schedule", season: s.y }) };
    } },

  schedule_luck: {
    title: "Who the schedule helps",
    text: "Nights when only one of the two teams played the day before: how often each team is the tired one or the fresh one, and what that is worth in points over the season.",
    input: { season: args.seasonArg, games: z.enum(["all", "played", "left"]).default("all").describe("The whole season, the games played or the games still to come"), team: z.string().optional().describe("Also list this team's nights") },
    async run(a) {
      const s = await season(toSeason(a.season)), t = a.team && toTeam(a.team), rows = app.nightTable(s.byTeam, a.games), c = t && app.nightCounts(s.byTeam[t], a.games), day = (r) => `${r.game_date_local} ${r.is_home ? "vs" : "at"} ${teamName(r.opponent)}${played(r) ? `, ${r.outcome} ${r.score_for}-${r.score_against}` : ""}`;
      return { season: s.label, games: a.games, worst_first: rows.map((r, i) => ({ place: i + 1, team: teamName(r.tri), only_tired_team: r.tired, only_fresh_team: r.fresh, points: r.points })), nights: t ? { team: teamName(t), as_the_only_tired_team: c.tiredRows.map(day), as_the_only_fresh_team: c.freshRows.map(day) } : undefined,
        note: `Tired means the team played the day before. It counts ${app.nightCost("3IN4-B2B")} points for a back-to-back that is also a third game in four days and ${app.nightCost("B2B")} for any other, from nine seasons of results. About 30 points over a season is one win, so don't read too much into it.`, link: link({ view: "league", tab: "luck", season: s.y }) };
    } },

  injuries_across_the_league: {
    title: "Injuries by part of the body",
    text: "How many times players went out injured in the last five seasons and how many games they missed, by part of the body and by season. From the NBA's official report.",
    input: { season: z.coerce.string().optional().describe("Only this season, the year it starts in. All five if left out") },
    async run(a) {
      const y = a.season ? toSeason(a.season) : null, now = thisSeason();
      if (y != null && y < now - 4) throw new Problem("This one starts in " + label(now - 4) + ".");
      const all = Object.values((await appData("absences.json")).players).flatMap((l) => l.map(app.readAbsence)).filter((x) => y == null || x.season === y), sum = (l) => ({ times: l.length, games_missed: l.reduce((n, x) => n + x.games, 0), longer_than_a_week: l.filter((x) => x.long).length }), by = {};
      all.forEach((x) => { const n = app.bodyPart(x.reason)?.name || "Not said"; (by[n] = by[n] || []).push(x); });
      return { seasons: y == null ? `${label(now - 4)} to ${label(now)}` : label(y), total: sum(all), by_part: Object.entries(by).map(([part, l]) => ({ part, ...sum(l) })).sort((m, n) => n.games_missed - m.games_missed), by_season: y == null ? Object.fromEntries([4, 3, 2, 1, 0].map((n) => [label(now - n), sum(all.filter((x) => x.season === now - n))])) : undefined,
        note: "Only players who are on a report or in a box score this season, so older seasons look smaller than they were. Don't compare seasons with this." };
    } },
};

export const evidenceTools = {
  back_to_back_cost: {
    title: "What a back-to-back costs",
    text: "What the results since 2018-19 say a back-to-back costs in points and in win chance, with the 95% range, season by season, and the other parts of the schedule such as trips east. Give two teams to see what it's worth between them.",
    input: { home_team: z.string().optional(), away_team: z.string().optional() },
    async run(a) {
      const p = await pageFile("made.json").catch(() => null), pct = Math.round, out = {
        overall: p ? { points: p.cost, range_95: p.range, games: p.games, back_to_backs: p.back_to_backs, up_to: p.to, compared_with: "a team that had the night off" } : undefined,
        by_season: p ? Object.entries(p.seasons).map(([k, v]) => ({ season: k, points: v.cost, range_95: [v.from, v.to] })) : undefined,
        parts_of_the_schedule: app.EVIDENCE.map((e) => ({ what: e[0], points_lost: e[1], range_95: [e[2], e[3]] })),
        win_chance_of_the_home_team_between_equal_teams: { nobody_played_yesterday: pct(app.chanceBy(0, null)), home_team_did: pct(app.chanceBy(0, "home", "B2B")), visitors_did: pct(app.chanceBy(0, "away", "B2B")) } };
      if (a.home_team && a.away_team) {
        const h = toTeam(a.home_team), v = toTeam(a.away_team), s = await season(), gap = ((s.elo[h] ?? 1500) - (s.elo[v] ?? 1500)) * 0.0423;
        out.between_these_two = { at_home: teamName(h), visitors: teamName(v), home_win_chance: { nobody_played_yesterday: pct(app.chanceBy(gap, null)), only_the_home_team_did: pct(app.chanceBy(gap, "home", "B2B")), only_the_visitors_did: pct(app.chanceBy(gap, "away", "B2B")) }, note: "This only knows how strong both teams are this season and who played yesterday. For their real next game, use win_chance." };
      }
      return { ...out, note: "Points against what you'd expect from both teams' strength and home court. The results show what happens to teams on a back-to-back. They don't show that players are tired.", page: "https://josedv82.github.io/NBA-Back-To-Back-Impact/" };
    } },

  results_in_situation: {
    title: "How teams do in any situation",
    text: "Record and average margin in a situation you describe, over one or more seasons, next to all other games: for example Denver at home, visitors in Denver after a back-to-back, games after 3 time zones east, or density above 80. Gives the 95% range.",
    input: { team: z.string().optional().describe("The team we follow. Every team if left out"), opponent: z.string().optional(), where: z.enum(["home", "away"]).optional(), rest: z.enum(Object.keys(REST)).optional(), opponent_rest: z.enum(Object.keys(REST)).optional(),
      time_zones_east: z.number().int().min(1).max(3).optional().describe("Crossed at least this many going east"), time_zones_west: z.number().int().min(1).max(3).optional(), travel_km_at_least: z.number().min(0).max(8000).optional(), density_at_least: z.number().min(0).max(100).optional(), altitude: z.boolean().optional().describe("Only games at 1,500 m or higher, which is Denver"),
      from_season: args.seasonArg, to_season: args.seasonArg },
    async run(a) {
      const y2 = toSeason(a.to_season), y1 = a.from_season ? toSeason(a.from_season) : Math.max(FIRST, y2 - 4), t = a.team && toTeam(a.team), o = a.opponent && toTeam(a.opponent);
      if (y1 > y2) throw new Problem("The first season is after the last one.");
      const ss = await Promise.all([...Array(y2 - y1 + 1).keys()].map((i) => season(y1 + i)));
      const mirror = (r) => ({ profile: r.oppProfile, restDays: r.oppRestDays }), rows = ss.flatMap((s) => s.rows.filter((r) => played(r) && app.countsRegular(r) && (!t || r.team === t) && !(r.is_neutral_site && a.where)));
      const fits = (r) => (!o || r.opponent === o) && (!a.where || r.is_home === (a.where === "home")) && (!a.rest || REST[a.rest](r)) && (!a.opponent_rest || REST[a.opponent_rest](mirror(r))) && (!a.time_zones_east || +r.tz_offset_change_hours >= a.time_zones_east) && (!a.time_zones_west || -r.tz_offset_change_hours >= a.time_zones_west) &&
        (a.travel_km_at_least == null || +r.travel_distance_km >= a.travel_km_at_least) && (a.density_at_least == null || r.index >= a.density_at_least) && (!a.altitude || +r.venue_elevation_m >= 1500);
      const yes = rows.filter(fits), no = rows.filter((r) => !fits(r)), about = (l) => { const n = l.length; if (!n) return { games: 0 }; const w = l.filter((r) => r.outcome === "W").length, m = l.map((r) => r.score_for - r.score_against), avg = m.reduce((x, y) => x + y, 0) / n, sd = Math.sqrt(m.reduce((x, y) => x + (y - avg) ** 2, 0) / Math.max(1, n - 1)), h = (1.96 * sd) / Math.sqrt(n), [lo, hi] = range(w, n);
        return { games: n, record: `${w}-${n - w}`, percent_won: r1((100 * w) / n), percent_won_range_95: [r1(100 * lo), r1(100 * hi)], average_margin: r1(avg), average_margin_range_95: n > 1 ? [r1(avg - h), r1(avg + h)] : undefined }; };
      const keys = new Set(yes.map((r) => r.game_id + r.team)), twice = yes.filter((r) => keys.has(r.game_id + r.opponent)).length / 2;
      return { who: t ? teamName(t) : "every team", seasons: y1 === y2 ? label(y1) : `${label(y1)} to ${label(y2)}`, in_this_situation: about(yes), all_their_other_games: about(no),
        careful: [yes.length < 30 && "Fewer than 30 games, too few to say much.", twice > 0 && `In ${twice} games both teams fit, so one won and one lost. That pulls the result towards even. Use opponent_rest to avoid it.`, "This is only what happened. It doesn't allow for how good the teams were. For what a back-to-back itself costs, use back_to_back_cost."].filter(Boolean) };
    } },

  explain_term: {
    title: "What a word or number means",
    text: "Explains the words used here, such as density, back-to-back, 3 in 4, difficulty, Elo, player load, usual week, pinch point or schedule luck, and how they are worked out. Without a term it lists them.",
    input: { term: z.string().optional() },
    async run(a) {
      if (!a.term) return { terms: GLOSSARY.map((g) => g[0]) };
      const q = a.term.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim(), words = q.split(/\s+/), score = ([n, d]) => { const x = n.toLowerCase().replace(/[^a-z0-9 ]/g, " "); return (x === q ? 100 : 0) + (x.includes(q) || q.includes(x) ? 20 : 0) + words.filter((w) => w.length > 2 && x.includes(w)).length * 5 + words.filter((w) => w.length > 3 && d.toLowerCase().includes(w)).length; };
      const hits = GLOSSARY.map((g) => [score(g), g]).filter((h) => h[0] > 0).sort((x, y) => y[0] - x[0]).slice(0, 3);
      return hits.length ? { found: hits.filter((h) => h[0] >= Math.min(5, hits[0][0])).map(([, g]) => ({ term: g[0], meaning: g[1] })) } : { answer: `There is no explanation for "${a.term}".`, terms: GLOSSARY.map((g) => g[0]) };
    } },

  data_status: {
    title: "How recent the data is",
    text: "When the schedule, results, box scores, injury reports and win chances were last updated, and what this server covers.",
    input: {},
    async run() {
      const s = await season(), done = s.rows.filter(played), w = await modelFile(`win-chance-${s.y}.json`).catch(() => null), i = await appFile("injuries-DET.json").catch(() => null), b = await pageFile("made.json").catch(() => null);
      return { today_in_the_nba: today(), season: s.label, schedule_and_box_scores_updated: s.made, last_day_with_results: done.map((r) => r.game_date_local).sort().pop(), games_played: done.length / 2, injury_reports_up_to: i?.data?.report_time, win_chances_updated: w?.made, back_to_back_study_up_to: b?.to,
        covers: `Regular season, Cup final and play-in games from ${label(FIRST)}. Box scores from ${label(FIRST)}, injury reports from December 2018, win chances from ${label(thisSeason() - 4)}, injury histories for five seasons.`, sources: { data: "https://github.com/josedv82/airball_api", formulas: "https://github.com/josedv82/NBA-Game-Density-App", win_chances: "https://github.com/josedv82/NBA_Schedule_XGBoost_Classifier" } };
    } },
};
