/** What every demo company is made of, and the small helpers their invented data is generated with. */

export interface Tool {
  name: string;
  description: string;
  input: Record<string, unknown>;
  run(args: unknown): Promise<unknown>;
}

export interface Industry {
  id: string;
  /** The company's name: the catalog is built for it ("You build pages … for the Lumen team"). */
  name: string;
  industry: string;
  /** One line under the page title. */
  about: string;
  /** Its Brand Kit (DTCG tokens): colours, font, radius, spacing. */
  tokens: Record<string, unknown>;
  suggestions: string[];
  tools: Tool[];
}

/** A seeded generator, so the numbers are the same on every start. */
export function rng(seed: number) {
  let s = seed;
  const rand = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return {
    rand,
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!,
    int: (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1)),
    /** A rough bell curve around mid, ± spread. */
    around: (mid: number, spread: number) => mid + (rand() + rand() + rand() - 1.5) * (2 / 3) * spread,
  };
}

export const DAY = 86_400_000;
export const TODAY = new Date(new Date().toISOString().slice(0, 10)).getTime();
/** The date `days` ago, as YYYY-MM-DD. */
export const ago = (days: number) => new Date(TODAY - days * DAY).toISOString().slice(0, 10);
export const monthOf = (days: number) => new Date(TODAY - days * DAY).toISOString().slice(0, 7);

export const num = (v: unknown, def: number, max: number, min = 1) => Math.min(max, Math.max(min, Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.floor(Number(v)) : def));
export const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
export const round = (n: number, dp = 0) => Math.round(n * 10 ** dp) / 10 ** dp;
/** Percent change from before to now, one decimal. */
export const pct = (now: number, before: number) => (before ? round(((now - before) / before) * 100, 1) : 0);
export const kpi = (now: number, before: number, dp = 0) => ({ value: round(now, dp), delta: pct(now, before) });
export const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);
export const avg = <T>(xs: T[], f: (x: T) => number) => (xs.length ? sum(xs, f) / xs.length : 0);

/** Groups rows into a Map by key, keeping first-seen order. */
export function group<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    const g = m.get(k);
    if (g) g.push(x);
    else m.set(k, [x]);
  }
  return m;
}

/** One row per day for the last `days` days, oldest first. */
export const days = (n: number) => Array.from({ length: n }, (_, i) => ago(n - 1 - i));

export const daysInput = (max: number, def: number, what = "Length of the period in days") => ({ type: "integer", minimum: 7, maximum: max, description: `${what} (default ${def})` });
