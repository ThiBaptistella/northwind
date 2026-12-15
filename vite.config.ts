import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { canvasApi } from "./server/canvas-api.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "");
  // The Brandrail checkout, for @brandrail/canvas until it's published.
  const brandrailDir = resolve(import.meta.dirname, env.BRANDRAIL_DIR || "../../../../code/brandrail");
  const br = (p: string) => resolve(brandrailDir, p);
  return {
    plugins: [react(), canvasApi({ brandrailDir, apiKey: env.ANTHROPIC_API_KEY || undefined, model: env.CANVAS_MODEL || "claude-sonnet-5-5" })],
    resolve: {
      alias: {
        "@brandrail/canvas/react": br("packages/canvas/src/react.tsx"),
        "@brandrail/engine": br("packages/engine/src/index.ts"),
        "@brandrail/kit/elements": br("packages/kit/dist/elements.js"),
      },
      // One React: the linked Canvas source would otherwise pick up the Brandrail checkout's copy.
      dedupe: ["react", "react-dom"],
    },
    server: { port: 5180, fs: { allow: [import.meta.dirname, brandrailDir] } },
  };
});
