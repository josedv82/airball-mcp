/* Seasons, teams, games and players. Every number comes from the density app's own
   functions (vendor/density-app.cjs), so the answers here and on the app are the same. */
import { createRequire } from "node:module";
import { appFile, appOrApi, api, modelFile, now, Problem, BASE } from "./data.js";

const require = createRequire(import.meta.url);
export const app = require("../vendor/density-app.cjs");
export const GLOSSARY = require("../vendor/glossary.json");
export const FIRST = 2018, DAY = 86400000;
export const TEAMS = Object.keys(app.CONFERENCE);
const { CONFERENCE, parseDate, addDays } = app;

/* ---------- small words ---------- */
export const r1 = (v) => (v == null || !isFinite(+v) ? null : Math.round(+v * 10) / 10);
export const km = (v) => (v == null || !isFinite(+v) ? null : Math.round(+v));
/* The NBA's day: a game at 10 pm in Los Angeles still belongs to that day. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now() - 3 * 3600000));
export const label = (y) => y + "-" + String(y + 1).slice(2);
export const thisSeason = () => { const d = today(); return +d.slice(5, 7) >= 10 ? +d.slice(0, 4) : +d.slice(0, 4) - 1; };
export function toSeason(v) {
  const top = thisSeason();
  if (v == null || v === "") return top;
  const y = +String(v).slice(0, 4);
  if (!(y >= FIRST && y <= top)) throw new Problem(`There are seasons from ${label(FIRST)} to ${label(top)}. Give the year it starts in, for example ${top}.`);
  return y;
}
export function toDate(v, or) {
  if (v == null || v === "") return or;
  const t = String(v).trim().toLowerCase(), d = today();
  if (t === "today" || t === "tonight") return d;
  if (t === "tomorrow") return addDays(d, 1);
  if (t === "yesterday") return addDays(d, -1);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || parseDate(t) == null || new Date(parseDate(t)).toISOString().slice(0, 10) !== t)
    throw new Problem(`"${v}" is not a date I can read. Write it like 2026-12-31.`);
  return t;
}
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/* ---------- teams ---------- */
const NAMES = { ATL: "Atlanta Hawks", BOS: "Boston Celtics", BKN: "Brooklyn Nets", CHA: "Charlotte Hornets", CHI: "Chicago Bulls", CLE: "Cleveland Cavaliers",
  DAL: "Dallas Mavericks", DEN: "Denver Nuggets", DET: "Detroit Pistons", GSW: "Golden State Warriors", HOU: "Houston Rockets", IND: "Indiana Pacers",
  LAC: "LA Clippers", LAL: "Los Angeles Lakers", MEM: "Memphis Grizzlies", MIA: "Miami Heat", MIL: "Milwaukee Bucks", MIN: "Minnesota Timberwolves",
  NOP: "New Orleans Pelicans", NYK: "New York Knicks", OKC: "Oklahoma City Thunder", ORL: "Orlando Magic", PHI: "Philadelphia 76ers", PHX: "Phoenix Suns",
  POR: "Portland Trail Blazers", SAC: "Sacramento Kings", SAS: "San Antonio Spurs", TOR: "Toronto Raptors", UTA: "Utah Jazz", WAS: "Washington Wizards" };
const ALSO = { sixers: "PHI", philly: "PHI", "76ers": "PHI", blazers: "POR", cavs: "CLE", mavs: "DAL", wolves: "MIN", clips: "LAC", "los angeles clippers": "LAC",
  dubs: "GSW", gs: "GSW", nola: "NOP", no: "NOP", pels: "NOP", ny: "NYK", bk: "BKN", brk: "BKN", nets: "BKN", sa: "SAS", pho: "PHX", cho: "CHA", okla: "OKC", grizz: "MEM", utah: "UTA", wash: "WAS" };
