/** The read-only data tools Canvas may call for Northwind. Results are plain rows, ready for a Table. */
import { customers, orders, products, since, type OrderStatus } from "./data.ts";

interface Tool {
  name: string;
  description: string;
  input: Record<string, unknown>;
  run(args: unknown): Promise<unknown>;
}

const num = (v: unknown, def: number, max: number) => Math.min(max, Math.max(1, Number.isFinite(Number(v)) ? Math.floor(Number(v)) : def));
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const aud = (n: number) => Math.round(n * 100) / 100;
const customer = (id: string) => customers.find((c) => c.id === id)!;
const STATUSES: OrderStatus[] = ["paid", "shipped", "delivered", "refunded", "cancelled"];
const counted = (s: OrderStatus) => s !== "refunded" && s !== "cancelled";

const revenueOf = (from: string, to: string) => orders.filter((o) => o.date >= from && o.date < to && counted(o.status));
const pct = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 1000) / 10 : 0);

export const northwindTools: Tool[] = [
  {
    name: "shop_kpis",
    description:
      "The shop's key figures for a period, each with its change (percent) against the period before and a daily trend: revenue (AUD), orders, average order value (AUD), refund rate (percent). One call for a dashboard's top row. Returns { period, revenue: { value, delta }, orders: { value, delta }, averageOrder: { value, delta }, refundRate: { value, delta }, trend: [{ date, revenue, orders }] } (bind a Stat value to /dN/revenue/value, its delta to /dN/revenue/delta, its trend to /dN/trend).",
    input: { type: "object", properties: { days: { type: "integer", minimum: 7, maximum: 30, description: "Length of the period (default 30)" } } },
    async run(args) {
      const days = num(obj(args).days, 30, 30);
      const from = since(days);
      const before = since(days * 2);
      const end = "9999";
      const now = revenueOf(from, end);
      const prev = revenueOf(before, from);
      const all = orders.filter((o) => o.date >= from);
      const allPrev = orders.filter((o) => o.date >= before && o.date < from);
      const rev = now.reduce((s, o) => s + o.total, 0);
      const revPrev = prev.reduce((s, o) => s + o.total, 0);
      const refunds = all.filter((o) => o.status === "refunded").length / (all.length || 1);
      const refundsPrev = allPrev.filter((o) => o.status === "refunded").length / (allPrev.length || 1);
      const daily = new Map<string, { date: string; revenue: number; orders: number }>();
      for (let d = days - 1; d >= 0; d--) daily.set(since(d), { date: since(d), revenue: 0, orders: 0 });
      for (const o of now) {
        const r = daily.get(o.date);
        if (r) (r.revenue += o.total), r.orders++;
      }
      const trend = [...daily.values()].map((r) => ({ ...r, revenue: aud(r.revenue) }));
      return {
        period: `last ${days} days`,
        revenue: { value: aud(rev), delta: pct(rev, revPrev) },
        orders: { value: now.length, delta: pct(now.length, prev.length) },
        averageOrder: { value: aud(rev / (now.length || 1)), delta: pct(rev / (now.length || 1), revPrev / (prev.length || 1)) },
        refundRate: { value: Math.round(refunds * 1000) / 10, delta: pct(refunds, refundsPrev) },
        trend,
      };
    },
  },
  {
    name: "list_orders",
    description: "Recent orders, newest first. Totals are AUD. Returns [{ order, date, customer, status, items, total }].",
    input: { type: "object", properties: { status: { type: "string", enum: STATUSES }, days: { type: "integer", minimum: 1, maximum: 60, description: "How far back (default 30)" }, limit: { type: "integer", minimum: 1, maximum: 50 } } },
    async run(args) {
      const a = obj(args);
      const from = since(num(a.days, 30, 60));
      return orders
        .filter((o) => o.date >= from && (!a.status || o.status === a.status))
        .slice(0, num(a.limit, 20, 50))
        .map((o) => ({ order: o.id, date: o.date, customer: customer(o.customerId).name, status: o.status, items: o.items.reduce((s, i) => s + i.qty, 0), total: aud(o.total) }));
    },
  },
  {
    name: "sales_summary",
    description: "Revenue (AUD, excluding refunded and cancelled orders) and order counts, grouped by day, week, category or status. Returns [{ group, orders, revenue }].",
    input: { type: "object", required: ["groupBy"], properties: { groupBy: { type: "string", enum: ["day", "week", "category", "status"] }, days: { type: "integer", minimum: 1, maximum: 60 } } },
    async run(args) {
      const a = obj(args);
      const from = since(num(a.days, 30, 60));
      const rows = new Map<string, { group: string; orders: number; revenue: number }>();
      const add = (group: string, orders: number, revenue: number) => {
        const r = rows.get(group) ?? { group, orders: 0, revenue: 0 };
        r.orders += orders;
        r.revenue += revenue;
        rows.set(group, r);
      };
      for (const o of orders.filter((x) => x.date >= from)) {
        if (a.groupBy === "status") add(o.status, 1, counted(o.status) ? o.total : 0);
        else if (!counted(o.status)) continue;
        else if (a.groupBy === "category") {
          for (const it of o.items) {
            const p = products.find((x) => x.sku === it.sku)!;
            add(p.category, 1, it.qty * p.price);
          }
        } else if (a.groupBy === "week") {
          const d = new Date(o.date);
          d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
          add(`Week of ${d.toISOString().slice(0, 10)}`, 1, o.total);
        } else add(o.date, 1, o.total);
      }
      return [...rows.values()].map((r) => ({ ...r, revenue: aud(r.revenue) })).sort((x, y) => (a.groupBy === "day" || a.groupBy === "week" ? y.group.localeCompare(x.group) : y.revenue - x.revenue));
    },
  },
  {
    name: "list_products",
    description: "Products with price (AUD) and units in stock. lowStock: only products with fewer than 15 left. Returns [{ sku, product, category, price, stock }].",
    input: { type: "object", properties: { category: { type: "string", enum: ["Coffee", "Tea", "Homeware", "Pantry"] }, lowStock: { type: "boolean" } } },
    async run(args) {
      const a = obj(args);
      return products.filter((p) => (!a.category || p.category === a.category) && (!a.lowStock || p.stock < 15)).map((p) => ({ sku: p.sku, product: p.name, category: p.category, price: p.price, stock: p.stock }));
    },
  },
  {
    name: "top_customers",
    description: "Customers by revenue (AUD, excluding refunded and cancelled orders). Returns [{ customer, city, segment, orders, revenue }].",
    input: { type: "object", properties: { days: { type: "integer", minimum: 1, maximum: 60 }, limit: { type: "integer", minimum: 1, maximum: 15 } } },
    async run(args) {
      const a = obj(args);
      const from = since(num(a.days, 30, 60));
      const by = new Map<string, { orders: number; revenue: number }>();
      for (const o of orders.filter((x) => x.date >= from && counted(x.status))) {
        const r = by.get(o.customerId) ?? { orders: 0, revenue: 0 };
        r.orders++;
        r.revenue += o.total;
        by.set(o.customerId, r);
      }
      return [...by].map(([id, r]) => ({ customer: customer(id).name, city: customer(id).city, segment: customer(id).segment, orders: r.orders, revenue: aud(r.revenue) })).sort((x, y) => y.revenue - x.revenue).slice(0, num(a.limit, 5, 15));
    },
  },
];
