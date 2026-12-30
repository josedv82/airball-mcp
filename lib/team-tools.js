import { z } from "zod";
import { app, season, toSeason, toTeam, toDate, teamName, short, TEAMS, nextGame, line, wl, r1, km, rank, link, thisSeason, today, label, played, tip, restWords, other, FIRST } from "./league.js";
import { Problem } from "./data.js";

const team = z.string().describe("Team name, city or three letters, e.g. Detroit, Pistons or DET");
const seasonArg = z.coerce.string().optional().describe("Year the season starts in, e.g. 2026 for 2026-27. This season if left out");
const day = (what) => z.string().optional().describe(what + " YYYY-MM-DD, today or tomorrow");
export const args = { team, seasonArg, day };

const ranked = (s, key) => (t) => rank(TEAMS.map((x) => s.sums[x][key]), s.sums[t][key]);
const back = (r) => app.isTired(r.profile);
export const record = (rows) => { const w = wl(rows); return w.games ? `${w.won}-${w.lost}` : "none yet"; };

/* Which games of a team fit. Used by team_schedule and results_in_situation. */
export const REST = { back_to_back: back, "3_in_4": (r) => /3IN4/.test(r.profile), back_to_back_and_3_in_4: (r) => r.profile === "3IN4-B2B", "1_day": (r) => r.restDays === 1,
  "2_days": (r) => r.restDays === 2, "3_or_more_days": (r) => r.restDays == null || r.restDays >= 3, no_back_to_back: (r) => !back(r) };

