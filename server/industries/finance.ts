/** Ledgerly: the finance view of a design and engineering consultancy. Revenue, costs, cash and invoices. Invented data. */
import { DAY, TODAY, ago, days, group, kpi, monthOf, num, obj, rng, round, sum, type Industry } from "./shared.ts";

const r = rng(9157);
const clients = ["Coastline Councils", "Redgum Developments", "Swan Health Network", "Atlas Mining Services", "Bayview Schools", "Quay Property Group", "Ridgeway Energy", "Marlin Ports", "Sandalwood Retail", "Karri Water"];
const CATEGORIES: Array<[string, number]> = [
  ["Salaries", 0.58],
  ["Contractors", 0.12],
  ["Rent and office", 0.08],
  ["Software", 0.05],
  ["Travel", 0.04],
  ["Marketing", 0.03],
  ["Insurance", 0.025],
  ["Other", 0.035],
];

// Twelve months of revenue and costs, the latest month last.
const months = Array.from({ length: 12 }, (_, i) => {
  const m = monthOf((11 - i) * 30.4);
  const revenue = round(r.around(410_000, 70_000) * (1 + i / 40));
  const costs = round(revenue * r.around(0.8, 0.12));
  return { month: m, revenue, costs, profit: round(revenue - costs) };
});

type Status = "paid" | "open" | "overdue";
const invoices = Array.from({ length: 140 }, (_, i) => {
  const issuedAgo = Math.floor(r.rand() * 150);
  const terms = r.pick([14, 30, 30, 45]);
  const dueAgo = issuedAgo - terms;
  const paid = dueAgo > 0 ? r.rand() < 0.86 : r.rand() < 0.2;
  const status: Status = paid ? "paid" : dueAgo > 0 ? "overdue" : "open";
  return { invoice: `INV-${3400 + i}`, client: r.pick(clients), issued: ago(issuedAgo), due: ago(dueAgo), status, amount: round(r.around(24_000, 30_000) + 2_500, 0), daysOverdue: status === "overdue" ? dueAgo : 0 };
}).sort((a, b) => b.issued.localeCompare(a.issued));

let balance = 612_000;
const cash = days(120).map((date) => {
  const weekday = new Date(date).getUTCDay();
  const inflow = weekday === 0 || weekday === 6 ? 0 : r.around(19_000, 26_000);
  const payroll = new Date(date).getUTCDate() % 14 === 0 ? 118_000 : 0;
  balance = Math.max(80_000, balance + inflow - r.around(8_500, 6_000) - payroll);
  return { date, balance: round(balance) };
});

const monthsBack = (n: number) => months.slice(-n);
const prevMonths = (n: number) => months.slice(-2 * n, -n);
const margin = (xs: typeof months) => (sum(xs, (m) => m.profit) / Math.max(1, sum(xs, (m) => m.revenue))) * 100;
const label = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-AU", { month: "short", year: "2-digit" });

