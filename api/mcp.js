/* The address an AI connects to: https://<your-project>.vercel.app/mcp */
import { createMcpHandler } from "mcp-handler";
import { register, INSTRUCTIONS } from "../lib/tools.js";

const handler = createMcpHandler(register, { serverInfo: { name: "airball", title: "NBA schedule, rest and travel", version: "1.0.0", websiteUrl: "https://josedv82.github.io/NBA-Game-Density-App/web/" }, instructions: INSTRUCTIONS });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, DELETE, OPTIONS", "access-control-allow-headers": "content-type, accept, authorization, mcp-protocol-version, mcp-session-id, mcp-method, mcp-name, last-event-id", "access-control-expose-headers": "mcp-session-id, mcp-protocol-version" };

export async function handle(request) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (+(request.headers.get("content-length") || 0) > 100000) return new Response("Too long", { status: 413, headers: CORS });
  /* Somebody opened the address in a browser: show them the page that explains it. */
  if (request.method === "GET" && (request.headers.get("accept") || "").includes("text/html")) return Response.redirect(new URL("/", request.url), 302);
  const r = await handler(request), out = new Response(r.body, r);
  Object.entries(CORS).forEach(([k, v]) => out.headers.set(k, v));
  return out;
}
export { handle as GET, handle as POST, handle as DELETE, handle as OPTIONS };
