<p align="center">
  <img src="assets/banner.svg" width="100%" alt="airball MCP. Ask an AI about the NBA schedule: rest, travel, minutes, injuries and win chances. The map shows a Boston Celtics road trip from January 2027.">
</p>

<p align="center">
  <a href="https://github.com/josedv82/airball-mcp/actions/workflows/test.yml"><img src="https://github.com/josedv82/airball-mcp/actions/workflows/test.yml/badge.svg?branch=main" alt="Test status"></a>
</p>

<p align="center">
  <a href="#connect-it">Connect it</a> ·
  <a href="#what-you-can-ask">What you can ask</a> ·
  <a href="#an-answer">An answer</a> ·
  <a href="#where-the-numbers-come-from">Where the numbers come from</a> ·
  <a href="#run-it">Run it</a>
</p>

# airball MCP

Ask an AI about the NBA schedule: rest, back-to-backs, travel, player minutes, injuries,
box scores and win chances.

## Connect it

There is no login. This is the address:

```
https://airball-mcp.vercel.app/mcp
```

<table>
<tr><th align="left" width="200">App</th><th align="left" width="740">How</th></tr>
<tr><td><b>Claude</b></td><td>Open <b>Customize</b>, then <b>Connectors</b>, press <b>Add custom connector</b> and paste the address</td></tr>
<tr><td><b>Claude Code</b></td><td>Run the command below</td></tr>
<tr><td><b>Other AI apps</b></td><td>Any app that works with MCP servers can use the same address</td></tr>
</table>

```sh
claude mcp add --transport http airball https://airball-mcp.vercel.app/mcp
```

> [!NOTE]
> Steps may change on each AI provider's platform. Check the instructions on their website.

## What you can ask

These are examples, one for each of the 36 tools. Ask in your own words: the AI picks the tool.

<table align="center">
<tr>
<td align="center" width="134"><a href="#teams"><img src="assets/icon-teams.svg" width="44" alt=""><br><b>Teams</b></a><br>7 tools</td>
<td align="center" width="134"><a href="#travel-in-detail"><img src="assets/icon-travel.svg" width="44" alt=""><br><b>Travel</b></a><br>2 tools</td>
<td align="center" width="134"><a href="#games"><img src="assets/icon-games.svg" width="44" alt=""><br><b>Games</b></a><br>5 tools</td>
<td align="center" width="134"><a href="#win-chance"><img src="assets/icon-win-chance.svg" width="44" alt=""><br><b>Win chance</b></a><br>6 tools</td>
<td align="center" width="134"><a href="#players"><img src="assets/icon-players.svg" width="44" alt=""><br><b>Players</b></a><br>9 tools</td>
<td align="center" width="134"><a href="#league"><img src="assets/icon-league.svg" width="44" alt=""><br><b>League</b></a><br>3 tools</td>
<td align="center" width="134"><a href="#evidence"><img src="assets/icon-evidence.svg" width="44" alt=""><br><b>Evidence</b></a><br>4 tools</td>
</tr>
</table>

### Teams

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>How is Detroit's season going?</b></td><td>Record, last five games, schedule difficulty, travel and the hardest games left</td><td><code>team_overview</code></td></tr>
<tr><td><b>Which are Denver's five hardest games left?</b></td><td>The team's games, filtered and sorted, with rest, travel and density</td><td><code>team_schedule</code></td></tr>
<tr><td><b>How hard are Denver's next two weeks?</b></td><td>Games, days off, travel and the hard spots, next to the other 29 teams</td><td><code>next_stretch</code></td></tr>
<tr><td><b>When is Detroit's next road trip?</b></td><td>Every stop: rest, flight, time zones, altitude and the day they are home</td><td><code>next_road_trip</code></td></tr>
<tr><td><b>How do the Pistons do on back-to-backs?</b></td><td>Record by days of rest, at home and away, and after flying east or west</td><td><code>rest_and_results</code></td></tr>
<tr><td><b>Is Denver's schedule harder than last year's?</b></td><td>Density, back-to-backs, travel and rest, both seasons side by side</td><td><code>this_season_against_last</code></td></tr>
<tr><td><b>Compare the schedules of Boston and New York</b></td><td>Two to six teams: record, density, back-to-backs, travel and rest</td><td><code>compare_teams</code></td></tr>
</table>

