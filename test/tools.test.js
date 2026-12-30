/* All tools on a frozen copy of the data from 29 December 2026. No internet needed.   npm test */
import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import zlib from "node:zlib";

process.env.NOW = "2026-12-29T09:00:00Z";
Object.assign(process.env, { APP_BASE: "https://t/app/", MODEL_BASE: "https://t/model/", PAGE_BASE: "https://t/page/", API_BASE: "https://t/api" });
const saved = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL("./fixture.json.gz", import.meta.url))));
globalThis.fetch = async (url) => { const v = saved[String(url).replace("https://t/", "")]; return v ? { ok: true, json: async () => v } : { ok: false, status: 404 }; };
const { TOOLS, call } = await import("../lib/tools.js"), { EXAMPLES } = await import("../tools/examples.js"), L = await import("../lib/league.js"), { handle } = await import("../api/mcp.js");

/* The frozen copy has two seasons. */
const LESS = { results_in_situation: { from_season: "2025" }, head_to_head: { seasons_back: 1 } };

test("every tool has an example and gives a clean answer of a sensible length", async () => {
  assert.deepEqual(Object.keys(TOOLS).sort(), Object.keys(EXAMPLES).sort());
  for (const [name, [, input]] of Object.entries(EXAMPLES)) {
    const a = await call(name, { ...input, ...LESS[name] });
    if (a.columns) { assert.ok(a.rows.every((r) => r.length === a.columns.length)); a.rows = a.rows.map((r) => r.filter((v) => v !== null)); } /* an empty place in a table is fine */
    const s = JSON.stringify(a);
    assert.ok(s.length > 60 && s.length < 12000, `${name}: ${s.length} characters`);
    assert.ok(!/NaN|undefined|null|\u2014|\[object/.test(s), `${name}: ${s.match(/.{40}(NaN|undefined|null|\u2014|\[object).{20}/)?.[0]}`);
  }
});
test("the numbers are the ones of the app and the API", async () => {
  const d = await call("team_overview", { team: "Pistons" });
  assert.equal(d.record, "19-13");
  assert.equal(d.whole_season.back_to_backs, 15);           /* /v1/teams/DET/travel */
  assert.equal(d.whole_season.travel_km, 59174);
  const g = await call("game_preview", { team: "Detroit", date: "2026-12-23" });
  assert.deepEqual(g.win_chance, { Atlanta: 52, Detroit: 48 });
  assert.equal(g.away.density, 95);
  const b = await call("back_to_back_cost");
  assert.deepEqual([b.overall.points, b.overall.range_95], [2.47, [1.9, 3]]);
});
test("the travel tables say the same as nba_travel() and nba_player_travel()", async () => {
  const a = await call("team_travel_details", { team: "Chicago Bulls", from: "2026-12-21", days: 38 }), row = (d) => Object.fromEntries(a.columns.map((c, i) => [c, a.rows.find((r) => r[0] === d)[i]]));
  const miami = row("2026-12-21"), atlanta = row("2026-12-29");
  assert.deepEqual([miami.route, miami.distance_km, miami.distance_miles, miami.flight_hours, miami.direction, miami.rest_days, miami.hours_since_last_tip_off, miami.km_last_7_days, miami.km_last_14_days, miami.rest_advantage_hours, miami.altitude_change_m], ["Dallas - Miami", 1788, 1111, 2.02, "east", 1, 47.5, 3882, 7059, 22, -129]);
  assert.deepEqual([atlanta.tip_off_there, atlanta.route, atlanta.distance_miles, atlanta.flight_hours, atlanta.travel_advantage_km, atlanta.games_next_14_days], ["19:00", "Chicago - Atlanta", 589, 1.07, 465, 8]);
  const p = await call("player_travel_details", { player: "Jokic", days: 14 });
  assert.equal(p.totals.played + (p.totals.did_not_play || 0) + (p.totals.to_come || 0) + (p.totals.not_in_yet || 0), p.totals.team_games);
});
test("a finished game without its box score is not called rest", async () => {
  const key = "app/logs-DEN.json", s = await L.season(), last = s.byTeam.DEN.filter(L.played).at(-1).game_date_local, l = await L.logs("DEN"), cut = l.filter((x) => x.game_date < last);
  assert.ok(saved[key]);
  assert.deepEqual(L.noBoxYet(s, "DEN", l), []);
  assert.deepEqual(L.noBoxYet(s, "DEN", cut), [last]);
  const his = cut.filter((x) => x.player === "Nikola Jokić"), w = L.weekOf(s, "DEN", his, cut);
  assert.equal(w.end, his.at(-1)._ms);                       /* the seven days end at the last game with minutes */
  assert.match(L.waiting(w.wait), /not in yet/);
});
test("a win chance only for the next game and games already played", async () => {
  await assert.rejects(call("win_chance", { team: "DET", date: "2027-01-08" }), /only for each team's next game/);
  assert.match(JSON.stringify((await call("game_preview", { team: "DET", date: "2027-01-08" })).win_chance), /only for each team's next game/);
  assert.equal((await call("games_on_date", { date: "2027-01-08" })).games.filter((g) => g.win_chance).length, 0);
});
test("step by step ends at the win chance", async () => {
  const e = await call("explain_win_chance", { team: "Denver" });
  assert.equal(Math.round(e.steps.at(-1).Minnesota_goes_to), e.win_chance.Minnesota);
});
test("what if: usual minutes change nothing, sitting out the star costs", async () => {
  const p = (await call("player_scores", { team: "Denver" })).players[0];
  const out = await call("what_if", { team: "Denver", changes: [{ player: p.player, minutes: 0 }] });
  assert.ok(out.change_in_points <= -15);
  await assert.rejects(call("what_if", { team: "Denver", changes: [{ player: "LeBron James", minutes: 0 }] }), /not on the model's list/);
});
test("teams and players by any usual name", async () => {
  assert.deepEqual(["sixers", "Portland", "Trail Blazers", "det", "Golden State", "OKC", "Lakers"].map(L.toTeam), ["PHI", "POR", "POR", "DET", "GSW", "OKC", "LAL"]);
  assert.throws(() => L.toTeam("Los Angeles"), /Lakers or Clippers/);
  assert.throws(() => L.toTeam("Barcelona"), /don't know a team/);
  assert.equal((await L.toPlayer("jokic")).name, "Nikola Jokić");
  assert.equal((await L.toPlayer("Nikola Jokc")).name, "Nikola Jokić");
  await assert.rejects(L.toPlayer("Jalen"), /Which one/);
  await assert.rejects(L.toPlayer("Lionel Messi"), /can't find/);
});
test("dates", () => {
  assert.equal(L.toDate("tonight"), "2026-12-29");
  assert.throws(() => L.toDate("2026-02-31"), /not a date/);
  assert.throws(() => L.toDate("next week"), /not a date/);
  assert.throws(() => L.toSeason("1996"), /seasons from 2018-19/);
});
test("results in a situation add up to all games", async () => {
  const r = await call("results_in_situation", { team: "DET", rest: "back_to_back", from_season: "2025", to_season: 2026 }), n = (x) => x.record.split("-").map(Number);
  assert.equal(r.in_this_situation.games + r.all_their_other_games.games, 82 + 32);
  assert.equal(n(r.in_this_situation)[0] + n(r.in_this_situation)[1], r.in_this_situation.games);
});
test("the server speaks MCP", async () => {
  const ask = async (method, params) => { const r = await handle(new Request("https://x/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })), t = await r.text(); return JSON.parse(t.startsWith("{") ? t : t.split("\n").find((l) => l.startsWith("data: {")).slice(6)).result; };
  const { tools } = await ask("tools/list", {});
  assert.equal(tools.length, Object.keys(TOOLS).length);
  assert.ok(tools.every((t) => t.annotations.readOnlyHint && t.description.length < 400));
  const bad = await ask("tools/call", { name: "team_overview", arguments: { team: "Barcelona" } });
  assert.ok(bad.isError && /don't know a team/.test(bad.content[0].text));
  const page = await handle(new Request("https://x/mcp", { headers: { accept: "text/html" } }));
  assert.equal(page.status, 302);
});
test("if the app's files don't answer, it says so in plain words", async () => {
  await assert.rejects(call("team_overview", { team: "DET", season: "2019" }), /airball API did not answer/);
});
