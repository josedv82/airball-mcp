import { z } from "zod";
import { app, season, findGame, toTeam, toDate, toSeason, teamName, short, link, forecast, forecasts, played, r1, thisSeason, label, today, nextGame, other } from "./league.js";
import { modelFile, Problem } from "./data.js";
import { args } from "./team-tools.js";
import { gameArgs, who } from "./game-tools.js";

const homeRow = (g, o) => (g.is_home ? g : o);
async function chance(a) {
  const { s, g, o } = await findGame(a.team, a.date), H = homeRow(g, o), f = await forecast(s, H);
  if (!f.p) throw new Problem(f.why_not);
  return { s, g, o, H, p: f.p, index: f.index, names: [short(H.team), short(H.opponent)] };
}
const both = (c) => ({ [c.names[0]]: app.winPct(c.p, true), [c.names[1]]: app.winPct(c.p, false) });
const result = (H) => (played(H) ? `${short(H.team)} ${H.score_for}, ${short(H.opponent)} ${H.score_against}` : undefined);
const NOTE = "Win chances are percentages from the model. It is right in about two games out of three.";

export const winTools = {
  win_chance: {
    title: "Win chance and what moves it",
    text: "The model's win chance for a team's next game, or for a game already played as it was before tip-off, with the things that push it most to each side in plain words. Later games have no win chance.",
    input: { ...gameArgs, reasons: z.number().int().min(3).max(12).default(6).describe("How many reasons to give") },
    async run(a) {
      const c = await chance(a), rows = app.mainFactors(app.forceRows(c.index.factors, c.p), a.reasons);
      return { game: who(c.H), date: c.H.game_date_local, win_chance: both(c), result: result(c.H),
        reasons: rows.map((x) => { const [words, detail] = [].concat(app.plainFactor(x.key, x.raw, c.names[0], c.names[1])); return { helps: x.shap > 0 ? c.names[0] : c.names[1], what: detail ? `${words}, ${detail}` : words, points_of_win_chance: Math.abs(r1(100 * x.shap * c.p.p * (1 - c.p.p))) }; }),
        note: NOTE + " The points are approximate and biggest first.", injury_report_used: c.index.report, link: link({ view: "game", team: c.g.team, date: c.H.game_date_local, season: c.s.y }) };
    } },

  explain_win_chance: {
    title: "How the model got to its win chance",
    text: "Step by step, in plain words: every game starts from two equal teams, then four big questions (strength, players, margin, who played yesterday) and 250 small corrections. Use it when someone asks why or how.",
    input: gameArgs,
    async run(a) {
      const c = await chance(a), file = await modelFile(`steps-${c.s.y}.json`), names = c.index.factors.map((f) => f[0]), walk = app.walkSteps(file, c.index.factors, c.p.id);
      if (!walk || Math.abs(walk.steps[walk.steps.length - 1].chance - c.p.p) > 0.006) throw new Problem("The steps of this game are not available. win_chance still has the main reasons.");
      const [H, A] = c.names, words = app.moveWords(names, file.games[c.p.id], H, A), fixes = app.stepCorrections(walk, 3), pct = (v) => r1(100 * v), stops = [walk.start, ...walk.first, ...fixes.list.map((x) => x.chance)];
      const move = (i) => ({ [`${H}_goes_to`]: pct(stops[i]), change: r1(100 * (stops[i] - stops[i - 1])) }), k = walk.first.length;
      return { game: who(c.H), date: c.H.game_date_local, win_chance: both(c), result: result(c.H),
        story: app.winStory({ start: 100 * walk.start, moves: walk.first.map((v, i) => 100 * (v - stops[i])), facts: words.map((w) => w[2]), fix: 100 * (stops[stops.length - 1] - stops[k]), about: fixes.all[0]?.name, end: app.winPct(c.p, true) }, H, A, H),
        steps: [{ step: "Two equal teams, one at home", [`${H}_starts_at`]: pct(walk.start) }, ...words.map((w, i) => ({ step: w[0], answer: w[2], ...move(i + 1) })),
          ...fixes.list.map((f, i) => ({ step: f.rest ? `The other ${f.rest} topics` : `Small corrections about ${f.name}`, times_the_model_looks_at_it: f.times, asks: f.asked ? app.askedWords(f.asked, H, A).map((w) => `${w.q} ${w.yes == null ? "Not known yet" : (w.yes ? "Yes" : "No") + (w.fact ? ", " + w.fact : "")}`) : undefined, ...move(k + i + 1) }))],
        note: `All numbers are ${H}'s win chance in percent. The same steps can be played on the app.`, link: link({ view: "game", team: c.g.team, date: c.H.game_date_local, season: c.s.y, win: "steps" }) };
    } },

  what_if: {
    title: "What if a player sits out or plays less?",
    text: "Works out a team's next game again with other minutes for one or more players, on either team, and gives the new win chance with a likely range. 0 minutes means he sits out. It also works for bringing back a player who is out.",
    input: { team: args.team, changes: z.array(z.object({ player: z.string().describe("Player name"), minutes: z.number().min(0).max(44) })).min(1).max(10) },
    async run(a) {
      const c = await chance({ team: a.team });
      if (played(c.H)) throw new Problem("What if works only for a game that has not started.");
      const [steps, raw] = await Promise.all([modelFile(`steps-${c.s.y}.json`), modelFile(`players-${c.s.y}.json`)]), game = steps.games[c.p.id], g = raw.games[c.p.id];
      if (!game || !g) throw new Problem("The model has no players for this game yet.");
      const file = { slope: raw.slope, slopes: raw.slopes, games: { [c.p.id]: { low: g.low, home: g.home.map(app.readPlayer), away: g.away.map(app.readPlayer) } } }, sides = file.games[c.p.id], pool = [...sides.home.map((p) => ({ ...p, side: 0 })), ...sides.away.map((p) => ({ ...p, side: 1 }))], minutes = {}, done = [];
      a.changes.forEach((x) => { const p = match(pool, x.player); if (p.usual < 10) throw new Problem(`${p.name} usually plays under ten minutes, too few to work this out.`); minutes[p.id] = x.minutes; done.push({ player: p.name, team: c.names[p.side], usually: Math.round(p.usual), listed_out: p.out || undefined, now: x.minutes ? x.minutes + " minutes" : "sits out" }); });
      const r = app.whatIfChance(c.index.factors.map((f) => f[0]), steps.models[game[0]], game, file, c.p.id, minutes), isHome = c.g.is_home, before = app.winPct(c.p, isHome), after = app.winPct({ p: r.chance }, isHome), d = after - before;
      const all = r.draws.map((v) => (isHome ? 100 : -100) * (v - c.p.p)).sort((x, y) => x - y), n = all.length, lo = Math.min(d, Math.round(all[Math.floor(n * 0.1)])), hi = Math.max(d, Math.round(all[Math.ceil(n * 0.9) - 1])), sign = (v) => (v > 0 ? "+" : "") + v;
      return { game: who(c.H), date: c.H.game_date_local, team: teamName(c.g.team), changes: done, win_chance_before: before, win_chance_after: after, change_in_points: d, likely_range: `${sign(lo)} to ${sign(hi)} points`,
        note: "When a player plays less, his teammates share his minutes. The range is 8 times out of 10. It is an estimate, not a promise.", link: link({ view: "game", team: c.g.team, date: c.H.game_date_local, season: c.s.y, win: "whatif" }) };
    } },

  player_scores: {
    title: "How much each player matters",
    text: "Each player's score from 40 to 99 for a team's next game, with its likely range, his usual minutes and what he is worth in points per game. 75 is an average player.",
    input: { team: args.team },
    async run(a) {
      const c = await chance({ team: a.team }), raw = await modelFile(`players-${c.s.y}.json`), g = raw.games[c.p.id];
      if (!g) throw new Problem("The model has no players for this game yet.");
      const list = g[c.g.is_home ? "home" : "away"].map(app.readPlayer).filter((p) => p.usual >= 10).sort((x, y) => y.score - x.score);
      return { team: teamName(c.g.team), next_game: who(c.H), date: c.H.game_date_local, players: list.map((p) => ({ player: p.name, score: p.score, likely: `${p.lo} to ${p.hi}`, usual_minutes: Math.round(p.usual), points_a_game_against_an_average_player: r1(p.value), out: p.out || undefined })),
        note: "From his box scores and how his team did when he played, this season and last. It is about winning, not talent.", link: link({ view: "game", team: c.g.team, date: c.H.game_date_local, season: c.s.y, win: "whatif" }) };
    } },

  model_track_record: {
    title: "How often the model is right",
    text: "The model's track record on games it had never seen, by season, against always picking the stronger team or the home team, and whether 65% really means 65%.",
    input: {},
    async run() {
      const m = await modelFile("model-card.json"), pc = (v) => Math.round(1000 * v + 1e-6) / 10, row = (x) => ({ seasons: x.label, games: x.games, model_right: pc(x.right), pick_the_stronger_team: pc(x.stronger), pick_the_home_team: pc(x.home) });
      return { trained_on: m.train, all: row(m.all), by_season: m.seasons.map(row), this_season_so_far: m.this_season ? row(m.this_season) : undefined, when_it_says: (m.calibration || []).map((x) => ({ said: pc(x.said), happened: pc(x.was), games: x.games })),
        note: "Percentages. Each season was forecast by a model that had only seen earlier ones.", link: link({ view: "league", tab: "model" }) };
    } },

  past_win_chances: {
    title: "How the win chances turned out",
    text: "Win chances of games already played against what happened, for a team or the whole league: how often the favourite won and the biggest surprises.",
    input: { team: z.string().optional().describe("Only this team. The whole league if left out"), season: args.seasonArg, from: args.day("First day,"), to: args.day("Last day,"), surprises: z.number().int().min(1).max(15).default(5) },
    async run(a) {
      const from = toDate(a.from, null), to = toDate(a.to, null), s = await season(a.season ? toSeason(a.season) : from ? app.seasonForDate(from) : undefined), t = a.team && toTeam(a.team), index = await forecasts(s.y);
      const list = s.rows.filter((r) => r.is_home && played(r) && (!t || r.team === t || r.opponent === t) && (!from || r.game_date_local >= from) && (!to || r.game_date_local <= to)).map((r) => ({ r, p: app.predictionFor(index, r) })).filter((x) => x.p);
      if (!list.length) throw new Problem("There are no games with a win chance there.");
      const home = (x) => +x.r.score_for > +x.r.score_against, right = list.filter((x) => (x.p.p > 0.5) === home(x)).length, won = (x) => (home(x) ? x.p.p : 1 - x.p.p), k = right / list.length, half = 196 * Math.sqrt((k * (1 - k)) / list.length);
      return { who: t ? teamName(t) : "All teams", season: s.label, games: list.length, favourite_won: right, percent_right: r1(100 * k), likely_range: `${Math.max(0, Math.round(100 * k - half))} to ${Math.min(100, Math.round(100 * k + half))}%`,
        this_team: t ? { expected_wins: r1(list.reduce((n, x) => n + (x.r.team === t ? x.p.p : 1 - x.p.p), 0)), real_wins: list.filter((x) => home(x) === (x.r.team === t)).length } : undefined,
        biggest_surprises: list.slice().sort((x, y) => won(x) - won(y)).slice(0, a.surprises).map((x) => ({ date: x.r.game_date_local, game: who(x.r), score: result(x.r), winner_had: Math.round(100 * won(x)) + "%" })),
        note: "The win chances are the ones from before each game. The range says how sure the percentage is with this many games." };
    } },
};
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, "").trim();
function match(pool, text) {
  const q = plain(text), tests = [(p) => plain(p.name) === q, (p) => plain(p.name).split(" ").includes(q), (p) => q.length > 2 && plain(p.name).includes(q)];
  for (const f of tests) { const hits = pool.filter(f); if (hits.length === 1) return hits[0]; if (hits.length) throw new Problem(`"${text}" could be ${hits.map((p) => p.name).join(" or ")}. Which one?`); }
  throw new Problem(`${text} is not on the model's list for this game. It has ${pool.filter((p) => p.usual >= 10).map((p) => p.name).join(", ")}.`);
}
