/* Makes the front page: what this is, how to connect it and what to ask. */
import fs from "node:fs";
import { GROUPS } from "../lib/tools.js";
import { EXAMPLES } from "./examples.js";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const groups = Object.entries(GROUPS).map(([g, tools]) => `<section><h2>${g}</h2><ul>${Object.keys(tools).map((n) => `<li><b>${esc(EXAMPLES[n][0])}</b><span>${esc(tools[n].title)} <code>${n}</code></span></li>`).join("")}</ul></section>`).join("\n");
const n = Object.values(GROUPS).reduce((s, t) => s + Object.keys(t).length, 0);
fs.mkdirSync(new URL("../public/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../public/index.html", import.meta.url), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ask an AI about the NBA schedule</title><meta name="description" content="Connect Claude or another AI to NBA rest, travel, player minutes, injuries and win chances.">
<style>
:root{--ink:#1a1817;--soft:#69635b;--line:#e2ded7;--blue:#1f5f9e}*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font:400 17px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:860px;margin:0 auto;padding:56px 22px 72px}h1{font:700 clamp(34px,7vw,54px)/1.06 "Source Serif 4",Georgia,serif;letter-spacing:-.015em;margin:0 0 14px;text-wrap:balance}h2{font:650 23px/1.2 "Source Serif 4",Georgia,serif;margin:0 0 6px}
p{margin:0 0 14px;max-width:62ch}.lead{font-size:20px;color:var(--soft)}a{color:var(--blue)}.url{display:flex;gap:10px;margin:22px 0 30px;flex-wrap:wrap}.url code{flex:1 1 280px;border:1.5px solid var(--ink);border-radius:10px;padding:12px 14px;font-size:16px;overflow-wrap:anywhere}
button{font:600 16px Inter,system-ui,sans-serif;border:0;border-radius:10px;background:var(--ink);color:#fff;padding:12px 20px;cursor:pointer}ol{padding-left:22px;margin:0 0 34px}ol li{margin:0 0 6px}section{margin:34px 0 0}ul{list-style:none;margin:0;padding:0}
ul li{border-top:1px solid var(--line);padding:11px 0;display:grid;gap:2px}ul b{font-weight:600}span{color:var(--soft);font-size:15px}code{font:500 .88em ui-monospace,Menlo,Consolas,monospace}footer{margin-top:44px;padding-top:18px;border-top:1px solid var(--line);color:var(--soft);font-size:15px}
</style></head><body><main>
<h1>Ask an AI about the NBA schedule</h1>
<p class="lead">Rest, back-to-backs, travel, player minutes, injuries and win chances, with the same numbers as the <a href="https://josedv82.github.io/NBA-Game-Density-App/web/">NBA Schedule Density</a> app.</p>
<div class="url"><code id="u">/mcp</code><button type="button" id="c">Copy address</button></div>
<h2>Connect it to Claude</h2>
<ol><li>Open Customize, then Connectors.</li><li>Press Add custom connector and paste the address above.</li><li>Ask a question. There is no login.</li></ol>
<p>Other AI apps that work with MCP servers can use the same address.</p>
${groups}
<footer><p>${n} tools. Data from <a href="https://github.com/josedv82/airball_api">airball API</a>, win chances from the <a href="https://github.com/josedv82/NBA_Schedule_XGBoost_Classifier">NBA Schedule XGBoost Classifier</a>. Not connected with the NBA.</p></footer>
</main><script>
var u=location.origin+"/mcp",c=document.getElementById("c");document.getElementById("u").textContent=u;
c.onclick=function(){navigator.clipboard.writeText(u).then(function(){c.textContent="Copied";setTimeout(function(){c.textContent="Copy address"},1600)})};
</script></body></html>
`);
console.log("Front page with " + n + " tools");
