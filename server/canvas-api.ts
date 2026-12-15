/**
 * Northwind's Canvas endpoint, inside the Vite dev server: what a customer's own backend does with @brandrail/canvas.
 * GET /api/catalog → the catalog and Brand Kit CSS · POST /api/canvas → one turn, streamed (AG-UI over SSE).
 *
 * Until @brandrail/canvas is published it's loaded from the Brandrail checkout (BRANDRAIL_DIR).
 */
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import { northwindTools } from "./tools.ts";

interface TurnLog {
  kind: string;
  title?: string;
  spec: { nodes: Record<string, unknown> };
  gaps: Array<{ need: string; why?: string }>;
  usage: { input: number; output: number; cacheRead?: number; cacheWrite?: number; calls: number };
  timings: { totalMs: number; modelMs: number; toolMs: number };
}

export interface CanvasEnv {
  brandrailDir: string;
  apiKey?: string;
  model: string;
}

async function setup(env: CanvasEnv) {
  const load = (p: string) => import(pathToFileURL(join(env.brandrailDir, p)).href);
  const [engine, canvas] = await Promise.all([load("packages/engine/src/index.ts"), load("packages/canvas/src/server/index.ts")]);
  const config = JSON.parse(readFileSync(new URL("../brandrail.config.json", import.meta.url), "utf8"));
  const catalog = engine.buildUiCatalog(config, { org: "northwind", framework: "react" });
  const css = `${engine.kitBridgeCss(config.tokens, { scope: "#nw-canvas" })}\n${catalog.layoutCss}`;
  const handler = env.apiKey
    ? canvas.createCanvasHandler({
        model: canvas.anthropicModel({ apiKey: env.apiKey, model: env.model }),
        catalog,
        tools: northwindTools,
        onTurn: async (r: TurnLog) => {
          const s = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
          const u = r.usage;
          console.log(
            `[canvas] ${r.kind}${r.title ? ` "${r.title}"` : ""}: ${s(r.timings.totalMs)} (model ${s(r.timings.modelMs)} over ${u.calls} calls, tools ${r.timings.toolMs} ms)` +
              ` · tokens in ${u.input} + cache read ${u.cacheRead ?? 0} + cache write ${u.cacheWrite ?? 0}, out ${u.output} · ${Object.keys(r.spec.nodes).length} nodes`,
          );
          for (const g of r.gaps) console.log(`[canvas] gap: ${g.need}${g.why ? ` (${g.why})` : ""}`);
        },
      })
    : undefined;
  return { catalog, css, handler };
}

const readBody = (req: IncomingMessage) =>
  new Promise<Buffer>((ok, fail) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c)).on("end", () => ok(Buffer.concat(chunks))).on("error", fail);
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
          const { catalog, css, handler } = await app!;
          if (req.url === "/api/catalog") return send(res, 200, { catalog, css, model: env.apiKey ? env.model : null });
          if (req.url === "/api/canvas") {
            if (!handler) return send(res, 412, { error: "Add ANTHROPIC_API_KEY to northwind/.env and restart npm run dev." });
            return await serve(handler, req, res);
          }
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