export const teamTools = {
  team_overview: {
    title: "A team's season at a glance",
    text: "Record, next game, last five games, how hard the schedule is against the other 29 teams, back-to-backs, travel and the hardest games still to come. Start here for general questions about a team.",
    input: { team, season: seasonArg },
    async run(a) {
      const t = toTeam(a.team), s = await season(toSeason(a.season)), rows = s.byTeam[t], sum = s.sums[t], next = nextGame(s, t), i = rows.indexOf(next);
      const reg = rows.filter(app.countsRegular), done = rows.filter(played), left = rows.filter((r) => !played(r) && next && r._ms >= next._ms);
      const place = (k) => ranked(s, k)(t) + " of 30";
      const seven = next ? rows.slice(i, i + 7) : [];
      return {
        team: teamName(t), season: s.label, record: record(reg), at_home: record(reg.filter((r) => r.is_home)), away: record(reg.filter((r) => !r.is_home)),
        next_game: next && { ...line(next), tip_off: tip(next), is_it_hard: `${next.difficulty} out of 100, ${next.difficultyBand.toLowerCase()}` },
        next_seven_games: seven.length ? { from: seven[0].game_date_local, to: seven[seven.length - 1].game_date_local, average_density: r1(seven.reduce((n, r) => n + r.index, 0) / seven.length), back_to_backs: seven.filter(back).length } : undefined,
        whole_season: { average_density: sum.avgIndex, rank: place("avgIndex"), back_to_backs: sum.b2b, back_to_backs_rank: place("b2b"), three_in_four: sum.threeInFour,
          travel_km: sum.travelKm, travel_rank: place("travelKm"), games_with_two_or_more_days_less_rest: sum.restDeficit2 },
        still_to_come: next && { games: left.length, back_to_backs: left.filter(back).length },
        last_five: done.slice(-5).reverse().map(line),
        hardest_games_to_come: left.slice().sort((x, y) => y.index - x.index).slice(0, 5).map(line),
        note: "Density goes from 0 to 100. Higher is harder, and a typical game is about 38. Rank 1 is the hardest schedule or the most.",
        link: link({ view: "team", team: t, season: s.y }) };
    } },

  team_schedule: {
    title: "A team's games, filtered",
    text: "Lists games of one team with result, density, rest, travel and time zones. Filter by dates, opponent, home or away, played or still to come, and rest. Sort by date or by the hardest first.",
    input: { team, season: seasonArg, from: day("First day,"), to: day("Last day,"), opponent: z.string().optional().describe("Only against this team"),
      where: z.enum(["home", "away"]).optional(), status: z.enum(["played", "to_come"]).optional(), rest: z.enum(Object.keys(REST)).optional().describe("Only games after this much rest"),
      one_sided: z.enum(["tired", "fresh"]).optional().describe("tired: only this team played the day before. fresh: only the opponent did"),
      sort: z.enum(["date", "hardest"]).default("date"), limit: z.number().int().min(1).max(40).default(15) },
    async run(a) {
      const t = toTeam(a.team), from = toDate(a.from, null), to = toDate(a.to, null), s = await season(a.season ? toSeason(a.season) : from ? app.seasonForDate(from) : undefined), opp = a.opponent && toTeam(a.opponent), next = nextGame(s, t);
      let rows = s.byTeam[t].filter((r) => (!from || r.game_date_local >= from) && (!to || r.game_date_local <= to) && (!opp || r.opponent === opp) && (!a.where || r.is_home === (a.where === "home")) &&
        (!a.status || (a.status === "played") === played(r)) && (!a.rest || REST[a.rest](r)) && (!a.one_sided || app.nightOf(r) === a.one_sided));
      const n = rows.length;
      if (a.sort === "hardest") rows = rows.slice().sort((x, y) => y.index - x.index);
      /* Without dates, start at the next game and not in October. */
      else if (!from && !to && !opp && !a.status && !a.rest && !a.one_sided && next && n > a.limit) { const i = rows.findIndex((r) => r._ms >= next._ms); if (i >= 0) rows = rows.slice(i); }
      return { team: teamName(t), season: s.label, games_that_fit: n, record_in_them: record(rows.length === n ? rows : []) || undefined, shown: Math.min(a.limit, rows.length), games: rows.slice(0, a.limit).map(line), link: link({ view: "team", team: t, season: s.y, tab: "table" }) };
    } },

  next_stretch: {
    title: "Any 3 to 31 days of a team",
    text: "The next days of a team, or any window: games, days off, travel, density, how it compares with the other 29 teams on the same dates, and the hard spots with the reason for each. Good for planning training, recovery and travel.",
    input: { team, from: day("First day, today if left out."), days: z.number().int().min(3).max(31).default(14) },
    async run(a) {
      const t = toTeam(a.team), from = toDate(a.from, today()), s = await season(app.seasonForDate(from)), rows = s.byTeam[t], x = app.stretchSummary(rows, from, a.days), L = app.stretchLeague(s.byTeam, t, from, a.days);
      const words = { less_rest: (v) => v + " more rest days for the opponent", b2b: () => "back-to-back", three_in_four: () => "third game in four days", four_in_six: () => "fourth game in six days",
        altitude: (v) => "altitude, " + v + " m", east: (v) => v + " time zones east", long_trip: (v) => "long trip, " + v + " km", late_sleep: (v) => "asleep at " + v + " at the earliest" };
      const why = new Map(app.pinchPoints(rows, from, a.days).map((p) => [p.row, p.why.map((w) => words[w.type](w.value))]));
      const cmp = (k) => ({ this_team: L[k].value, league_middle: L[k].median, rank: `${L[k].rank} of 30${L[k].tied ? ", tied" : ""}` });
      return { team: teamName(t), from, to: x.to, days: a.days, in_a_sentence: app.stretchVerdict({ ...x, rank: L.avgIndex.rank }), games: x.games, home: x.home, away: x.away, days_without_a_game: x.daysOff,
        against_the_league: { games: cmp("games"), travel_km: cmp("travelKm"), back_to_backs: cmp("b2b"), density: cmp("avgIndex"), games_with_less_rest_than_the_opponent: cmp("lessRest") },
        day_by_day: app.stretchRows(rows, from, a.days).map((r) => { const z = app.sleepEstimate(r, rows[rows.indexOf(r) + 1]);
          return { ...line(r), city: r.venue_city, hard_because: why.get(r), asleep_at_the_earliest: z && z.night ? `${z.time} in ${z.city}${z.flies ? ", after the flight" : ""}` : undefined }; }),
        note: "Rank 1 is the most, so the hardest. Trips are straight lines from arena to arena. The sleep time is an estimate: the game, one hour, and the flight if there is one that night.",
        link: link({ view: "team", team: t, season: s.y, scope: "stretch", from, days: a.days }) };
    } },

  next_road_trip: {
    title: "A team's next road trip",
    text: "Finds the next run of two or more games away from home and gives each stop: rest, flight, time zones, altitude, and when they are back home.",
    input: { team, after: day("Look from this day on, today if left out.") },
    async run(a) {
      const t = toTeam(a.team), d = toDate(a.after, today()), s = await season(app.seasonForDate(d)), rows = s.byTeam[t], trip = app.nextRoadTrip(rows, app.parseDate(d));
      if (!trip) return { team: teamName(t), answer: "There are no more road trips of two or more games this season." };
      const legs = rows.filter((r) => r.game_date_local >= trip.from && r.game_date_local <= trip.to);
      return { team: teamName(t), from: trip.from, to: trip.to, games: trip.games, travel_km: Math.round(legs.reduce((n, r) => n + (+r.travel_distance_km || 0), 0)), back_to_backs: legs.filter(back).length,
        stops: legs.map((r) => ({ ...line(r), from_city: r.prevCity, city: r.venue_city, altitude_m: r.venue_elevation_m >= 1000 ? r.venue_elevation_m : undefined, tip_off: tip(r) })),
        first_game_after_it: trip.back && { ...line(trip.back), flight_home_km: km(trip.back.travel_distance_km) }, link: link({ view: "team", team: t, season: s.y, scope: "stretch", from: trip.from, days: trip.days }) };
    } },

  rest_and_results: {
    title: "How a team does by days of rest",
    text: "A team's record by rest before the game, at home and away, after flying east or west, and on nights when only one of the two teams played the day before.",
    input: { team, season: seasonArg },
    async run(a) {
      const t = toTeam(a.team), s = await season(toSeason(a.season)), rows = s.byTeam[t].filter(app.countsRegular), group = (f) => { const g = rows.filter(f); return { games_in_season: g.length, record: record(g) }; }, dir = app.travelDirection(s.byTeam[t]);
      return { team: teamName(t), season: s.label, by_rest: Object.fromEntries(Object.keys(app.PROFILE_LABEL).map((p) => [app.PROFILE_LABEL[p], group((r) => r.profile === p)])),
        home: group((r) => r.is_home), away: group((r) => !r.is_home), after_going_east: group((r) => +r.tz_offset_change_hours > 0), after_going_west: group((r) => +r.tz_offset_change_hours < 0),
        only_this_team_played_the_day_before: group((r) => app.nightOf(r) === "tired"), only_the_opponent_played_the_day_before: group((r) => app.nightOf(r) === "fresh"),
        trips: { east: dir.eastGames, east_km: dir.eastKm, west: dir.westGames, west_km: dir.westKm },
        note: "One team in one season is too few games to prove anything. For what rest is worth, use back_to_back_cost.", link: link({ view: "team", team: t, season: s.y }) };
    } },

  this_season_against_last: {
    title: "A team's schedule against last season",
    text: "Is the schedule harder than last season? Density, back-to-backs, three games in four days, travel and rest, both seasons for 82 games.",
    input: { team, season: seasonArg },
    async run(a) {
      const t = toTeam(a.team), y = toSeason(a.season);
      if (y <= FIRST) throw new Problem("There is no season before " + label(FIRST) + ".");
      const [s, p] = await Promise.all([season(y), season(y - 1)]);
      /* Last season on this season's scale, as in the app. */
      const old = app.seasonSummary(app.computeSeason(app.regularSeasonOnly(p.raw), app.DEFAULT_WEIGHTS, 7, s.scale).byTeam[t]), now = s.sums[t], per = (x, k) => r1((x[k] * 82) / Math.max(1, x.games));
      const row = (k, f = per) => ({ this_season: f(now, k), last_season: f(old, k) });
      return { team: teamName(t), seasons: [s.label, p.label], average_density: row("avgIndex", (x, k) => x[k]), back_to_backs: row("b2b"), three_games_in_four_days: row("threeInFour"), games_with_two_or_more_days_less_rest: row("restDeficit2"),
        travel_km: row("travelKm", (x, k) => Math.round((x[k] * 82) / Math.max(1, x.games))), trips_east: row("east"), record: { this_season: record(s.byTeam[t].filter(app.countsRegular)), last_season: record(p.byTeam[t].filter(app.countsRegular)) },
        note: "Counts are for 82 games, so a shorter season can be compared.", link: link({ view: "team", team: t, season: s.y }) };
    } },

  compare_teams: {
    title: "Two to six teams side by side",
    text: "Compares teams over a whole season or a window of days: record, strength, density, back-to-backs, travel, rest and one-sided nights.",
    input: { teams: z.array(z.string()).min(2).max(6), season: seasonArg, from: day("Compare only from this day,"), days: z.number().int().min(3).max(31).optional().describe("With from: how many days, 14 if left out") },
    async run(a) {
      const ts = [...new Set(a.teams.map(toTeam))], from = toDate(a.from, null), s = await season(from ? app.seasonForDate(from) : toSeason(a.season));
      return { season: s.label, window: from ? `${from}, ${a.days || 14} days` : "whole season", teams: ts.map((t) => {
        const rows = s.byTeam[t], n = app.nightCounts(from ? app.stretchRows(rows, from, a.days || 14) : rows, "all"), base = { team: teamName(t), record: record(rows.filter(app.countsRegular)), elo: Math.round(s.elo[t] ?? 1500) };
        const nights = { nights_as_the_only_tired_team: n.tired, nights_as_the_only_fresh_team: n.fresh };
        if (from) { const x = app.stretchSummary(rows, from, a.days || 14); return { ...base, games: x.games, home: x.home, away: x.away, average_density: x.avgIndex, back_to_backs: x.b2b, travel_km: x.travelKm, games_with_less_rest: x.lessRest, ...nights }; }
        const x = s.sums[t]; return { ...base, average_density: x.avgIndex, density_rank: ranked(s, "avgIndex")(t), back_to_backs: x.b2b, three_in_four: x.threeInFour, travel_km: x.travelKm, games_with_two_or_more_days_less_rest: x.restDeficit2, ...nights }; }),
        note: "Tired means the team played the day before. Elo is strength from this season's results only, 1500 is average." };
    } },
};
