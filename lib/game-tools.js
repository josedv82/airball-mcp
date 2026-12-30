import { z } from "zod";
import { app, season, findGame, toTeam, toDate, toSeason, today, teamName, short, TEAMS, other, line, tip, r1, km, link, logs, reports, played, forecast, FIRST, thisSeason, label, wl, nextGame, between } from "./league.js";
import { Problem } from "./data.js";
import { args } from "./team-tools.js";

const { team, day } = args;
export const gameArgs = { team, date: day("Day of the game. The team's next game if left out.") };
const home = (g, o) => (g.is_home ? g : o);
export const who = (g) => `${teamName(g.is_home ? g.opponent : g.team)} at ${teamName(g.is_home ? g.team : g.opponent)}`;

export async function outFor(g, s) {
  const list = await reports(g.team, s.y, !played(g) && nextGame(s, g.team) === g).catch(() => null), f = list && app.reportFor(list, g.game_date_local, played(g));
  if (!f) return { unknown: "There is no injury report for this game." };
  return { list: app.listedPlayers(f.report), own: f.own, date: f.report.date, sent: f.report.report_time };
}
export const outWords = (f) => (f.unknown ? f.unknown : { ...(f.own ? {} : { note: `No report for this game yet. This is the list of the game on ${f.date}.` }), report_time: f.sent, players: f.list.map((p) => ({ player: p.player, status: p.status, reason: p.reason, games_missed_so_far: p.missed_before || 0 })) });

const tidy = (t) => t.replace(/ — /g, ", ").replace(/Density profile \(([^)]*)\)/, (_, p) => app.PROFILE_LABEL[p]).replace(/Opponent strength \(Elo (\S+) vs (\S+)\)/, "Opponent strength, Elo $1 against $2").replace(/Rest difference \((.*)\)/, "Rest compared with the opponent, $1");

