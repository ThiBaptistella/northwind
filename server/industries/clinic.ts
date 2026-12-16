/**
 * Banksia Health: a general practice with allied health. Appointments, no-shows, waits and practitioners.
 * Invented data; patients are numbers only (no names), as a clinic dashboard should show them.
 */
import { ago, avg, days, daysInput, group, kpi, num, obj, rng, round, sum, type Industry } from "./shared.ts";

const r = rng(3319);
const practitioners = [
  ["Dr Anika Shah", "GP"],
  ["Dr Marcus Lee", "GP"],
  ["Dr Grace Okoye", "GP"],
  ["Dr Tom Hartley", "GP"],
  ["Jess Moran", "Physiotherapist"],
  ["Ravi Patel", "Psychologist"],
  ["Ella Brooks", "Practice nurse"],
  ["Dr Sophie Nguyen", "Skin specialist"],
] as const;
const SERVICES: Array<[string, number, number, string, number]> = [
  // service, minutes, fee (AUD; 0 = bulk-billed), who, how common (per 100 appointments)
  ["Standard consult", 15, 0, "GP", 40],
  ["Long consult", 30, 85, "GP", 12],
  ["Telehealth", 15, 0, "GP", 14],
  ["Mental health plan", 40, 0, "GP", 5],
  ["Skin check", 30, 120, "Skin specialist", 5],
  ["Physiotherapy", 45, 110, "Physiotherapist", 8],
  ["Psychology session", 50, 160, "Psychologist", 5],
  ["Vaccination", 10, 0, "Practice nurse", 11],
];
const weighted = SERVICES.flatMap((s) => Array.from({ length: s[4] }, () => s));
type Status = "completed" | "booked" | "checked in" | "no-show" | "cancelled";
const channels = ["Online booking", "Online booking", "Online booking", "Phone", "Phone", "Walk-in"] as const;

const appointments = days(60).flatMap((date, di) => {
  const weekday = new Date(date).getUTCDay();
  if (weekday === 0) return [];
  const n = Math.round((weekday === 6 ? 40 : 110) * r.around(1, 0.2));
  const isToday = di === 59;
  return Array.from({ length: n }, () => {
    const [service, minutes, fee, who] = r.pick(weighted);
    const pr = r.pick(practitioners.filter((p) => p[1] === who));
    const hour = r.int(8, weekday === 6 ? 11 : 17);
    const roll = r.rand();
    const status: Status = isToday ? (hour < 13 ? (roll < 0.08 ? "no-show" : "completed") : hour < 14 ? "checked in" : "booked") : roll < 0.065 ? "no-show" : roll < 0.12 ? "cancelled" : "completed";
    return { date, time: `${String(hour).padStart(2, "0")}:${r.pick(["00", "15", "30", "45"])}`, practitioner: pr[0], role: pr[1], service, minutes, fee: fee && r.rand() < 0.25 ? 0 : fee, status, waitMinutes: Math.max(0, Math.round(r.around(hour > 14 ? 19 : 11, 16))), channel: r.pick(channels), patient: `Patient ${r.int(1000, 9999)}` };
  });
});

const window = (d: number) => ({ now: appointments.filter((a) => a.date >= ago(d - 1) && a.date < ago(-1)), prev: appointments.filter((a) => a.date >= ago(2 * d - 1) && a.date < ago(d - 1)) });
const attended = (xs: typeof appointments) => xs.filter((a) => a.status === "completed" || a.status === "checked in");
const noShowRate = (xs: typeof appointments) => {
  const due = xs.filter((a) => a.status !== "cancelled" && a.status !== "booked");
  return due.length ? (due.filter((a) => a.status === "no-show").length / due.length) * 100 : 0;
};
// Open from 8 to 6 on weekdays: each practitioner has about 9 bookable hours a day.
const utilisation = (xs: typeof appointments, d: number, people: number = practitioners.length) => Math.min(100, (sum(attended(xs), (a) => a.minutes) / (people * d * (6 / 7) * 9 * 60)) * 100);

