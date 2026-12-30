/* The same detail as nba_travel() and nba_player_travel() in the airball package, for a window of days.
   Answers are tables: the names of the columns once, then one row for each game. */
import { z } from "zod";
import { app, season, toTeam, toDate, toPlayer, today, teamName, logs, reports, link, r1, thisSeason, DAY, between, noBoxYet, waiting } from "./league.js";
import { Problem } from "./data.js";
import { args } from "./team-tools.js";

const { team, day } = args;
const PHASE = { regular: "regular season", playoffs: "playoffs", play_in: "play-in", cup_final: "Cup final" };
const MPH = 550;            /* flight_speed in airball */
const RETURN_HOME = 20;     /* return_home in airball: after a gap this long they went home first */
const clock = (utc, tz) => (utc ? new Intl.DateTimeFormat("en-GB", { timeZone: tz || "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(utc)) : null);
const r2 = (n) => Math.round(n * 100) / 100;
const yes = (v) => (v == null ? null : v ? "yes" : "no");

/* Every game of a team in a season with its trip, playoffs included, as nba_travel() gives it. */
export function travelRows(s, t) {
  const rows = s.raw.filter((r) => r.team === t && PHASE[r.season_phase]).sort((a, b) => (a.tipoff_utc || a.game_date_local) < (b.tipoff_utc || b.game_date_local) ? -1 : 1);
  const home = rows.find((r) => r.is_home && !r.is_neutral_site), density = new Map(s.byTeam[t].map((r) => [r.game_date_local, r.index]));
  return rows.map((r, i) => {
    const p = rows[i - 1], away = (x) => !x.is_home, viaHome = !!p && r.rest_days_calendar >= RETURN_HOME && away(r) && away(p), km = viaHome ? between(p, home) + between(home, r) : r.travel_distance_km, miles = !viaHome && r.travel_distance_mi != null ? r.travel_distance_mi : km == null ? null : km * 0.621371, mi = miles == null ? null : Math.round(miles), shift = r.tz_offset_change_hours;
    return {
      date: r.game_date_local, tip_off_there: clock(r.tipoff_utc, r.venue_tz), tip_off_utc: r.tipoff_utc, phase: PHASE[r.season_phase], opponent: teamName(r.opponent), where: r.is_neutral_site ? "neutral" : r.is_home ? "home" : "away",
      result: r.score_for == null ? null : `${+r.score_for > +r.score_against ? "W" : "L"} ${r.score_for}-${r.score_against}`,
      city: r.venue_city, route: !p ? null : r.travel_distance_km === 0 ? "no travel" : `${p.venue_city} - ${r.venue_city}`, went_home_first: yes(viaHome),
      distance_km: km == null ? null : Math.round(km), distance_miles: mi, flight_hours: mi ? r2(Math.max(mi / MPH, 55 / 60)) : mi, direction: shift == null ? null : shift > 0 ? "east" : shift < 0 ? "west" : "none", time_zones_hours: shift,
      rest_days: r.rest_days_calendar, hours_since_last_tip_off: r.hours_since_prev_tipoff ?? (p?.tipoff_utc && r.tipoff_utc ? r1((Date.parse(r.tipoff_utc) - Date.parse(p.tipoff_utc)) / 3600000) : null), back_to_back: yes(r.is_back_to_back), three_in_four: yes(r.is_three_in_four), four_in_six: yes(r.is_four_in_six),
      games_last_7_days: r.games_in_prev_7d_incl, games_last_14_days: r.games_in_prev_14d_incl, games_next_7_days: r.games_in_next_7d_incl, games_next_14_days: r.games_in_next_14d_incl, back_to_backs_last_14_days: r.back_to_backs_in_prev_14d,
      km_last_7_days: r.cumulative_travel_km_7d == null ? null : Math.round(r.cumulative_travel_km_7d), km_last_14_days: r.cumulative_travel_km_14d == null ? null : Math.round(r.cumulative_travel_km_14d),
      altitude_m: r.venue_elevation_m, altitude_change_m: r.elevation_change_m, high_altitude: yes(r.is_high_altitude_venue),
      opponent_rest_days: r.opponent_rest_days, rest_advantage_days: r.rest_advantage_days, rest_advantage_hours: r.rest_advantage_hours, travel_advantage_km: r.travel_advantage_km == null ? null : Math.round(r.travel_advantage_km), time_zone_advantage_hours: r.tz_advantage_hours,
      density: density.get(r.game_date_local) ?? null, _r: r };
  });
}
const COLUMNS = ["date", "tip_off_there", "tip_off_utc", "phase", "opponent", "where", "result", "city", "route", "went_home_first", "distance_km", "distance_miles", "flight_hours", "direction", "time_zones_hours", "rest_days", "hours_since_last_tip_off", "back_to_back", "three_in_four", "four_in_six",
  "games_last_7_days", "games_last_14_days", "games_next_7_days", "games_next_14_days", "back_to_backs_last_14_days", "km_last_7_days", "km_last_14_days", "altitude_m", "altitude_change_m", "high_altitude", "opponent_rest_days", "rest_advantage_days", "rest_advantage_hours", "travel_advantage_km", "time_zone_advantage_hours", "density"];
/* Columns where every row says the same go in one line above the table, and empty ones are left out. */
function table(rows, names) {
  const same = {}, keep = names.filter((c) => { const v = new Set(rows.map((r) => r[c] ?? null)); if (v.size === 1 && v.has(null) && c !== "result") return false; if (rows.length > 1 && v.size === 1 && ["phase", "went_home_first", "result", "high_altitude", "status"].includes(c)) { same[c] = [...v][0] ?? "none yet"; return false; } return true; });
  return { the_same_in_every_game: Object.keys(same).length ? same : undefined, columns: keep, rows: rows.map((r) => keep.map((c) => r[c] ?? null)) };
}
const arenas = (rows) => { const m = new Map(rows.map(({ _r: r }) => [r.venue_name + r.venue_city, { arena: r.venue_name, city: r.venue_city, latitude: r.venue_lat, longitude: r.venue_lon, time_zone: r.venue_tz, altitude_m: r.venue_elevation_m }])); return [...m.values()]; };
const total = (l, k) => l.reduce((n, r) => n + (+r[k] || 0), 0);
const sums = (l) => ({ games: l.length, home: l.filter((r) => r._r.is_home).length, away: l.filter((r) => !r._r.is_home).length, back_to_backs: l.filter((r) => r.back_to_back === "yes").length, three_in_four: l.filter((r) => r.three_in_four === "yes").length, flights: l.filter((r) => r.distance_km > 0).length,
  distance_km: Math.round(total(l, "distance_km")), distance_miles: Math.round(total(l, "distance_miles")), flight_hours: r1(total(l, "flight_hours")), hours_east: total(l.filter((r) => r.time_zones_hours > 0), "time_zones_hours"), hours_west: -total(l.filter((r) => r.time_zones_hours < 0), "time_zones_hours"),
  games_with_less_rest_than_the_opponent: l.filter((r) => r.rest_advantage_days < 0).length, games_with_more_rest: l.filter((r) => r.rest_advantage_days > 0).length });
const NOTE = "The same numbers as nba_travel() in the airball package. Each row has the trip into that game. Distances are straight lines from arena to arena and flight hours are worked out at 550 mph with a minimum of 55 minutes, so without the time on the ground that trip_between adds. Advantages are this team minus the opponent, so a minus in rest means less rest. Games in the last days include this one. Density is the app's score, 0 to 100, higher is harder.";
function dates(a, back) {
  const from = toDate(a.from, back ? app.addDays(today(), 1 - a.days) : today()), to = app.addDays(from, a.days - 1);
  return { from, to, y: app.seasonForDate(from) };
}
const inside = (from, to) => (r) => r.date >= from && r.date <= to;

export const travelTools = {
  team_travel_details: {
    title: "Travel and schedule, every detail",
    text: "The full table for a team, one row per game with everything airball's nba_travel() gives: tip-off, route, distance, flight time, direction, time zones, rest, hours since the last game, density counts, kilometres in 7 and 14 days, altitude, and rest and travel advantage over the opponent. Use it when someone asks for travel or schedule details, for example the next 30 days.",
    input: { team, from: day("First day, today if left out."), days: z.number().int().min(1).max(240).default(30).describe("How many days. A whole season is 240") },
    async run(a) {
      const t = toTeam(a.team), { from, to, y } = dates(a), s = await season(y), all = travelRows(s, t), l = all.filter(inside(from, to));
      if (!l.length) { const next = all.find((r) => r.date > to); throw new Problem(`${teamName(t)} have no games from ${from} to ${to}.` + (next ? ` The next one is on ${next.date}.` : "")); }
      return { team: teamName(t), season: s.label, from, to, totals: sums(l), ...table(l, COLUMNS), arenas: arenas(l), note: NOTE, link: link({ view: "team", team: t, season: y, scope: "stretch", from, days: Math.min(31, Math.max(3, a.days)) }) };
    } },

  player_travel_details: {
    title: "A player's travel and schedule, every detail",
    text: "The full table for one player, as airball's nba_player_travel(): every game of his team in the window, whether he played, his minutes and his own days of rest next to the team's, with the route, distance, flight, time zones, density counts and altitude. Looks back 30 days unless you give a first day. With a first day of today it gives the games to come.",
    input: { player: z.string().describe("Player name or part of it"), team: z.string().optional().describe("His team then. Needed for older seasons if he has changed teams"), from: day("First day. The last 30 days if left out."), days: z.number().int().min(1).max(240).default(30).describe("How many days. A whole season is 240") },
    async run(a) {
      const { from, to, y } = dates(a, true), old = y < thisSeason(), p = await toPlayer(a.player, old ? null : a.team), s = await season(y), ts = old ? [a.team ? toTeam(a.team) : p.team] : p.teams.size ? [...new Set([...p.teams, p.team])] : [p.team];
      const sheets = await Promise.all(ts.map((t) => logs(t, y))), none = new Map(ts.map((t, i) => [t, noBoxYet(s, t, sheets[i])])), mine = sheets.flat().filter((l) => l.player_id === p.id).sort((m, n) => m._ms - n._ms);
      if (old && !mine.length) throw new Problem(`${p.name} has no games with ${teamName(ts[0])} that season. If he was with another team, name it.`);
      const coming = travelRows(s, p.team).find((r) => r.date >= today() && r._r.score_for == null)?.date;
      /* With which team he was on a day: the one of his last game until then. */
      const on = (d) => (old ? ts[0] : d >= today() ? p.team : (mine.filter((l) => l.game_date <= d).pop() || mine[0])?.team || p.team), by = new Map(mine.map((l) => [l.game_date, l]));
      const l = ts.flatMap((t) => travelRows(s, t).filter(inside(from, to)).filter((r) => on(r.date) === t).map((r) => ({ ...r, team: t }))).sort((m, n) => (m.date < n.date ? -1 : 1)).map((r) => {
        const g = by.get(r.date), last = mine.filter((x) => x.game_date < r.date).pop(), done = r._r.score_for != null;
        return { ...r, status: g ? "played" : done && none.get(r.team).includes(r.date) ? "box score not in yet" : done ? "did not play" : r.date < today() ? "result not in yet" : "to come", minutes: g ? Math.round(+g.minutes) : null, points: g ? g.points : null, load: g ? g.load : null, his_rest_days: g ? g.player_rest_days : done || !last || r.date !== coming || none.get(r.team).length ? null : Math.round((app.parseDate(r.date) - last._ms) / DAY) - 1, team_rest_days: r.rest_days }; });
      if (!l.length) throw new Problem(`There are no games for ${p.name} from ${from} to ${to}.`);
      const f = to >= today() && !old ? app.reportFor(await reports(p.team, y, true).catch(() => [])) : null, listed = f && app.listedPlayers(f.report).find((x) => String(x.player_id) === p.id), was = l.filter((r) => r.status === "played"), cols = ["date", "status", "minutes", "points", "load", "his_rest_days", "team_rest_days", ...(ts.length > 1 ? ["team"] : []), ...COLUMNS.filter((c) => c !== "date" && c !== "rest_days")];
      return { player: p.name, not_complete: waiting(l.filter((r) => r.status === "box score not in yet").map((r) => r.date)), team: teamName(old ? ts[0] : p.team), season: s.label, from, to, on_the_injury_report: listed ? `${listed.status}, ${listed.reason}, list of ${f.report.date}` : undefined,
        totals: { team_games: l.length, played: was.length, did_not_play: l.filter((r) => r.status === "did not play").length || undefined, to_come: l.filter((r) => r.status === "to come").length || undefined, not_in_yet: l.filter((r) => /not in yet/.test(r.status)).length || undefined, minutes: total(was, "minutes") || undefined, back_to_backs_played: was.filter((r) => r.his_rest_days === 0).length, trips_into_games_he_played_km: Math.round(total(was, "distance_km")), all_team_trips_km: Math.round(total(l, "distance_km")) },
        ...table(l, cols), arenas: arenas(l), note: "The trips are the team's. If he did not play he probably still travelled, so his real distance is between the two totals. His rest is the days off since the last game he played. For games to come it is given only for the next one. " + NOTE, link: link({ view: "players", team: p.team, player: old ? undefined : p.id }) };
    } },
};
