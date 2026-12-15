/** Northwind's sample shop data: invented, generated the same way on every start, dated relative to today. */

export type OrderStatus = "paid" | "shipped" | "delivered" | "refunded" | "cancelled";
export interface Product { sku: string; name: string; category: string; price: number; stock: number }
export interface Customer { id: string; name: string; city: string; segment: "retail" | "cafe" | "wholesale" }
export interface Order { id: string; date: string; customerId: string; status: OrderStatus; items: Array<{ sku: string; qty: number }>; total: number }

// Small seeded generator so the numbers don't change between restarts.
let seed = 20261215;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

export const products: Product[] = [
  ["NW-101", "House Blend Beans 1 kg", "Coffee", 42],
  ["NW-102", "Single Origin Ethiopia 500 g", "Coffee", 28],
  ["NW-103", "Decaf Swiss Water 500 g", "Coffee", 26],
  ["NW-104", "Cold Brew Concentrate 1 L", "Coffee", 19],
  ["NW-201", "English Breakfast Tea 100 bags", "Tea", 14],
  ["NW-202", "Sencha Green Tea 200 g", "Tea", 22],
  ["NW-203", "Chai Spice Blend 250 g", "Tea", 18],
  ["NW-301", "Stoneware Mug", "Homeware", 24],
  ["NW-302", "Pour-over Kettle", "Homeware", 89],
  ["NW-303", "Glass Cold Brew Jug", "Homeware", 49],
  ["NW-304", "Burr Grinder", "Homeware", 179],
  ["NW-401", "Almond Biscotti 200 g", "Pantry", 9],
  ["NW-402", "Dark Chocolate 70% 100 g", "Pantry", 7],
  ["NW-403", "Raw Honey 500 g", "Pantry", 16],
  ["NW-404", "Oat Milk 1 L (6 pack)", "Pantry", 21],
].map(([sku, name, category, price]) => ({ sku, name, category, price, stock: Math.floor(rand() * rand() * 120) }) as Product);

const cities = ["Perth", "Fremantle", "Melbourne", "Sydney", "Brisbane", "Adelaide", "Hobart", "Darwin"] as const;
const names = ["Harbour Cafe", "Kings Park Kiosk", "Lena Marsh", "Bayside Roasters", "Tom Okafor", "Corner Pantry", "Priya Nair", "The Daily Grind", "Sam Whitlock", "Banksia Bakery", "Mia Chen", "Southside Deli", "Noah Pearce", "Swan River Co-op", "Ava Russo"];
export const customers: Customer[] = names.map((name, i) => ({
  id: `C${String(i + 1).padStart(3, "0")}`,
  name,
  city: pick(cities),
  segment: /Cafe|Kiosk|Roasters|Grind|Bakery/.test(name) ? "cafe" : /Pantry|Deli|Co-op/.test(name) ? "wholesale" : "retail",
}));

const statuses: OrderStatus[] = ["delivered", "delivered", "delivered", "shipped", "shipped", "paid", "paid", "refunded", "cancelled"];
const day = 86_400_000;
const today = new Date(new Date().toISOString().slice(0, 10)).getTime();
export const orders: Order[] = Array.from({ length: 160 }, (_, i) => {
  const ago = Math.floor(rand() * 60);
  const items = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({ sku: pick(products).sku, qty: 1 + Math.floor(rand() * 4) }));
  const total = items.reduce((s, it) => s + it.qty * products.find((p) => p.sku === it.sku)!.price, 0);
  // Recent orders haven't been delivered yet.
  const status = ago < 3 ? pick(["paid", "shipped"] as const) : pick(statuses);
  return { id: `NW-${1000 + i}`, date: new Date(today - ago * day).toISOString().slice(0, 10), customerId: pick(customers).id, status, items, total };
}).sort((a, b) => b.date.localeCompare(a.date));

export const since = (days: number) => new Date(today - days * day).toISOString().slice(0, 10);
