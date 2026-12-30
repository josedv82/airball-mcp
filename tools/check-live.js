/* Asks a running server one question per tool.   node tools/check-live.js https://<your-project>.vercel.app/mcp */
import { EXAMPLES } from "./examples.js";
const url = process.argv[2] || "http://localhost:3000/mcp";
let id = 0, bad = 0;
async function rpc(method, params) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }) });
  const t = await r.text(), line = t.trim().startsWith("{") ? t : (t.split("\n").find((l) => l.startsWith("data: {")) || "").slice(6);
  if (!line) throw new Error("HTTP " + r.status + " " + t.slice(0, 200));
  const a = JSON.parse(line);
  if (a.error) throw new Error(a.error.message);
  return a.result;
}
const { tools } = await rpc("tools/list", {});
console.log(tools.length + " tools");
for (const { name } of tools) {
  const t = Date.now();
  try {
    const r = await rpc("tools/call", { name, arguments: EXAMPLES[name][1] }), text = r.content[0].text;
    if (r.isError) bad++;
    console.log(`${r.isError ? "NO " : "ok "} ${name} ${Date.now() - t} ms  ${text.slice(0, 90)}`);
  } catch (e) { bad++; console.log(`NO  ${name} ${e.message}`); }
}
console.log(bad ? bad + " did not answer" : "Everything answered");
process.exitCode = bad ? 1 : 0;
