/**
 * The Insights page: ask a question and Canvas builds the answer from the design system, styled with the company's
 * Brand Kit. One demo company per industry (the switcher), each with its own data. Pinned pages stay in this browser.
 */
import { useEffect, useState } from "react";
import { Canvas, type PinDetail } from "@brandrail/canvas/react";
import type { UiCatalog, UiSpec } from "@brandrail/engine";

type Company = { id: string; name: string; industry: string; about: string; suggestions: string[] };
const store = (id: string) => `northwind.pins.${id}`;
const fromHash = () => location.hash.slice(1) || "retail";

type Pin = { id: string; title: string; spec: UiSpec };
const loadPins = (id: string): Pin[] => {
  try {
    return JSON.parse(localStorage.getItem(store(id)) ?? "[]") as Pin[];
  } catch {
    return [];
  }
};

export function Insights() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [id, setId] = useState(fromHash);
  const [info, setInfo] = useState<{ catalog: UiCatalog; css: string; model: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pins, setPins] = useState<Pin[]>(() => loadPins(fromHash()));
  const [open, setOpen] = useState<Pin | null>(null);
  const company = companies.find((c) => c.id === id);

  useEffect(() => {
    Promise.all([fetch("/api/industries").then((r) => r.json()), import("@brandrail/kit/elements")])
      .then(([list]) => setCompanies(list))
      .catch(() => setError("Canvas didn't load. Check the terminal running npm run dev."));
    const onHash = () => setId(fromHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    let live = true;
    setOpen(null);
    setPins(loadPins(id));
    fetch(`/api/catalog?industry=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((d) => live && setInfo(d))
      .catch(() => live && setError("Canvas didn't load. Check the terminal running npm run dev."));
    return () => {
      live = false;
    };
  }, [id]);

  const onPin = (d: PinDetail) => {
    const pin = { id: crypto.randomUUID(), title: d.title, spec: d.spec };
    const next = [pin, ...pins].slice(0, 20);
    setPins(next);
    localStorage.setItem(store(id), JSON.stringify(next));
  };
  const endpoint = `/api/canvas?industry=${encodeURIComponent(id)}`;

  return (
    <div className="nw" data-industry={id}>
      {info && <style>{info.css}</style>}
      <header className="nw-header">
        <span className="nw-logo">{company?.name ?? ""}</span>
        <nav className="nw-switch" aria-label="Demo company">
          {companies.map((c) => (
            <a key={c.id} href={`#${c.id}`} aria-current={c.id === id ? "true" : undefined}>
              {c.industry}
            </a>
          ))}
        </nav>
        <span className="nw-model">{info ? (info.model ? `Model: ${info.model}` : "No model: pages from the data only (add ANTHROPIC_API_KEY to .env for AI)") : ""}</span>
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
          <h1>{open ? open.title : `Ask about ${company?.name ?? "the business"}`}</h1>
          {!open && company && <p className="nw-muted">{company.about} Every page is built only from the design system, in {company.name}'s Brand Kit.</p>}
          {error && <p className="nw-error">{error}</p>}
          {info && company && (
            <div id="nw-canvas">
              {open ? (
                <Canvas key={`${id}:${open.id}`} endpoint={endpoint} catalog={info.catalog} spec={open.spec} />
              ) : (
                <Canvas key={`${id}:new`} endpoint={endpoint} catalog={info.catalog} suggestions={company.suggestions} onPin={onPin} />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
