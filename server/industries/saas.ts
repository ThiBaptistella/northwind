/** Lumen: a product-analytics SaaS. Subscriptions, trials, a signup funnel and account health. Invented data. */
import { ago, days, daysInput, group, kpi, num, obj, rng, round, sum, type Industry } from "./shared.ts";

const r = rng(4207);
type Plan = "Starter" | "Growth" | "Scale" | "Enterprise";
const PRICE: Record<Plan, number> = { Starter: 49, Growth: 199, Scale: 599, Enterprise: 2400 };
type Status = "active" | "trial" | "at risk" | "churned";

const companies = ["Acorn Labs", "Brightwave", "Cobalt Health", "Driftwood", "Emberly", "Fernhill Media", "Granite Logistics", "Harbourline", "Ironbark Studio", "Juniper Energy", "Kestrel Travel", "Lattice Finance", "Meridian Retail", "Northstar Games", "Oakridge Legal", "Pelican Foods", "Quokka Apps", "Riverstone Ed", "Saltbush Co", "Tidewater Group", "Umbra Security", "Vantage Motors", "Wattle Insurance", "Xylo Music", "Yarra Property", "Zephyr Air", "Bluegum Bank", "Coral Bay Hotels", "Dune Outdoor", "Echo Telecom", "Flinders Mining", "Gidgee Farms", "Highline Fitness", "Indigo Fashion", "Jarrah Build", "Kookaburra Kids"];
const owners = ["Maya", "Leo", "Aisha", "Ben"];

const accounts = companies.map((name, i) => {
  const plan = r.pick<Plan>(["Starter", "Starter", "Growth", "Growth", "Growth", "Scale", "Scale", "Enterprise"]);
  const seats = plan === "Starter" ? r.int(2, 5) : plan === "Growth" ? r.int(5, 25) : plan === "Scale" ? r.int(20, 80) : r.int(80, 400);
  const health = Math.round(Math.min(99, Math.max(12, r.around(72, 45))));
  const status: Status = i % 11 === 3 ? "churned" : i % 7 === 2 ? "trial" : health < 45 ? "at risk" : "active";
  const mrr = status === "trial" ? 0 : round(PRICE[plan] + (plan === "Starter" ? 0 : seats * (plan === "Enterprise" ? 9 : 6)));
  return { id: `A${100 + i}`, account: name, plan, seats, health, status, mrr, owner: r.pick(owners), since: ago(r.int(20, 700)) };
});

// 180 days of daily product numbers, with growth and a weekly rhythm.
const daily = days(180).map((date, i) => {
  const weekday = new Date(date).getUTCDay();
  const weekend = weekday === 0 || weekday === 6 ? 0.55 : 1;
  const growth = 1 + i / 260;
  const visits = Math.round(r.around(1900, 500) * weekend * growth);
  const signups = Math.round(visits * r.around(0.052, 0.012));
  const activated = Math.round(signups * r.around(0.58, 0.1));
  const trials = Math.round(activated * r.around(0.45, 0.1));
  const paid = Math.round(trials * r.around(0.3, 0.12));
  return { date, visits, signups, activated, trials, paid, newMrr: round(paid * r.around(70, 30)), expansion: round(r.around(420, 380) * growth), contraction: round(r.around(160, 140)), churned: round(r.around(260, 240)) };
});
// MRR walks forward from a base, day by day.
let base = 148_000;
const mrrSeries = daily.map((d) => ({ date: d.date, mrr: round((base += d.newMrr + d.expansion - d.contraction - d.churned)) }));
// The named accounts are the largest; the rest of the customer base has the same plan mix. Scale them to the whole.
const named = accounts.filter((a) => a.mrr > 0 && a.status !== "churned");
const scale = mrrSeries.at(-1)!.mrr / sum(named, (a) => a.mrr);

const EVENTS = ["upgraded to Scale", "added 12 seats", "started a trial", "churned", "downgraded to Starter", "renewed annually", "upgraded to Enterprise", "payment failed", "added 4 seats"] as const;
const events = Array.from({ length: 40 }, (_, i) => {
  const a = r.pick(accounts);
  const event = r.pick(EVENTS);
  const status = /churn|failed|downgrad/.test(event) ? (event === "churned" ? "churned" : "at risk") : /trial/.test(event) ? "trial" : "active";
  return { date: ago(Math.floor(i * 0.9)), account: a.account, event: `${a.account} ${event}`, status, plan: a.plan };
});