export const teamName = (t) => NAMES[t] || t;
/* The short names of the app: the city, or the nickname for the two teams of Los Angeles. */
export const short = (t) => ({ LAC: "LA Clippers", LAL: "LA Lakers", POR: "Portland", GSW: "Golden State", OKC: "Oklahoma City", NOP: "New Orleans", NYK: "New York", SAS: "San Antonio" })[t] || teamName(t).split(" ").slice(0, -1).join(" ");
export function toTeam(text) {
  const q = plain(text || "");
  if (!q) throw new Problem("Which team? Give a name like Detroit, Pistons or DET.");
  const up = q.toUpperCase();
  if (NAMES[up]) return up;
  if (ALSO[q]) return ALSO[q];
  const hits = TEAMS.filter((t) => { const n = plain(NAMES[t]); return n === q || n.startsWith(q + " ") || n.endsWith(" " + q); });
  const more = hits.length ? hits : TEAMS.filter((t) => q.length > 2 && plain(NAMES[t]).includes(q));
  if (q === "los angeles" || q === "la") throw new Problem("Lakers or Clippers?");
  if (more.length === 1) return more[0];
  throw new Problem(more.length ? `"${text}" could be ${more.map(teamName).join(" or ")}. Which one?` : `I don't know a team called "${text}".`);
}