export const gameTools = {
  games_on_date: {
    title: "All games of a day",
    text: "Every game on a date with the score or the win chance, each team's rest, density and trip, and which team played the day before. Good for 'what's on tonight' and 'who is on a back-to-back'.",
    input: { date: day("The day, today if left out."), only_back_to_backs: z.boolean().default(false).describe("Only games where at least one team played the day before") },
    async run(a) {
      const d = toDate(a.date, today()), s = await season(app.seasonForDate(d)), all = s.rows.filter((r) => r.is_home && r.game_date_local === d), pick = a.only_back_to_backs ? all.filter((r) => app.isTired(r.profile) || app.isTired(r.oppProfile)) : all;
      if (!all.length) { const next = s.rows.map((r) => r.game_date_local).filter((x) => x > d).sort()[0]; return { date: d, games: [], answer: "There are no games that day." + (next ? " The next ones are on " + next + "." : "") }; }
      const side = (r) => ({ team: teamName(r.team), density: r.index, rest: line(r).rest, played_the_day_before: app.isTired(r.profile), travel_km: km(r.travel_distance_km) });
      return { date: d, games_that_day: all.length, answer: pick.length ? undefined : "Nobody plays the second night of a back-to-back that day.", games: await Promise.all(pick.sort((x, y) => (x.tipoff_utc < y.tipoff_utc ? -1 : 1)).map(async (g) => {
        const o = other(s, g), f = await forecast(s, g), n = app.nightOf(g);
        return { game: who(g), tip_off: tip(g), score: played(g) ? `${short(g.team)} ${g.score_for}, ${short(g.opponent)} ${g.score_against}` : undefined,
          win_chance: f.p ? { [short(g.team)]: app.winPct(f.p, true), [short(g.opponent)]: app.winPct(f.p, false), ...(played(g) ? { note: "before the game" } : {}) } : undefined,
          home: side(g), away: side(o), one_sided: n ? `only ${short(n === "tired" ? g.team : g.opponent)} played the day before` : undefined }; })), link: link({ view: "game", team: pick[0]?.team, date: d }) };
    } },

  game_preview: {
    title: "Who has the tougher night?",
    text: "One game, both teams side by side: rest, travel, time zones, altitude, density, games in the last 7 and 14 days, sleep, strength and form, how hard it is for each and why, and who is out. Works for games already played too.",
    input: gameArgs,
    async run(a) {
      const { s, g, o } = await findGame(a.team, a.date), sides = [home(g, o), g.is_home ? o : g], outs = await Promise.all(sides.map((r) => outFor(r, s)));
      const n = outs.map((x) => (x.unknown ? null : app.availabilityTotal(x.list))), H = sides[0], A = sides[1], diff = (i) => app.gameDifficulty(sides[i], n[0] == null || n[1] == null ? null : n[i] - n[1 - i]);
      const f = await forecast(s, H);
      const about = (r, i) => { const rows = s.byTeam[r.team], k = rows.indexOf(r), last = rows[k - 1], z = last && app.sleepEstimate(last, r), d = diff(i), l = line(r);
        return { team: teamName(r.team), density: r.index, seven_game_density: r1(r.movIndex), rest: l.rest, rest_days: r.restDays, last_game: last && { date: last.game_date_local, game: line(last).game, result: line(last).result, asleep_at_the_earliest: z?.night && app.isTired(r.profile) ? `${z.time} in ${z.city}` : undefined },
          travel_km: l.travel_km, time_zones: l.time_zones || "none", games_in_7_days: r.games_in_prev_7d_incl, games_in_14_days: r.games_in_prev_14d_incl, travel_km_in_14_days: km(r.cumulative_travel_km_14d),
          elo: r.eloBefore, last_ten: r.formW == null ? undefined : `${r.formW}-${r.formL}`,
          how_hard: { score: d.score, band: d.band.toLowerCase(), because: d.factors.filter((x) => x.value).sort((x, y) => Math.abs(y.value) - Math.abs(x.value)).map((x) => `${tidy(x.label)}: ${x.value > 0 ? "+" : ""}${x.value}`) }, out: outWords(outs[i]) }; };
      const night = app.nightOf(H);
      return { game: who(H), date: H.game_date_local, tip_off: tip(H), arena: `${H.venue_name}, ${H.venue_city}${H.venue_elevation_m >= 1000 ? `, ${H.venue_elevation_m} m up` : ""}`, kind: app.cupLabel(H) || undefined,
        score: played(H) ? `${short(H.team)} ${H.score_for}, ${short(H.opponent)} ${H.score_against}` : undefined,
        in_a_sentence: app.gameVerdict({ home: short(H.team), away: short(A.team), homeB2B: app.isTired(H.profile), awayB2B: app.isTired(A.profile), homeRest: H.restDays, awayRest: A.restDays, homeTravelKm: +H.travel_distance_km || 0, awayTravelKm: +A.travel_distance_km || 0,
          homeDensity: H.index, awayDensity: A.index, homeCourt: app.densityParts(A, s.rows).venue - app.densityParts(H, s.rows).venue, played: played(H), winner: played(H) ? short(+H.margin > 0 ? H.team : A.team) : null, margin: Math.abs(+H.margin) }),
        one_sided: night ? `Only ${short(night === "tired" ? H.team : A.team)} played the day before. In nine seasons that cost about ${app.nightCost(night === "tired" ? H.profile : A.profile)} points.` : undefined,
        win_chance: f.p ? { [short(H.team)]: app.winPct(f.p, true), [short(A.team)]: app.winPct(f.p, false) } : f.why_not,
        home: about(H, 0), away: about(A, 1), note: "Density is only the schedule, 0 to 100. How hard counts the opponent too: 50 is an average game and higher is harder.", link: link({ view: "game", team: g.team, date: H.game_date_local, season: s.y }) };
    } },

  box_score: {
    title: "Box score of a game",
    text: "What each player did in one game that has been played: minutes, points, rebounds, assists, shooting and plus-minus, with days of rest and load.",
    input: { team, date: day("Day of the game. The team's last game if left out."), both_teams: z.boolean().default(true) },
    async run(a) {
      let q;
      if (a.date) q = await findGame(a.team, a.date);
      else { const t = toTeam(a.team), s = await season(), g = s.byTeam[t].filter(played).pop(); if (!g) throw new Problem(`${short(t)} have not played this season yet.`); q = { s, g, o: other(s, g) }; }
      const { s, g, o } = q;
      if (!played(g)) throw new Problem("That game has no result yet.");
      const of = async (r) => { const l = (await logs(r.team, s.y)).filter((x) => x.game_date === r.game_date_local).sort((x, y) => y.minutes - x.minutes);
        return { team: teamName(r.team), points: r.score_for, players: l.length ? l.map(stat) : "The box score is not in yet." }; };
      return { game: who(g), date: g.game_date_local, teams: await Promise.all((a.both_teams ? [g, o] : [g]).map(of)), link: link({ view: "game", team: g.team, date: g.game_date_local, season: s.y }) };
    } },

  head_to_head: {
    title: "Games between two teams",
    text: "All games between two teams, this season and back to 2018-19, with score, place and each team's rest. Includes the playoffs if you ask.",
    input: { team, opponent: z.string().describe("The other team"), seasons_back: z.number().int().min(0).max(8).default(2).describe("How many seasons before this one"), playoffs: z.boolean().default(false) },
    async run(a) {
      const t = toTeam(a.team), u = toTeam(a.opponent);
      if (t === u) throw new Problem("Those are the same team.");
      const ys = []; for (let y = thisSeason(); y >= Math.max(FIRST, thisSeason() - a.seasons_back); y--) ys.push(y);
      const all = await Promise.all(ys.map(season)), games = [], po = [];
      all.forEach((s) => { s.byTeam[t].filter((r) => r.opponent === u).slice().reverse().forEach((r) => games.push({ s, r }));
        if (a.playoffs) s.raw.filter((r) => r.team === t && r.opponent === u && r.season_phase === "playoffs").reverse().forEach((r) => po.push({ s, r })); });
      const w = wl(games.map((x) => x.r)), done = games.filter((x) => played(x.r)), margin = done.reduce((n, x) => n + x.r.score_for - x.r.score_against, 0) / (done.length || 1);
      return { teams: [teamName(t), teamName(u)], seasons: `${label(ys[ys.length - 1])} to ${label(ys[0])}`, record: w.games ? `${teamName(t)} won ${w.won} and lost ${w.lost}` : "They have not played yet.", average_margin: done.length ? r1(margin) : undefined,
        still_to_play: games.filter((x) => !played(x.r)).reverse().map((x) => line(x.r)), played: done.slice(0, 25).map((x) => ({ season: x.s.label, ...line(x.r) })),
        playoffs: a.playoffs ? po.slice(0, 28).map(({ s, r }) => ({ season: s.label, date: r.game_date_local, at: r.is_home ? "home" : "away", result: `${+r.score_for > +r.score_against ? "W" : "L"} ${r.score_for}-${r.score_against}` })) : undefined };
    } },

  trip_between: {
    title: "The trip between two arenas",
    text: "Distance, flight time, time zones, altitude and the earliest realistic sleep for a trip from one team's city to another's. Give a tip-off time to see when they would be asleep.",
    input: { from: z.string().describe("Team or city they leave from"), to: z.string().describe("Team or city they go to"), tip_off: z.string().regex(/^\d{1,2}:\d{2}$/).default("19:30").describe("Local tip-off time of the game before the flight, 24 hours"), date: day("Day of the trip, for the clocks.") },
    async run(a) {
      const f = toTeam(a.from), t = toTeam(a.to), d = toDate(a.date, today()), s = await season(), arena = (x) => s.byTeam[x].find((r) => r.is_home && !r.is_neutral_site), A = arena(f), B = arena(t);
      const dist = between(A, B);
      const off = (tz, at) => { const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(at).find((x) => x.type === "timeZoneName").value.match(/([+-]\d+):(\d+)/); return p ? +p[1] + (Math.sign(+p[1]) * +p[2]) / 60 : 0; };
      const noon = new Date(d + "T18:00:00Z"), shift = off(B.venue_tz, noon) - off(A.venue_tz, noon), [hh, mm] = a.tip_off.split(":").map(Number), utc = new Date(app.parseDate(d) + (hh + mm / 60 - off(A.venue_tz, noon)) * 3600000).toISOString();
      const z = app.sleepEstimate({ tipoff_utc: utc, venue_tz: A.venue_tz, venue_city: A.venue_city }, { travel_distance_km: dist, venue_tz: B.venue_tz, venue_city: B.venue_city });
      return { from: `${A.venue_name}, ${A.venue_city}`, to: `${B.venue_name}, ${B.venue_city}`, distance_km: Math.round(dist), distance_miles: Math.round(dist * 0.621371), flight_hours: dist > 50 ? r1(dist / 750 + 0.75) : 0, time_zones: shift ? `${Math.abs(shift)} h ${shift > 0 ? "east, they lose" : "west, they gain"} time` : "same time",
        altitude_m: { from: A.venue_elevation_m, to: B.venue_elevation_m }, asleep_at_the_earliest: `${z.time} in ${z.city}, after a ${a.tip_off} game`, note: "A straight line from arena to arena, at 750 km/h plus 45 minutes on the ground. Sleep counts 2.5 hours of game and one hour after it." };
    } },
};
export const stat = (x) => ({ player: x.player, minutes: Math.round(+x.minutes || 0), points: x.points, rebounds: x.rebounds, assists: x.assists, steals: x.steals, blocks: x.blocks, turnovers: x.turnovers, shots: x.fg.join("-"), threes: x.fg3.join("-"), free_throws: x.ft.join("-"), plus_minus: x.plus_minus, days_of_rest: x.player_rest_days, load: x.load });