const period = (d: number) => {
  const now = daily.slice(-d);
  const before = daily.slice(-2 * d, -d);
  return { now, before };
};

export const lumen: Industry = {
  id: "saas",
  name: "Lumen",
  industry: "SaaS",
  about: "Subscriptions, trials, the signup funnel and account health for Lumen's analytics product.",
  tokens: {
    color: {
      action: { primary: { $type: "color", $value: "#6d28d9", $description: "Primary actions" } },
      accent: { default: { $type: "color", $value: "#0ea5e9", $description: "Links, focus, highlights" } },
      fg: { default: { $type: "color", $value: "#1e1b4b", $description: "Body text" }, muted: { $type: "color", $value: "#6b6890", $description: "Secondary text" } },
      canvas: { default: { $type: "color", $value: "#ffffff", $description: "Page" }, subtle: { $type: "color", $value: "#f6f5ff", $description: "Wells" } },
      border: { default: { $type: "color", $value: "#e4e1f5", $description: "Borders" } },
      danger: { default: { $type: "color", $value: "#e11d48", $description: "Errors" } },
      success: { default: { $type: "color", $value: "#059669", $description: "Success" } },
      attention: { default: { $type: "color", $value: "#d97706", $description: "Warnings" } },
    },
    font: { family: { sans: { $type: "fontFamily", $value: "Inter, system-ui, sans-serif" } }, size: { base: { $type: "dimension", $value: "14px" } } },
    radius: { md: { $type: "dimension", $value: "12px" } },
    space: { unit: { $type: "dimension", $value: "8px" } },
  },
  suggestions: ["SaaS overview: MRR, churn and growth", "Where do signups drop off?", "Which accounts are at risk?", "MRR movements by week"],
  tools: [
    {
      name: "saas_kpis",
      description:
        "Lumen's headline figures for a period, each with its change (percent) against the period before: MRR (AUD), active accounts, new signups, trial-to-paid conversion (percent). Returns { period, mrr: { value, delta }, activeAccounts: { value, delta }, signups: { value, delta }, trialConversion: { value, delta }, trend: [{ date, mrr, signups }] } (bind a Stat value to /dN/mrr/value, delta to /dN/mrr/delta, trend to /dN/trend).",
      input: { type: "object", properties: { days: daysInput(90, 30) } },
      async run(args) {
        const d = num(obj(args).days, 30, 90, 7);
        const { now, before } = period(d);
        const mrrNow = mrrSeries.at(-1)!.mrr;
        const mrrBefore = mrrSeries.at(-1 - d)!.mrr;
        const active = Math.round(named.length * scale * 4.2);
        const activeBefore = Math.round(active * (mrrBefore / mrrNow) ** 0.6);
        const conv = (xs: typeof daily) => (sum(xs, (x) => x.paid) / Math.max(1, sum(xs, (x) => x.trials))) * 100;
        const trend = mrrSeries.slice(-d).map((m, i) => ({ date: m.date, mrr: m.mrr, signups: now[i]!.signups }));
        return {
          period: `last ${d} days`,
          mrr: kpi(mrrNow, mrrBefore),
          activeAccounts: kpi(active, activeBefore),
          signups: kpi(sum(now, (x) => x.signups), sum(before, (x) => x.signups)),
          trialConversion: kpi(conv(now), conv(before), 1),
          trend,
        };
      },
    },
    {
      name: "signup_funnel",
      description: "The signup funnel for a period: visits → signed up → activated (ran a first report) → started a trial → paid. Returns [{ stage, count }] in funnel order.",
      input: { type: "object", properties: { days: daysInput(90, 30) } },
      async run(args) {
        const { now } = period(num(obj(args).days, 30, 90, 7));
        return [
          { stage: "Visited the site", count: sum(now, (x) => x.visits) },
          { stage: "Signed up", count: sum(now, (x) => x.signups) },
          { stage: "Activated", count: sum(now, (x) => x.activated) },
          { stage: "Started a trial", count: sum(now, (x) => x.trials) },
          { stage: "Paid", count: sum(now, (x) => x.paid) },
        ];
      },
    },
    {
      name: "mrr_movements",
      description: "MRR movements (AUD) by week: new, expansion, contraction and churned (contraction and churned are negative). Returns [{ week, new, expansion, contraction, churned, net }], oldest first (a stacked bar: x week, series new, expansion, contraction, churned).",
      input: { type: "object", properties: { weeks: { type: "integer", minimum: 4, maximum: 26, description: "How many weeks (default 12)" } } },
      async run(args) {
        const w = num(obj(args).weeks, 12, 26, 4);
        const rows = daily.slice(-w * 7);
        return [...group(rows, (x) => String(Math.floor(rows.indexOf(x) / 7)))].map(([, xs]) => {
          const n = round(sum(xs, (x) => x.newMrr));
          const e = round(sum(xs, (x) => x.expansion));
          const c = -round(sum(xs, (x) => x.contraction));
          const ch = -round(sum(xs, (x) => x.churned));
          return { week: `Week of ${new Date(xs[0]!.date).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`, new: n, expansion: e, contraction: c, churned: ch, net: round(n + e + c + ch) };
        });
      },
    },
    {
      name: "plan_mix",
      description: "Paying accounts and MRR (AUD) by plan, across the whole customer base. Returns [{ plan, accounts, mrr }], biggest MRR first.",
      input: { type: "object", properties: {} },
      async run() {
        // Smaller plans have many more accounts each.
        const many: Record<Plan, number> = { Starter: 14, Growth: 6, Scale: 2.2, Enterprise: 1 };
        const rows = [...group(named, (a) => a.plan)].map(([plan, xs]) => ({ plan, accounts: xs.length * many[plan as Plan], mrr: sum(xs, (x) => x.mrr) * many[plan as Plan] }));
        const k = mrrSeries.at(-1)!.mrr / sum(rows, (x) => x.mrr);
        return rows.map((x) => ({ plan: x.plan, accounts: Math.round(x.accounts * k * 1.4), mrr: round(x.mrr * k) })).sort((a, b) => b.mrr - a.mrr);
      },
    },
    {
      name: "list_accounts",
      description: "The largest customer accounts with plan, MRR (AUD), seats, health score (0–100, under 45 is at risk), status (active, trial, at risk, churned) and account owner. Returns [{ account, plan, mrr, seats, health, status, owner }], sorted by MRR unless sort is health (lowest first).",
      input: { type: "object", properties: { status: { type: "string", enum: ["active", "trial", "at risk", "churned"] }, plan: { type: "string", enum: ["Starter", "Growth", "Scale", "Enterprise"] }, sort: { type: "string", enum: ["mrr", "health"] }, limit: { type: "integer", minimum: 1, maximum: 40 } } },
      async run(args) {
        const a = obj(args);
        return accounts
          .filter((x) => (!a.status || x.status === a.status) && (!a.plan || x.plan === a.plan))
          .sort((x, y) => (a.sort === "health" ? x.health - y.health : y.mrr - x.mrr))
          .slice(0, num(a.limit, 15, 40))
          .map(({ account, plan, mrr, seats, health, status, owner }) => ({ account, plan, mrr, seats, health, status, owner }));
      },
    },
    {
      name: "account_events",
      description: "Recent account events (upgrades, new seats, trials, churn, failed payments), newest first. Returns [{ date, account, event, status, plan }] (a Timeline: time date, title event, status status).",
      input: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 40 } } },
      async run(args) {
        return events.slice(0, num(obj(args).limit, 10, 40));
      },
    },
    {
      name: "activation_by_week",
      description: "Signups and activation rate (percent of signups who ran a first report) by week. Returns [{ week, signups, activated, activationRate }], oldest first.",
      input: { type: "object", properties: { weeks: { type: "integer", minimum: 4, maximum: 26 } } },
      async run(args) {
        const w = num(obj(args).weeks, 12, 26, 4);
        const rows = daily.slice(-w * 7);
        return [...group(rows, (x) => String(Math.floor(rows.indexOf(x) / 7)))].map(([, xs]) => {
          const s = sum(xs, (x) => x.signups);
          const act = sum(xs, (x) => x.activated);
          return { week: new Date(xs[0]!.date).toLocaleDateString("en-AU", { day: "numeric", month: "short" }), signups: s, activated: act, activationRate: round((act / Math.max(1, s)) * 100, 1) };
        });
      },
    },
  ],
};
