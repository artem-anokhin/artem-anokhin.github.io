// Local run without dependencies (Node 24+ runs worker.ts directly): node ai-proxy/server.mjs
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import worker from "./worker.ts";

const vars = new URL("./.dev.vars", import.meta.url);
const fileEnv = existsSync(vars)
  ? Object.fromEntries(
      readFileSync(vars, "utf8")
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#") && l.includes("="))
        .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
    )
  : {};
const env = { ...fileEnv, ...process.env };
const port = Number(env.PORT ?? 8787);

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const request = new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers: req.headers, body: req.method === "GET" || req.method === "HEAD" ? undefined : body });
  const response = await worker.fetch(request, env);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => console.log(`FocusAI AI proxy on http://localhost:${port} · key ${env.GEMINI_API_KEY ? "set" : "missing (no-AI mode)"}`));
