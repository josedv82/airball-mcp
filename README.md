# airball MCP

Ask an AI about the NBA schedule: rest, back-to-backs, travel, player minutes, injuries,
box scores and win chances.

## Connect it

The address is `https://airball-mcp.vercel.app/mcp`. There is no login.

**Claude:** open Customize, then Connectors, press Add custom connector and paste the address. Note that instructions and steps may change on each AI providers platform. Check the instructions on their website.

**Claude Code:**

```sh
claude mcp add --transport http airball https://airball-mcp.vercel.app/mcp
```

Other AI apps that work with MCP servers can use the same address.

## What you can ask

### Teams

| Ask | Tool |
|---|---|
| How is Detroit's season going? | `team_overview` |
| Which are Denver's five hardest games left? | `team_schedule` |
| How hard are Denver's next two weeks? | `next_stretch` |
| When is Detroit's next road trip? | `next_road_trip` |
| How do the Pistons do on back-to-backs? | `rest_and_results` |
| Is Denver's schedule harder than last year's? | `this_season_against_last` |
| Compare the schedules of Boston and New York | `compare_teams` |

And many more questions

### Travel in detail

| Ask | Tool |
|---|---|
| Give me the travel and schedule details for the Bulls for the next 30 days | `team_travel_details` |
| What has Jokić's travel been like in the last two weeks? | `player_travel_details` |

### Games

| Ask | Tool |
|---|---|
| Who is on a back-to-back tonight? | `games_on_date` |
| Who has the tougher night in Detroit's next game? | `game_preview` |
| What did the Pistons do last game? | `box_score` |
| Detroit against Atlanta, the last three seasons | `head_to_head` |
| How long is the trip from the Lakers to Boston? | `trip_between` |

### Win chance

| Ask | Tool |
|---|---|
| Who is likely to win Denver's next game, and why? | `win_chance` |
| How did the model get to that number? | `explain_win_chance` |
| What if Jokić sits out the next game? | `what_if` |
| Which Denver players matter most? | `player_scores` |
| How often is the model right? | `model_track_record` |
| What were this season's biggest surprises? | `past_win_chances` |

### Players

| Ask | Tool |
|---|---|
| Which Jalens are there in the league? | `find_player` |
| Is Jokić playing more than usual? | `player_load` |
| How does Jokić do at home? | `player_games` |
| What injuries has Stephen Curry had? | `injury_history` |
| Who is out for Detroit? | `who_is_out` |
| Who has just come back from an injury? | `just_back` |
| How many minutes have Denver's players done this week? | `roster_load` |
| How far has each Detroit player travelled lately? | `player_travel` |
| Who has played the most in the last seven days? | `league_player_loads` |

### League

| Ask | Tool |
|---|---|
| Which teams have the hardest next two weeks? | `league_ranking` |
| Which team does the schedule help most? | `schedule_luck` |
| Which injuries cost the most games? | `injuries_across_the_league` |

### Evidence

| Ask | Tool |
|---|---|
| How many points does a back-to-back cost? | `back_to_back_cost` |
| How do teams do in Denver after a back-to-back? | `results_in_situation` |
| What does density mean? | `explain_term` |
| How recent is this data? | `data_status` |

It also has three ready-made prompts: Game day, The next two weeks and Tonight in the NBA.

## An answer

*What if Jokić sits out the next game?*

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

## Where the numbers come from

| What | Source |
|---|---|
| Schedule, travel, box scores, injury reports | [airball API](https://github.com/josedv82/airball_api), through the files the density app saves |
| Density, rest, difficulty, player load, injury history | The density app's own code, copied to `vendor/` every day |
| Win chance, step by step, what if, player scores | [NBA Schedule XGBoost Classifier](https://github.com/josedv82/NBA_Schedule_XGBoost_Classifier) |
| What a back-to-back costs | [NBA Back-To-Back Impact](https://github.com/josedv82/NBA-Back-To-Back-Impact) |

Win chances exist only for games already played and each team's next game. Tired only means
that a team played the day before.

## Run it

Node 22 or newer.

```sh
npm install
npm test
npm start                                                    # http://localhost:3000/mcp
npm run check -- https://airball-mcp.vercel.app/mcp          # one question for every tool
```

MIT. Not connected with the NBA.