/* Kilometres in a straight line between two arenas. */
export function between(A, B) {
  const rad = Math.PI / 180, h = Math.sin(((B.venue_lat - A.venue_lat) * rad) / 2) ** 2 + Math.cos(A.venue_lat * rad) * Math.cos(B.venue_lat * rad) * Math.sin(((B.venue_lon - A.venue_lon) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/* ---------- seasons ---------- */
const worked = new Map();
/* Every game of a season with rest, density, travel, Elo and form. */
export async function season(y = thisSeason()) {
  const saved = y > thisSeason() - 5;
  const { rows, made } = await appOrApi(saved ? `schedule-${y}.json` : null, "/v1/schedule?season=" + y, "games");
  if (!rows.length) throw new Problem("There is no schedule for " + label(y) + " yet.");
  const old = worked.get(y);
  if (old && old.raw === rows) return old;
  const c = app.computeSeason(app.regularSeasonOnly(rows), app.DEFAULT_WEIGHTS, 7), sums = {};
  TEAMS.forEach((t) => { sums[t] = app.seasonSummary(c.byTeam[t] || []); });
  const raws = c.rows.map((r) => r.rawIndex);
  const s = { y, label: label(y), made, raw: rows, rows: c.rows, byTeam: c.byTeam, elo: c.elo, sums,
    scale: { mn: raws.reduce((a, b) => Math.min(a, b), Infinity), mx: raws.reduce((a, b) => Math.max(a, b), -Infinity) } };
  if (worked.size > 9 && !worked.has(y)) worked.delete(worked.keys().next().value);
  worked.set(y, s);
  return s;
}
export const nextGame = (s, t) => (s.y === thisSeason() ? app.nextGame(s.byTeam[t], now()) : null);
export const other = (s, g) => s.byTeam[g.opponent].find((r) => r.game_date_local === g.game_date_local && r.opponent === g.team);
export const played = (g) => g.score_for != null;

/* The game of a team on a day. Without a day it is the next one, or the last one if the season is over. */
export async function findGame(team, date, y) {
  const t = toTeam(team), d = toDate(date, null);
  const s = await season(d ? app.seasonForDate(d) : toSeason(y)), rows = s.byTeam[t];
  if (!d) {
    const g = nextGame(s, t) || rows[rows.length - 1];
    return { s, g, o: other(s, g), next: nextGame(s, t) };
  }
  const g = rows.find((r) => r.game_date_local === d);
  if (!g) {
    const near = rows.slice().sort((a, b) => Math.abs(a._ms - parseDate(d)) - Math.abs(b._ms - parseDate(d))).slice(0, 2).map((r) => r.game_date_local).sort();
    throw new Problem(`${short(t)} don't play on ${d}. The closest games are on ${near.join(" and ")}.`);
  }
  return { s, g, o: other(s, g), next: nextGame(s, t) };
}

/* ---------- how a game looks in an answer ---------- */
export const restWords = (r) => (r.isOpener ? "first game of the season" : app.PROFILE_LABEL[r.profile]);
export function line(r) {
  const out = { date: r.game_date_local, game: (r.is_home ? "vs " : "at ") + teamName(r.opponent) };
  if (app.cupLabel(r)) out.kind = app.cupLabel(r);
  if (r.is_neutral_site) out.neutral_court_in = r.venue_city;
  if (played(r)) out.result = `${r.outcome} ${r.score_for}-${r.score_against}`;
  out.density = r.index;
  out.rest = restWords(r);
  out.rest_days = r.restDays;
  out.opponent_rest_days = r.oppRestDays;
  out.travel_km = km(r.travel_distance_km);
  if (r.tz_offset_change_hours) out.time_zones = Math.abs(r.tz_offset_change_hours) + " h " + (r.tz_offset_change_hours > 0 ? "east" : "west");
  const n = app.nightOf(r);
  if (n) out.one_sided = n === "tired" ? "only this team played the day before" : "only the opponent played the day before";
  return out;
}
export const wl = (rows) => { const p = rows.filter((r) => r.outcome), w = p.filter((r) => r.outcome === "W").length; return { games: p.length, won: w, lost: p.length - w }; };
export const tip = (g) => g.tipoff_utc && { utc: g.tipoff_utc, at_the_arena: new Intl.DateTimeFormat("en-GB", { timeZone: g.venue_tz || "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(g.tipoff_utc)) };
/* 1 is the most. Ties share the better place. */
export const rank = (all, mine) => 1 + all.filter((v) => v > mine).length;

/* A link that opens the app on the same thing. */
export const link = (o) => BASE_APP + "?" + new URLSearchParams(Object.entries(o).filter(([, v]) => v != null)).toString();
const BASE_APP = "https://josedv82.github.io/NBA-Game-Density-App/web/";

/* ---------- players ---------- */
/* The games of a team's players, the same rows as in the app. */
export async function logs(team, y = thisSeason()) {
  const s = await season(y);
  const { rows, made } = await appOrApi(y === thisSeason() ? `logs-${team}.json` : null, `/v1/players/game-logs?season=${y}&team=${team}`, "logs");
  if (rows._done) return rows._done;
  const mine = app.filterLogsToSchedule(rows.map((l) => ({ player_id: String(l.player_id), player: l.player_name || l.player, game_date: String(l.date || l.game_date).slice(0, 10),
    team, opponent: l.opponent, is_home: l.is_home, minutes: l.minutes, player_rest_days: l.rest_days, points: l.pts, rebounds: l.reb, assists: l.ast, steals: l.stl, blocks: l.blk,
    turnovers: l.tov, fouls: l.pf, fg: [l.fgm, l.fga], fg3: [l.fg3m, l.fg3a], ft: [l.ftm, l.fta], plus_minus: l.plus_minus })), s.byTeam[team]);
  mine.made = made;
  Object.defineProperty(rows, "_done", { value: mine });
  return app.annotatePlayerLoads(mine);
}
/* Results come in before the box scores. These are the days of games that were played but have no minutes yet. */
export function noBoxYet(s, t, l) {
  const have = new Set(l.map((x) => x.game_date));
  return s.byTeam[t].filter((r) => played(r) && !have.has(r.game_date_local)).map((r) => r.game_date_local);
}
/* The last seven days against a usual week, up to the last game with a box score. */
export function weekOf(s, t, mine, l) {
  const wait = noBoxYet(s, t, l);
  return { ...app.loadMetrics(mine, s.byTeam[t].filter((r) => !wait.includes(r.game_date_local))), wait };
}
export const waiting = (w) => (w.length ? `The box score of ${w.join(" and ")} is not in yet, so those minutes are missing here. Try again later.` : undefined);
export const allLogs = async (y) => (await Promise.all(TEAMS.map((t) => logs(t, y)))).flat();

/* The injury reports of a team, one for each game. For the next game it also asks for a newer version. */
export async function reports(team, y = thisSeason(), fresh = false) {
  const s = await season(y);
  const { rows } = await appOrApi(y === thisSeason() ? `injuries-${team}.json` : null, `/v1/injuries?season=${y}&team=${team}`, "games");
  let out = app.teamReports(rows, s.byTeam[team]);
  if (fresh && y === thisSeason()) {
    const p = await api("/v1/injuries/current", { minutes: 10, ms: 8000 }).catch(() => null);
    const mine = (p?.data?.teams || []).filter((t) => t.team === team);
    out = app.withNewer(out, app.teamReports(mine, s.byTeam[team])[0]);
  }
  return out;
}

let people = null;
/* Everyone who played or was on an injury report this season, and the team he is with now. */
export async function players() {
  const s = await season();
  if (people && people.made === s.made) return people.list;
  const by = new Map();
  (await Promise.all(TEAMS.map(async (t) => [t, await logs(t), await reports(t).catch(() => [])]))).forEach(([t, l, rep]) => {
    const add = (id, name, date, min) => {
      const p = by.get(id) || by.set(id, { id, name, team: t, last: "", games: 0, minutes: 0, teams: new Set() }).get(id);
      if (min != null) { p.games++; p.minutes += +min || 0; p.teams.add(t); }
      if (date > p.last) { p.last = date; p.team = t; }
    };
    l.forEach((x) => add(x.player_id, x.player, x.game_date, x.minutes));
    rep.forEach((r) => r.filed && r.players.forEach((p) => add(String(p.player_id || p.player), p.player, r.date, null)));
  });
  people = { made: s.made, list: [...by.values()] };
  return people.list;
}
/* A player by name or part of it. Accents and small differences don't matter. */
export async function toPlayer(text, team) {
  const q = plain(text || "").replace(/ (jr|sr|ii|iii|iv)$/, ""), all = await players();
  if (!q) throw new Problem("Which player?");
  const t = team ? toTeam(team) : null, pool = t ? all.filter((p) => p.team === t || p.teams.has(t)) : all;
  const name = (p) => plain(p.name).replace(/ (jr|sr|ii|iii|iv)$/, "");
  const id = pool.find((p) => p.id === String(text).trim());
  if (id) return id;
  const tests = [(p) => name(p) === q, (p) => name(p).split(" ").slice(1).join(" ") === q, (p) => name(p).split(" ").includes(q), (p) => q.length > 2 && name(p).includes(q)];
  for (const f of tests) {
    const hits = pool.filter(f).sort((a, b) => b.minutes - a.minutes);
    if (hits.length === 1) return hits[0];
    if (hits.length) throw new Problem(`"${text}" could be ${hits.slice(0, 6).map((p) => `${p.name} (${p.team})`).join(", ")}. Which one?`);
  }
  /* one or two wrong letters */
  const close = pool.map((p) => [Math.min(far(name(p), q), far(name(p).split(" ").slice(1).join(" "), q)), p]).sort((a, b) => a[0] - b[0] || b[1].minutes - a[1].minutes).slice(0, 3);
  const best = close[0];
  if (best && best[0] <= (q.length > 7 ? 2 : 1) && (!close[1] || close[1][0] > best[0])) return best[1];
  throw new Problem(`I can't find "${text}"${t ? " with " + short(t) : ""} this season.` + (best && best[0] < 5 ? ` Did you mean ${close.map((c) => c[1].name).join(", ")}?` : ""));
}
function far(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const nextRow = [i];
    for (let j = 1; j <= b.length; j++) nextRow[j] = Math.min(row[j] + 1, nextRow[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = nextRow;
  }
  return row[b.length];
}
export const appData = async (name) => (await appFile(name)).data;

/* ---------- the forecast ---------- */
export async function forecasts(y) {
  if (y < thisSeason() - 4) throw new Problem(`Win chances start in ${label(thisSeason() - 4)}.`);
  let f;
  try { f = await modelFile(`win-chance-${y}.json`); } catch { throw new Problem("The model has no win chances for " + label(y) + "."); }
  if (!f._index) Object.defineProperty(f, "_index", { value: app.indexPredictions(f) });
  return f._index;
}
/* The win chance of a game. Only for games already played and each team's next one:
   strength, injuries and form change after every game. */
export async function forecast(s, g) {
  const nexts = [g.team, g.opponent].map((t) => nextGame(s, t));
  if (!nexts.every((n) => app.winAllowed(g, n))) return { why_not: "There is a win chance only for each team's next game, because form and injuries change after every game." };
  const index = await forecasts(s.y).catch(() => null), p = index && app.predictionFor(index, g);
  return p ? { p, index } : { why_not: "The model has no win chance for this game yet." };
}
