/**
 * Northwind's Canvas endpoint, inside the Vite dev server: what a customer's own backend does with @brandrail/canvas.
 * One company per industry (server/industries), each with its own Brand Kit, data and tools; ?industry=<id> picks one.
 * GET /api/industries · GET /api/catalog → the catalog and Brand Kit CSS · POST /api/canvas → one turn, streamed (AG-UI over SSE).
 *
 * Until @brandrail/canvas is published it's loaded from the Brandrail checkout (BRANDRAIL_DIR).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import { INDUSTRIES, type Industry } from "./industries/index.ts";

interface TurnLog {
  kind: string;
  title?: string;
  cached?: boolean;
  instant?: boolean;
  spec: { nodes: Record<string, unknown> };
  gaps: Array<{ need: string; why?: string }>;
  usage: { input: number; output: number; cacheRead?: number; cacheWrite?: number; calls: number };
  timings: { totalMs: number; modelMs: number; toolMs: number; firstPageMs?: number };
}
type CachedPage = { spec: unknown; calls: unknown[] };

export interface CanvasEnv {
  brandrailDir: string;
  apiKey?: string;
  model: string;
}

// Pages built before, kept across restarts: asking a question again is instant (fresh data, no model call).
const PAGES = new URL("../.canvas-pages.json", import.meta.url);
function fileCache(id: string) {
  const all: Record<string, Record<string, CachedPage>> = existsSync(PAGES) ? JSON.parse(readFileSync(PAGES, "utf8")) : {};
  const pages = (all[id] ??= {});
  return {
    get: (key: string) => pages[key],
    set(key: string, page: CachedPage) {
      pages[key] = page;
      const now: Record<string, unknown> = existsSync(PAGES) ? JSON.parse(readFileSync(PAGES, "utf8")) : {};
      writeFileSync(PAGES, JSON.stringify({ ...now, [id]: pages }, null, 1));
    },
  };
}

/** The app shell's own variables (--color-action-primary …) from a Brand Kit, so the whole app changes brand. */
function shellCss(tokens: unknown): string {
  const lines: string[] = [];
  const walk = (node: unknown, path: string[]) => {
    if (!node || typeof node !== "object") return;
    const n = node as Record<string, unknown>;
    if ("$value" in n) lines.push(`--${path.join("-")}: ${String(n.$value)};`);
    else for (const [k, v] of Object.entries(n)) if (!k.startsWith("$")) walk(v, [...path, k]);
  };
  walk(tokens, []);
  return `.nw { ${lines.join(" ")} }`;
}

