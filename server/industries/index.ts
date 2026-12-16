/** The demo companies, one per industry. Same design-system components, each with its own Brand Kit, data and tools. */
import { readFileSync } from "node:fs";
import { northwindTools } from "../tools.ts";
import { banksia } from "./clinic.ts";
import { ledgerly } from "./finance.ts";
import { haulwise } from "./logistics.ts";
import { lumen } from "./saas.ts";
import type { Industry } from "./shared.ts";

const config = JSON.parse(readFileSync(new URL("../../brandrail.config.json", import.meta.url), "utf8"));

export const northwind: Industry = {
  id: "retail",
  name: "Northwind",
  industry: "Retail",
  about: "Orders, sales, products and customers from Northwind's coffee and homeware shop, last 60 days.",
  tokens: config.tokens,
  suggestions: ["Shop overview for the last 30 days", "Sales by category this month", "Top customers and what they buy", "Which products are running low?"],
  tools: northwindTools,
};

export const INDUSTRIES: Industry[] = [northwind, lumen, haulwise, banksia, ledgerly];
export type { Industry };
