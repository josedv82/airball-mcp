/* Copies the formulas of the density app into vendor/, so that the MCP and the app
   always give the same numbers.   node tools/follow-app.js [path to a local app.js] */
import fs from "node:fs";

const FROM = "https://raw.githubusercontent.com/josedv82/NBA-Game-Density-App/master/web/app.js";
const at = (f) => new URL("../vendor/" + f, import.meta.url);
const local = process.argv[2];
let code;
if (local) code = fs.readFileSync(local, "utf8");
else {
  const r = await fetch(FROM);
  if (!r.ok) throw new Error("GitHub answered " + r.status);
  code = await r.text();
}
/* The words of the glossary live in the part of the app that only runs in a browser. */
const list = code.match(/var GLOSSARY = (\[[\s\S]*?\n\]);/);
if (!list || !code.includes("module.exports")) throw new Error("app.js looks different, nothing was changed");
const glossary = JSON.parse(list[1].replace(/,\s*\]$/, "]"));
fs.writeFileSync(at("density-app.cjs"), code);
fs.writeFileSync(at("glossary.json"), JSON.stringify(glossary, null, 1) + "\n");
console.log("Copied app.js and " + glossary.length + " words of the glossary");