### Travel in detail

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>Give me the travel and schedule details for the Bulls for the next 30 days</b></td><td>One row per game: route, distance, flight time, time zones, rest and altitude</td><td><code>team_travel_details</code></td></tr>
<tr><td><b>What has Jokić's travel been like in the last two weeks?</b></td><td>The same for one player, with his minutes and his own days of rest</td><td><code>player_travel_details</code></td></tr>
</table>

### Games

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>Who is on a back-to-back tonight?</b></td><td>Every game with its score or win chance, and who played the day before</td><td><code>games_on_date</code></td></tr>
<tr><td><b>Who has the tougher night in Detroit's next game?</b></td><td>Both teams side by side: rest, travel, sleep, strength and who is out</td><td><code>game_preview</code></td></tr>
<tr><td><b>What did the Pistons do last game?</b></td><td>Minutes, points, rebounds, assists, shooting and plus-minus</td><td><code>box_score</code></td></tr>
<tr><td><b>Detroit against Atlanta, the last three seasons</b></td><td>Scores, place and each team's rest, back to 2018-19</td><td><code>head_to_head</code></td></tr>
<tr><td><b>How long is the trip from the Lakers to Boston?</b></td><td>Distance, flight time, time zones, altitude and the earliest realistic sleep</td><td><code>trip_between</code></td></tr>
</table>

### Win chance

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>Who is likely to win Denver's next game, and why?</b></td><td>The win chance and what pushes it most to each side</td><td><code>win_chance</code></td></tr>
<tr><td><b>How did the model get to that number?</b></td><td>The model's path to its number, step by step in plain words</td><td><code>explain_win_chance</code></td></tr>
<tr><td><b>What if Jokić sits out the next game?</b></td><td>The new win chance, with a likely range</td><td><code>what_if</code></td></tr>
<tr><td><b>Which Denver players matter most?</b></td><td>A score from 40 to 99 for each player, and his worth in points per game</td><td><code>player_scores</code></td></tr>
<tr><td><b>How often is the model right?</b></td><td>Results on games it had never seen, by season</td><td><code>model_track_record</code></td></tr>
<tr><td><b>What were this season's biggest surprises?</b></td><td>How often the favourite won, and the biggest upsets</td><td><code>past_win_chances</code></td></tr>
</table>

### Players

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>Which Jalens are there in the league?</b></td><td>Players by name or part of it, with team, games and minutes</td><td><code>find_player</code></td></tr>
<tr><td><b>Is Jokić playing more than usual?</b></td><td>Minutes in the last seven days next to his usual week</td><td><code>player_load</code></td></tr>
<tr><td><b>How does Jokić do at home?</b></td><td>Box scores and averages by place, opponent, dates or rest</td><td><code>player_games</code></td></tr>
<tr><td><b>What injuries has Stephen Curry had?</b></td><td>Each injury in the last five seasons, with games and days missed</td><td><code>injury_history</code></td></tr>
<tr><td><b>Who is out for Detroit?</b></td><td>The newest official injury report: status, reason and games missed</td><td><code>who_is_out</code></td></tr>
<tr><td><b>Who has just come back from an injury?</b></td><td>Regulars playing again after up to a week out, and games since</td><td><code>just_back</code></td></tr>
<tr><td><b>How many minutes have Denver's players done this week?</b></td><td>Every player's recent minutes next to his usual week</td><td><code>roster_load</code></td></tr>
<tr><td><b>How far has each Detroit player travelled lately?</b></td><td>Games, minutes, back-to-backs and kilometres for each player</td><td><code>player_travel</code></td></tr>
<tr><td><b>Who has played the most in the last seven days?</b></td><td>Players ranked by recent minutes, or by how much more than usual</td><td><code>league_player_loads</code></td></tr>
</table>

