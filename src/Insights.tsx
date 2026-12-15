/**
 * Northwind's Insights page: ask a question about the shop and Canvas builds the answer from Northwind's design system
 * (the kit, styled with Northwind's Brand Kit). Pinned pages stay in this browser.
 */
import { useEffect, useState } from "react";
import { Canvas, type PinDetail } from "@brandrail/canvas/react";
import type { UiCatalog, UiSpec } from "@brandrail/engine";

const SUGGESTIONS = ["Shop overview for the last 30 days", "Sales by category this month", "Top customers and what they buy", "Which products are running low?"];
const STORE = "northwind.pins";

type Pin = { id: string; title: string; spec: UiSpec };
const loadPins = (): Pin[] => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]") as Pin[];
  } catch {
    return [];
  }
};

export function Insights() {
  const [info, setInfo] = useState<{ catalog: UiCatalog; css: string; model: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pins, setPins] = useState<Pin[]>(loadPins);
  const [open, setOpen] = useState<Pin | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/catalog").then((r) => r.json()), import("@brandrail/kit/elements")])
      .then(([d]) => setInfo(d))
      .catch(() => setError("Canvas didn't load. Check the terminal running npm run dev."));
  }, []);

  const onPin = (d: PinDetail) => {
    const pin = { id: crypto.randomUUID(), title: d.title, spec: d.spec };
    const next = [pin, ...pins].slice(0, 20);
    setPins(next);
    localStorage.setItem(STORE, JSON.stringify(next));
  };

  return (
    <div className="nw">
      <header className="nw-header">
        <span className="nw-logo">Northwind</span>
        <nav className="nw-nav">
          <a href="#" aria-current="page">Insights</a>
        </nav>
        <span className="nw-model">{info ? (info.model ? `Model: ${info.model}` : "No model: add ANTHROPIC_API_KEY to .env") : ""}</span>
      </header>
      <div className="nw-body">
        <aside className="nw-side">
          <h2>Pinned</h2>
          {pins.length ? (
            <ul>
              {pins.map((p) => (
                <li key={p.id}>
                  <a href="#" aria-current={open?.id === p.id ? "page" : undefined} onClick={(e) => (e.preventDefault(), setOpen(p))}>{p.title}</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nw-muted">Nothing pinned yet.</p>
          )}
          {open && <a href="#" className="nw-new" onClick={(e) => (e.preventDefault(), setOpen(null))}>+ New question</a>}
        </aside>
        <main className="nw-main">
          <h1>{open ? open.title : "Ask about the shop"}</h1>
          {!open && <p className="nw-muted">Orders, sales, products and customers from the last 60 days. Every page is built only from Northwind's design system.</p>}
          {error && <p className="nw-error">{error}</p>}
          {info && (
            <>
              <style>{info.css}</style>
              <div id="nw-canvas">
                {open ? <Canvas key={open.id} endpoint="/api/canvas" catalog={info.catalog} spec={open.spec} /> : <Canvas key="new" endpoint="/api/canvas" catalog={info.catalog} suggestions={SUGGESTIONS} onPin={onPin} />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
