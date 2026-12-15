import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./brandrail.tokens.css";
import "./app.css";
import { Insights } from "./Insights.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Insights />
  </StrictMode>,
);
