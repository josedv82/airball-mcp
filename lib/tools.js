/* All the tools in one list, and what the AI is told about them. */
import { z } from "zod";
import { teamTools } from "./team-tools.js";
import { travelTools } from "./travel-tools.js";
import { gameTools } from "./game-tools.js";
import { winTools } from "./win-tools.js";
import { playerTools } from "./player-tools.js";
import { leagueTools, evidenceTools } from "./league-tools.js";
import { Problem } from "./data.js";

export const GROUPS = { Teams: teamTools, "Travel in detail": travelTools, Games: gameTools, "Win chance": winTools, Players: playerTools, League: leagueTools, Evidence: evidenceTools };
export const TOOLS = Object.assign({}, ...Object.values(GROUPS));

export const INSTRUCTIONS = `NBA schedule data: rest, back-to-backs, travel, time zones, player minutes, injuries, box scores and win chances. The numbers are the same as in the NBA Schedule Density app.
- Teams can be given by name, city or three letters, and players by name. There is no need to look up ids.
- Without a date, "today" is the day in New York, because games are listed by their day in the US. Say the date in your answer.
- Win chances exist only for games already played and each team's next game. Never make one up for a later game.
- Density is about the schedule only, from 0 to 100, higher is harder. It doesn't predict results or injuries.
- "Tired" only means that the team played the day before. Nobody measured how the players feel.
- Minutes, load and injury history are facts about the past. Don't turn them into a risk for a player.
- For every detail of the travel (route, flight, direction, altitude, advantage over the opponent) use team_travel_details or player_travel_details. For a quick view use next_stretch. Their tables give the column names once and then one row for each game, in the same order.
- When an answer comes with a range, give the range too.`;

const clean = (v) => { /* leave out what is empty, to keep answers short */
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== null).map(([k, x]) => [k, clean(x)]));
  return v;
};
export async function call(name, input = {}) {
  const t = TOOLS[name];
  return clean(await t.run(z.object(t.input).parse(input)));
}
export function register(server) {
  Object.entries(TOOLS).forEach(([name, t]) => server.registerTool(name, { title: t.title, description: t.text, inputSchema: z.object(t.input), annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } },
    async (input) => {
      try { return { content: [{ type: "text", text: JSON.stringify(clean(await t.run(input))) }] }; }
      catch (e) {
        if (!(e instanceof Problem)) console.error(name, e);
        return { isError: true, content: [{ type: "text", text: e instanceof Problem ? e.message : "Something went wrong getting this. The data may be updating, so try again in a minute." }] };
      }
    }));
  const ask = (text) => ({ messages: [{ role: "user", content: { type: "text", text } }] });
  server.registerPrompt("game_day", { title: "Game day", description: "Everything about a team's next game", argsSchema: z.object({ team: z.string() }) }, ({ team }) => ask(`Prepare a short game day note for the next game of ${team}: who has the tougher night and why, who is out on both teams, the win chance with its main reasons, and the players who have played more than usual in the last seven days.`));
  server.registerPrompt("next_two_weeks", { title: "The next two weeks", description: "A plan of a team's next 14 days", argsSchema: z.object({ team: z.string() }) }, ({ team }) => ask(`Go through the next 14 days of ${team}: games, travel, the hard spots and the days without a game. Compare it with the rest of the league, and finish with the two days that need the most care and why.`));
  server.registerPrompt("tonight", { title: "Tonight in the NBA", description: "All games of the day", argsSchema: z.object({}) }, () => ask("What is on in the NBA today? For each game give the win chance, who played the day before and the most important player who is out. Finish with the game where the schedule matters most."));
}