export const ledgerly: Industry = {
  id: "finance",
  name: "Ledgerly",
  industry: "Finance",
  about: "Revenue, costs, cash and receivables for Ledgerly's consultancy books.",
  tokens: {
    color: {
      action: { primary: { $type: "color", $value: "#1d3a8a", $description: "Primary actions, Ledgerly navy" } },
      accent: { default: { $type: "color", $value: "#0d9488", $description: "Links, focus, positive movement" } },
      fg: { default: { $type: "color", $value: "#0f172a", $description: "Body text" }, muted: { $type: "color", $value: "#5b6474", $description: "Secondary text" } },
      canvas: { default: { $type: "color", $value: "#ffffff", $description: "Page" }, subtle: { $type: "color", $value: "#f5f6f8", $description: "Wells" } },
      border: { default: { $type: "color", $value: "#dfe3ea", $description: "Borders" } },
      danger: { default: { $type: "color", $value: "#b91c1c", $description: "Overdue, losses" } },
      success: { default: { $type: "color", $value: "#047857", $description: "Paid, profit" } },
      attention: { default: { $type: "color", $value: "#a16207", $description: "Due soon" } },
    },
    font: { family: { sans: { $type: "fontFamily", $value: "'DM Sans', system-ui, sans-serif" } }, size: { base: { $type: "dimension", $value: "14px" } } },
    radius: { md: { $type: "dimension", $value: "6px" } },
    space: { unit: { $type: "dimension", $value: "8px" } },
  },
  suggestions: ["Finance overview: revenue, profit and cash", "Who owes us money?", "Where does the money go?", "Cash position over the last 90 days"],
  tools: [
    {
      name: "finance_kpis",
      description:
        "Ledgerly's headline figures for the last N months, each with its change (percent) against the N months before: revenue (AUD), costs (AUD), profit margin (percent), cash at bank now (AUD), overdue receivables (AUD). Returns { period, revenue: { value, delta }, costs: { value, delta }, margin: { value, delta }, cash: { value, delta }, overdue: { value, delta }, trend: [{ month, revenue, costs, profit }] (all 12 months, oldest first) }.",
      input: { type: "object", properties: { months: { type: "integer", minimum: 1, maximum: 6, description: "Length of the period in months (default 3)" } } },
      async run(args) {
        const n = num(obj(args).months, 3, 6);
        const now = monthsBack(n);
        const prev = prevMonths(n);
        const overdue = sum(invoices.filter((i) => i.status === "overdue"), (i) => i.amount);
        return {
          period: `last ${n} months`,
          revenue: kpi(sum(now, (m) => m.revenue), sum(prev, (m) => m.revenue)),
          costs: kpi(sum(now, (m) => m.costs), sum(prev, (m) => m.costs)),
          margin: kpi(margin(now), margin(prev), 1),
          cash: kpi(cash.at(-1)!.balance, cash.at(-1 - 30 * n)?.balance ?? cash[0]!.balance),
          overdue: kpi(overdue, overdue * 1.12),
          trend: months.map((m) => ({ ...m, month: label(m.month) })),
        };
      },
    },
    {
      name: "cash_balance",
      description: "Cash at bank (AUD) at the end of each day. Returns [{ date, balance }], oldest first.",
      input: { type: "object", properties: { days: { type: "integer", minimum: 14, maximum: 120, description: "How many days (default 90)" } } },
      async run(args) {
        return cash.slice(-num(obj(args).days, 90, 120, 14));
      },
    },
    {
      name: "list_invoices",
      description: "Invoices, newest first: client, issued and due dates, status (paid, open, overdue), amount (AUD) and days overdue. Returns [{ invoice, client, issued, due, status, amount, daysOverdue }]; sort overdue puts the most overdue first.",
      input: { type: "object", properties: { status: { type: "string", enum: ["paid", "open", "overdue"] }, client: { type: "string" }, sort: { type: "string", enum: ["newest", "overdue"] }, limit: { type: "integer", minimum: 1, maximum: 50 } } },
      async run(args) {
        const a = obj(args);
        return invoices
          .filter((i) => (!a.status || i.status === a.status) && (!a.client || i.client.toLowerCase().includes(String(a.client).toLowerCase())))
          .sort((x, y) => (a.sort === "overdue" ? y.daysOverdue - x.daysOverdue : 0))
          .slice(0, num(a.limit, 15, 50));
      },
    },
    {
      name: "receivables_ageing",
      description: "Money owed to Ledgerly by age: not yet due, 1–30, 31–60, 61–90 and over 90 days overdue. Returns [{ bucket, invoices, amount }] in age order (amount in AUD).",
      input: { type: "object", properties: {} },
      async run() {
        const unpaid = invoices.filter((i) => i.status !== "paid");
        const bucket = (i: (typeof invoices)[number]) => (i.daysOverdue <= 0 ? "Not yet due" : i.daysOverdue <= 30 ? "1–30 days" : i.daysOverdue <= 60 ? "31–60 days" : i.daysOverdue <= 90 ? "61–90 days" : "Over 90 days");
        const g = group(unpaid, bucket);
        return ["Not yet due", "1–30 days", "31–60 days", "61–90 days", "Over 90 days"].map((b) => ({ bucket: b, invoices: g.get(b)?.length ?? 0, amount: round(sum(g.get(b) ?? [], (i) => i.amount)) }));
      },
    },
    {
      name: "costs_by_category",
      description: "Costs (AUD) by category for the last N months, with each category's share (percent). Returns [{ category, amount, share }], biggest first.",
      input: { type: "object", properties: { months: { type: "integer", minimum: 1, maximum: 12, description: "default 3" } } },
      async run(args) {
        const total = sum(monthsBack(num(obj(args).months, 3, 12)), (m) => m.costs);
        return CATEGORIES.map(([category, share]) => ({ category, amount: round(total * share), share: round(share * 100, 1) }));
      },
    },
    {
      name: "revenue_by_client",
      description: "Revenue (AUD, invoiced) by client over the last N months, with open and overdue amounts. Returns [{ client, invoiced, outstanding, overdue }], biggest first.",
      input: { type: "object", properties: { months: { type: "integer", minimum: 1, maximum: 5, description: "default 3" }, limit: { type: "integer", minimum: 1, maximum: 10 } } },
      async run(args) {
        const a = obj(args);
        const from = new Date(TODAY - num(a.months, 3, 5) * 30.4 * DAY).toISOString().slice(0, 10);
        return [...group(invoices.filter((i) => i.issued >= from), (i) => i.client)]
          .map(([client, xs]) => ({ client, invoiced: round(sum(xs, (i) => i.amount)), outstanding: round(sum(xs.filter((i) => i.status !== "paid"), (i) => i.amount)), overdue: round(sum(xs.filter((i) => i.status === "overdue"), (i) => i.amount)) }))
          .sort((x, y) => y.invoiced - x.invoiced)
          .slice(0, num(a.limit, 8, 10));
      },
    },
  ],
};
