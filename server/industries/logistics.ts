/** Haulwise: a Western Australian freight carrier. Shipments, lanes, on-time delivery and the fleet. Invented data. */
import { DAY, TODAY, ago, avg, daysInput, group, kpi, num, obj, rng, round, type Industry } from "./shared.ts";

const r = rng(7781);
const depots = ["Kewdale", "Fremantle", "Kalgoorlie", "Port Hedland", "Geraldton", "Bunbury", "Albany", "Karratha"] as const;
const LANES: Array<[string, string, number]> = [
  ["Kewdale", "Kalgoorlie", 9],
  ["Kewdale", "Port Hedland", 22],
  ["Fremantle", "Kewdale", 1],
  ["Kewdale", "Geraldton", 6],
  ["Kewdale", "Bunbury", 2.5],
  ["Kewdale", "Albany", 5.5],
  ["Kewdale", "Karratha", 20],
  ["Port Hedland", "Karratha", 3],
];
const customers = ["Pilbara Minerals Supply", "Goldfields Hardware", "Coastal Grocers", "Swan Valley Wines", "Midwest Farm Co", "Southern Timber", "Harbour Electrical", "Red Dirt Equipment"];
type Status = "delivered" | "in transit" | "delayed" | "exception";

const shipments = Array.from({ length: 520 }, (_, i) => {
  const daysAgo = Math.floor(r.rand() * 45);
  const [from, to, hours] = r.pick(LANES);
  const planned = hours * 1.6 + 4;
  const late = r.rand() < 0.11 ? r.around(10, 16) + 4 : r.around(-1, 4);
  const actual = Math.max(2, planned + late);
  const recent = daysAgo * 24 < actual;
  const status: Status = recent ? (late > 4 ? "delayed" : "in transit") : r.rand() < 0.025 ? "exception" : "delivered";
  const sent = TODAY - daysAgo * DAY + r.int(5, 18) * 3_600_000;
  return {
    id: `HW-${48200 + i}`,
    date: ago(daysAgo),
    lane: `${from} → ${to}`,
    from,
    to,
    customer: r.pick(customers),
    pallets: r.int(1, 22),
    weightKg: r.int(300, 18000),
    plannedHours: round(planned, 1),
    actualHours: round(actual, 1),
    onTime: late <= 2,
    status,
    eta: new Date(sent + planned * 3_600_000).toISOString().slice(0, 16),
    delayHours: round(Math.max(0, late), 1),
  };
}).sort((a, b) => b.date.localeCompare(a.date));

const fleet = Array.from({ length: 26 }, (_, i) => {
  const status = r.pick(["on route", "on route", "on route", "loading", "loading", "maintenance", "idle"] as const);
  const kind = i < 8 ? "Road train" : i < 18 ? "Semi-trailer" : "Rigid truck";
  return { truck: `${kind === "Road train" ? "RT" : kind === "Semi-trailer" ? "ST" : "RG"}-${String(i + 1).padStart(2, "0")}`, kind, depot: r.pick(depots), status, utilisation: status === "maintenance" ? 0 : Math.round(Math.min(98, Math.max(18, r.around(74, 40)))), kmThisWeek: status === "maintenance" ? 0 : r.int(900, 6200) };
});

const window = (d: number) => {
  const from = ago(d);
  const before = ago(2 * d);
  return { now: shipments.filter((s) => s.date >= from), prev: shipments.filter((s) => s.date >= before && s.date < from) };
};
const onTimeRate = (xs: typeof shipments) => {
  const done = xs.filter((s) => s.status === "delivered");
  return done.length ? (done.filter((s) => s.onTime).length / done.length) * 100 : 0;
};