async function setup(env: CanvasEnv) {
  const load = (p: string) => import(pathToFileURL(join(env.brandrailDir, p)).href);
  const [engine, canvas] = await Promise.all([load("packages/engine/src/index.ts"), load("packages/canvas/src/server/index.ts")]);
  const config = JSON.parse(readFileSync(new URL("../brandrail.config.json", import.meta.url), "utf8"));
  // Haiku with thinking off and low effort: well under a cent a page. Without a key, pages built straight from the data
  // (and repeat questions) still work; the rest say a model is needed.
  const cheap = env.model.startsWith("claude-haiku-") ? { thinking: { type: "disabled" }, effort: "low" } : {};
  const model = env.apiKey
    ? canvas.anthropicModel({ apiKey: env.apiKey, model: env.model, ...cheap })
    : async () => {
        throw new canvas.ModelUnavailable("no_model", "That one needs an AI model: add ANTHROPIC_API_KEY to northwind/.env and restart npm run dev. Meanwhile, ask for one of the things below.");
      };
  const one = (ind: Industry) => {
    // Same components (Northwind's design system); the company's own Brand Kit.
    const catalog = engine.buildUiCatalog({ ...config, tokens: ind.tokens }, { org: ind.name, framework: "react" });
    const css = `${engine.kitBridgeCss(ind.tokens, { scope: "#nw-canvas" })}\n${catalog.layoutCss}\n${shellCss(ind.tokens)}`;
    const handler = canvas.createCanvasHandler({
      model,
      instant: "first",
      catalog,
      tools: ind.tools,
      cache: fileCache(ind.id),
      onTurn: async (r: TurnLog) => {
        const s = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
        const u = r.usage;
        const head = `[canvas] ${ind.name} · ${r.kind}${r.title ? ` "${r.title}"` : ""}: ${s(r.timings.totalMs)}`;
        if (r.instant) console.log(`${head} (instant: laid out from the data, no model) · ${Object.keys(r.spec.nodes).length} nodes`);
        else if (r.cached) console.log(`${head} (instant: built before, data fetched fresh in ${r.timings.toolMs} ms) · ${Object.keys(r.spec.nodes).length} nodes`);
        else
          console.log(
            `${head} (first content ${s(r.timings.firstPageMs ?? r.timings.totalMs)}, model ${s(r.timings.modelMs)} over ${u.calls} calls, tools ${r.timings.toolMs} ms)` +
              ` · tokens in ${u.input} + cache read ${u.cacheRead ?? 0} + cache write ${u.cacheWrite ?? 0}, out ${u.output} · ${Object.keys(r.spec.nodes).length} nodes`,
          );
        for (const g of r.gaps) console.log(`[canvas] gap: ${g.need}${g.why ? ` (${g.why})` : ""}`);
      },
    });
    return { industry: ind, catalog, css, handler };
  };
  return new Map(INDUSTRIES.map((ind) => [ind.id, one(ind)]));
}

const readBody = (req: IncomingMessage) =>
  new Promise<Buffer>((ok, fail) => {
    const chunks: Buffer[] = [];
    req
      .on("data", (c: Buffer) => chunks.push(c))
      .on("end", () => ok(Buffer.concat(chunks)))
      .on("error", fail);
  });

/** Runs a web-standard handler for a Node request and streams its response back. */
async function serve(handler: (r: Request) => Promise<Response>, req: IncomingMessage, res: ServerResponse) {
  const ac = new AbortController();
  res.on("close", () => ac.abort());
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string" && k !== "content-length") headers.set(k, v);
  const body = req.method === "POST" ? new Uint8Array(await readBody(req)) : undefined;
  const out = await handler(new Request(`http://localhost${req.url}`, { method: req.method, headers, body, signal: ac.signal }));
  res.statusCode = out.status;
  out.headers.forEach((v, k) => res.setHeader(k, v));
  if (!out.body) return void res.end();
  const reader = out.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    res.write(value);
  }
  res.end();
}

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
};

export function canvasApi(env: CanvasEnv): Plugin {
  let app: ReturnType<typeof setup> | undefined;
  return {
    name: "northwind-canvas",
    configureServer(server) {
      app = setup(env);
      app.catch((e) => server.config.logger.error(`[canvas] setup failed: ${(e as Error).stack}`));
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        try {
          const apps = await app!;
          const url = new URL(req.url, "http://localhost");
          if (url.pathname === "/api/industries")
            return send(
              res,
              200,
              INDUSTRIES.map(({ id, name, industry, about, suggestions }) => ({ id, name, industry, about, suggestions })),
            );
          const one = apps.get(url.searchParams.get("industry") ?? "retail");
          if (!one) return send(res, 404, { error: "No such industry" });
          if (url.pathname === "/api/catalog") return send(res, 200, { catalog: one.catalog, css: one.css, model: env.apiKey ? env.model : null });
          if (url.pathname === "/api/canvas") return await serve(one.handler, req, res);
          send(res, 404, { error: "Not found" });
        } catch (e) {
          server.config.logger.error(`[canvas] ${(e as Error).stack}`);
          if (!res.headersSent) send(res, 500, { error: "Canvas failed: see the terminal." });
          else res.end();
        }
      });
    },
  };
}