### League

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>Which teams have the hardest next two weeks?</b></td><td>All 30 teams by density, back-to-backs, travel, strength or record</td><td><code>league_ranking</code></td></tr>
<tr><td><b>Which team does the schedule help most?</b></td><td>Nights as the tired or the fresh team, and what they are worth in points</td><td><code>schedule_luck</code></td></tr>
<tr><td><b>Which injuries cost the most games?</b></td><td>Injuries and games missed, by part of the body and by season</td><td><code>injuries_across_the_league</code></td></tr>
</table>

### Evidence

<table>
<tr><th align="left" width="360">Ask</th><th align="left" width="360">What comes back</th><th align="left" width="220">Tool</th></tr>
<tr><td><b>How many points does a back-to-back cost?</b></td><td>The cost in points and win chance, with the 95% range</td><td><code>back_to_back_cost</code></td></tr>
<tr><td><b>How do teams do in Denver after a back-to-back?</b></td><td>Record and average margin in that situation, next to all other games</td><td><code>results_in_situation</code></td></tr>
<tr><td><b>What does density mean?</b></td><td>What a word or number means and how it is worked out</td><td><code>explain_term</code></td></tr>
<tr><td><b>How recent is this data?</b></td><td>When each part was last updated, and what it covers</td><td><code>data_status</code></td></tr>
</table>

### Ready-made prompts

<table>
<tr><th align="left" width="300">Prompt</th><th align="left" width="640">What you get</th></tr>
<tr><td><b>Game day</b></td><td>A short note on a team's next game: who has the tougher night, who is out and the win chance</td></tr>
<tr><td><b>The next two weeks</b></td><td>A team's next 14 days, and the two that need the most care</td></tr>
<tr><td><b>Tonight in the NBA</b></td><td>All games of the day, and the one where the schedule matters most</td></tr>
</table>

## An answer

*What if Jokić sits out the next game?*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/what-if-dark.svg">
  <img src="assets/what-if-light.svg" width="760" alt="Denver's win chance at Minnesota falls from 56% to 36% if Jokić sits out, likely between 33% and 38%.">
</picture>

The chart was drawn from this answer. The server sends the numbers, and the AI puts them into words.

<details>
<summary><b>See what the server sends</b></summary>

```json
{
  "game": "Denver Nuggets at Minnesota Timberwolves",
  "date": "2026-12-31",
  "changes": [{ "player": "Nikola Jokić", "usually": 36, "now": "sits out" }],
  "win_chance_before": 56,
  "win_chance_after": 36,
  "likely_range": "-23 to -18 points"
}
```

</details>

## Where the numbers come from

```mermaid
flowchart LR
  A["airball API<br>schedule, travel, box scores, injuries"] --> M(["airball MCP"])
  D["Density app<br>density, rest, load"] --> M
  W["XGBoost Classifier<br>win chances"] --> M
  B["Back-To-Back Impact<br>cost of a back-to-back"] --> M
  M --> C["Your AI"]
  classDef hub fill:#f28a3c,stroke:#f28a3c,color:#1a1817
  classDef box fill:#1b4b7b,stroke:#1b4b7b,color:#fbf6ec
  class M hub
  class A,D,W,B,C box
```

<table>
<tr><th align="left" width="360">What</th><th align="left" width="580">Source</th></tr>
<tr><td><b>Schedule, travel, box scores, injury reports</b></td><td><a href="https://github.com/josedv82/airball_api">airball API</a>, through the files the density app saves</td></tr>
<tr><td><b>Density, rest, difficulty, player load, injury history</b></td><td>The density app's own code, copied to <code>vendor/</code> every day</td></tr>
<tr><td><b>Win chance, step by step, what if, player scores</b></td><td><a href="https://github.com/josedv82/NBA_Schedule_XGBoost_Classifier">NBA Schedule XGBoost Classifier</a></td></tr>
<tr><td><b>What a back-to-back costs</b></td><td><a href="https://github.com/josedv82/NBA-Back-To-Back-Impact">NBA Back-To-Back Impact</a></td></tr>
</table>

> [!IMPORTANT]
> Win chances exist only for games already played and each team's next game. Tired only means
> that a team played the day before.

## Run it

Node 22 or newer.

```sh
npm install
npm test
npm start                                                    # http://localhost:3000/mcp
npm run check -- https://airball-mcp.vercel.app/mcp          # one question for every tool
```

MIT. Not connected with the NBA.
