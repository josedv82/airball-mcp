/* The same server on your own computer or on any host that runs Node.
   npm start            http://localhost:3000/mcp
   node server.js stdio for apps that start the server themselves, such as Claude Desktop */
import http from "node:http";
import fs from "node:fs";
import { Readable } from "node:stream";

if (process.argv[2] === "stdio") {
  const [{ McpServer }, { StdioServerTransport }, { register, INSTRUCTIONS }] = await Promise.all([import("@modelcontextprotocol/server"), import("@modelcontextprotocol/server/stdio"), import("./lib/tools.js")]);
  const server = new McpServer({ name: "airball", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  register(server);
  await server.connect(new StdioServerTransport());
} else {
  const { handle } = await import("./api/mcp.js"), port = +process.env.PORT || 3000;
  const page = () => fs.readFileSync(new URL("./public/index.html", import.meta.url));
  http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
      if (url.pathname === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(page()); }
      if (url.pathname !== "/mcp") { res.writeHead(404); return res.end("Not found"); }
      const body = ["GET", "HEAD"].includes(req.method) ? undefined : Readable.toWeb(req);
      const r = await handle(new Request(url, { method: req.method, headers: Object.entries(req.headers).filter(([k]) => k[0] !== ":").map(([k, v]) => [k, String(v)]), body, duplex: "half" }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      if (r.body) Readable.fromWeb(r.body).pipe(res); else res.end();
    } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }
  }).listen(port, () => console.log(`http://localhost:${port}/mcp`));
}