export const banksia: Industry = {
  id: "clinic",
  name: "Banksia Health",
  industry: "Health clinic",
  about: "Appointments, no-shows, waiting times and practitioner load at Banksia Health's practice.",
  tokens: {
    color: {
      action: { primary: { $type: "color", $value: "#0f766e", $description: "Primary actions, Banksia teal" } },
      accent: { default: { $type: "color", $value: "#2563eb", $description: "Links, focus" } },
      fg: { default: { $type: "color", $value: "#12312e", $description: "Body text" }, muted: { $type: "color", $value: "#5b7370", $description: "Secondary text" } },
      canvas: { default: { $type: "color", $value: "#ffffff", $description: "Page" }, subtle: { $type: "color", $value: "#f1f7f6", $description: "Wells" } },
      border: { default: { $type: "color", $value: "#d6e6e3", $description: "Borders" } },
      danger: { default: { $type: "color", $value: "#c2410c", $description: "Errors, no-shows" } },
      success: { default: { $type: "color", $value: "#15803d", $description: "Completed" } },
      attention: { default: { $type: "color", $value: "#b45309", $description: "Waiting, attention" } },
    },
    font: { family: { sans: { $type: "fontFamily", $value: "Nunito, system-ui, sans-serif" } }, size: { base: { $type: "dimension", $value: "15px" } } },
    radius: { md: { $type: "dimension", $value: "16px" } },
    space: { unit: { $type: "dimension", $value: "8px" } },
  },
  suggestions: ["Clinic overview for the last 30 days", "Today's schedule and who's running late", "Which practitioners are fully booked?", "No-shows by service"],
  tools: [
    {
      name: "clinic_kpis",
      description:
        "The practice's figures for a period, each with its change (percent) against the period before: appointments attended, no-show rate (percent), average wait (minutes), utilisation of practitioner time (percent), private fees billed (AUD). Returns { period, attended: { value, delta }, noShowRate: { value, delta }, avgWaitMinutes: { value, delta }, utilisation: { value, delta }, fees: { value, delta }, trend: [{ date, attended, noShows }] }.",
      input: { type: "object", properties: { days: daysInput(30, 30) } },
      async run(args) {
        const d = num(obj(args).days, 30, 30, 7);
        const { now, prev } = window(d);
        const trend = [...group(now, (a) => a.date)].map(([date, xs]) => ({ date, attended: attended(xs).length, noShows: xs.filter((a) => a.status === "no-show").length }));
        return {
          period: `last ${d} days`,
          attended: kpi(attended(now).length, attended(prev).length),
          noShowRate: kpi(noShowRate(now), noShowRate(prev), 1),
          avgWaitMinutes: kpi(avg(attended(now), (a) => a.waitMinutes), avg(attended(prev), (a) => a.waitMinutes), 1),
          utilisation: kpi(utilisation(now, d), utilisation(prev, d), 1),
          fees: kpi(sum(attended(now), (a) => a.fee), sum(attended(prev), (a) => a.fee)),
          trend,
        };
      },
    },
    {
      name: "by_service",
      description: "Appointments by service for a period: booked, attended, no-shows, no-show rate (percent) and private fees (AUD). Returns [{ service, booked, attended, noShows, noShowRate, fees }], most booked first.",
      input: { type: "object", properties: { days: daysInput(30, 30) } },
      async run(args) {
        const { now } = window(num(obj(args).days, 30, 30, 7));
        return [...group(now, (a) => a.service)]
          .map(([service, xs]) => ({ service, booked: xs.length, attended: attended(xs).length, noShows: xs.filter((a) => a.status === "no-show").length, noShowRate: round(noShowRate(xs), 1), fees: sum(attended(xs), (a) => a.fee) }))
          .sort((a, b) => b.booked - a.booked);
      },
    },
    {
      name: "practitioner_load",
      description: "Each practitioner for a period: role, appointments attended, utilisation of their time (percent), average patient wait (minutes) and no-shows. Returns [{ practitioner, role, attended, utilisation, avgWaitMinutes, noShows }], busiest first.",
      input: { type: "object", properties: { days: daysInput(30, 30) } },
      async run(args) {
        const d = num(obj(args).days, 30, 30, 7);
        const { now } = window(d);
        return practitioners
          .map(([practitioner, role]) => {
            const xs = now.filter((a) => a.practitioner === practitioner);
            return { practitioner, role, attended: attended(xs).length, utilisation: round(utilisation(xs, d, 1), 1), avgWaitMinutes: round(avg(attended(xs), (a) => a.waitMinutes), 1), noShows: xs.filter((a) => a.status === "no-show").length };
          })
          .sort((a, b) => b.utilisation - a.utilisation);
      },
    },
    {
      name: "todays_schedule",
      description: "Today's appointments in time order: time, practitioner, service, patient number, status (completed, checked in, booked, no-show) and wait so far (minutes). Returns [{ time, practitioner, service, patient, status, waitMinutes }].",
      input: { type: "object", properties: { practitioner: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 60 } } },
      async run(args) {
        const a = obj(args);
        return appointments
          .filter((x) => x.date === ago(0) && (!a.practitioner || x.practitioner.toLowerCase().includes(String(a.practitioner).toLowerCase())))
          .sort((x, y) => x.time.localeCompare(y.time))
          .slice(0, num(a.limit, 20, 60))
          .map(({ time, practitioner, service, patient, status, waitMinutes }) => ({ time, practitioner, service, patient, status, waitMinutes: status === "booked" ? 0 : waitMinutes }));
      },
    },
    {
      name: "wait_times",
      description: "Average and longest patient wait (minutes) by day for a period. Returns [{ date, avgWait, longestWait }], oldest first.",
      input: { type: "object", properties: { days: daysInput(30, 30) } },
      async run(args) {
        const { now } = window(num(obj(args).days, 30, 30, 7));
        return [...group(attended(now), (a) => a.date)].map(([date, xs]) => ({ date, avgWait: round(avg(xs, (a) => a.waitMinutes), 1), longestWait: Math.max(...xs.map((a) => a.waitMinutes)) }));
      },
    },
    {
      name: "booking_channels",
      description: "How appointments were booked in a period: online, phone or walk-in. Returns [{ channel, appointments }].",
      input: { type: "object", properties: { days: daysInput(30, 30) } },
      async run(args) {
        const { now } = window(num(obj(args).days, 30, 30, 7));
        return [...group(now, (a) => a.channel)].map(([channel, xs]) => ({ channel, appointments: xs.length })).sort((a, b) => b.appointments - a.appointments);
      },
    },
  ],
};