export const haulwise: Industry = {
  id: "logistics",
  name: "Haulwise",
  industry: "Logistics",
  about: "Freight across Western Australia: shipments, lanes, on-time delivery and the fleet.",
  tokens: {
    color: {
      action: { primary: { $type: "color", $value: "#f5a524", $description: "Primary actions, Haulwise amber" } },
      accent: { default: { $type: "color", $value: "#38bdf8", $description: "Links, focus, highlights" } },
      fg: { default: { $type: "color", $value: "#e6edf3", $description: "Body text" }, muted: { $type: "color", $value: "#8b98a5", $description: "Secondary text" } },
      canvas: { default: { $type: "color", $value: "#0f161e", $description: "Page (dark)" }, subtle: { $type: "color", $value: "#16202b", $description: "Wells, headers" } },
      border: { default: { $type: "color", $value: "#253241", $description: "Borders" } },
      danger: { default: { $type: "color", $value: "#f87171", $description: "Errors, exceptions" } },
      success: { default: { $type: "color", $value: "#34d399", $description: "On time, delivered" } },
      attention: { default: { $type: "color", $value: "#fbbf24", $description: "Delays" } },
    },
    font: { family: { sans: { $type: "fontFamily", $value: "'IBM Plex Sans', system-ui, sans-serif" } }, size: { base: { $type: "dimension", $value: "14px" } } },
    radius: { md: { $type: "dimension", $value: "4px" } },
    space: { unit: { $type: "dimension", $value: "8px" } },
  },
  suggestions: ["Operations overview for the last 14 days", "Which lanes are running late?", "Show delayed shipments right now", "Fleet status by depot"],
  tools: [
    {
      name: "ops_kpis",
      description:
        "Haulwise's operations figures for a period, each with its change (percent) against the period before: shipments, on-time delivery rate (percent), average transit hours, shipments in transit now, exceptions. Returns { period, shipments: { value, delta }, onTimeRate: { value, delta }, avgTransitHours: { value, delta }, inTransit: { value }, exceptions: { value, delta }, trend: [{ date, shipments, onTimeRate }] }.",
      input: { type: "object", properties: { days: daysInput(30, 14) } },
      async run(args) {
        const d = num(obj(args).days, 14, 30, 7);
        const { now, prev } = window(d);
        const byDay = group(now, (s) => s.date);
        const trend = [...byDay].map(([date, xs]) => ({ date, shipments: xs.length, onTimeRate: round(onTimeRate(xs), 1) })).sort((a, b) => a.date.localeCompare(b.date));
        const done = (xs: typeof shipments) => xs.filter((s) => s.status === "delivered");
        return {
          period: `last ${d} days`,
          shipments: kpi(now.length, prev.length),
          onTimeRate: kpi(onTimeRate(now), onTimeRate(prev), 1),
          avgTransitHours: kpi(avg(done(now), (s) => s.actualHours), avg(done(prev), (s) => s.actualHours), 1),
          inTransit: { value: shipments.filter((s) => s.status === "in transit" || s.status === "delayed").length },
          exceptions: kpi(now.filter((s) => s.status === "exception").length, prev.filter((s) => s.status === "exception").length),
          trend,
        };
      },
    },
    {
      name: "lane_performance",
      description: "Each lane (origin → destination) for a period: shipments, on-time rate (percent), average transit hours and average delay hours. Returns [{ lane, shipments, onTimeRate, avgTransitHours, avgDelayHours }], worst on-time first.",
      input: { type: "object", properties: { days: daysInput(30, 14) } },
      async run(args) {
        const { now } = window(num(obj(args).days, 14, 30, 7));
        return [...group(now, (s) => s.lane)]
          .map(([lane, xs]) => ({ lane, shipments: xs.length, onTimeRate: round(onTimeRate(xs), 1), avgTransitHours: round(avg(xs, (s) => s.actualHours), 1), avgDelayHours: round(avg(xs, (s) => s.delayHours), 1) }))
          .sort((a, b) => a.onTimeRate - b.onTimeRate);
      },
    },
    {
      name: "list_shipments",
      description: "Shipments, newest first, with lane, customer, pallets, status (delivered, in transit, delayed, exception), ETA and hours late. Returns [{ shipment, date, lane, customer, pallets, status, eta, delayHours }].",
      input: { type: "object", properties: { status: { type: "string", enum: ["delivered", "in transit", "delayed", "exception"] }, lane: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 50 } } },
      async run(args) {
        const a = obj(args);
        return shipments
          .filter((s) => (!a.status || s.status === a.status) && (!a.lane || s.lane.toLowerCase().includes(String(a.lane).toLowerCase())))
          .slice(0, num(a.limit, 15, 50))
          .map((s) => ({ shipment: s.id, date: s.date, lane: s.lane, customer: s.customer, pallets: s.pallets, status: s.status, eta: s.eta, delayHours: s.delayHours }));
      },
    },
    {
      name: "depot_volume",
      description: "Shipments leaving and arriving at each depot for a period. Returns [{ depot, outbound, inbound }], busiest first (a stacked or grouped bar: x depot, series outbound, inbound).",
      input: { type: "object", properties: { days: daysInput(30, 14) } },
      async run(args) {
        const { now } = window(num(obj(args).days, 14, 30, 7));
        return depots.map((depot) => ({ depot, outbound: now.filter((s) => s.from === depot).length, inbound: now.filter((s) => s.to === depot).length })).filter((d) => d.outbound + d.inbound > 0).sort((a, b) => b.outbound + b.inbound - (a.outbound + a.inbound));
      },
    },
    {
      name: "fleet_status",
      description: "Every truck: type, home depot, status (on route, loading, maintenance, idle), utilisation this week (percent) and km this week. Returns { summary: [{ status, trucks }], trucks: [{ truck, kind, depot, status, utilisation, kmThisWeek }] }.",
      input: { type: "object", properties: { depot: { type: "string", enum: [...depots] } } },
      async run(args) {
        const a = obj(args);
        const xs = fleet.filter((t) => !a.depot || t.depot === a.depot);
        return { summary: [...group(xs, (t) => t.status)].map(([status, ts]) => ({ status, trucks: ts.length })), trucks: xs };
      },
    },
    {
      name: "freight_events",
      description: "The latest freight events (departures, arrivals, delays, exceptions), newest first. Returns [{ time, title, detail, status }] (a Timeline: time time, title title, description detail, status status).",
      input: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 30 } } },
      async run(args) {
        return shipments.slice(0, num(obj(args).limit, 10, 30)).map((s) => ({
          time: s.eta,
          title: `${s.id} ${s.status === "delivered" ? "delivered to" : s.status === "exception" ? "exception at" : s.status === "delayed" ? `running ${s.delayHours} h late to` : "on its way to"} ${s.to}`,
          detail: `${s.customer} · ${s.pallets} pallets · ${s.lane}`,
          status: s.status,
        }));
      },
    },
  ],
};
