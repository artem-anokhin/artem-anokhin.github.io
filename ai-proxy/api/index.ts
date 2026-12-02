// Vercel Function entry: every path is rewritten here (vercel.json) with the original path in ?path=.
import worker, { type Env } from "../worker.js";

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.searchParams.get("path");
  if (path !== null) {
    url.searchParams.delete("path");
    url.pathname = `/${path}`;
  }
  const init: RequestInit = { method: request.method, headers: request.headers };
  if (request.method !== "GET" && request.method !== "HEAD") init.body = await request.text();
  return worker.fetch(new Request(url, init), process.env as Env);
}

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
