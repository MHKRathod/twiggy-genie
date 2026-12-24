import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

function App() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
      <section className="mx-auto max-w-3xl rounded-3xl border border-slate-800 bg-slate-900 p-10 shadow-2xl">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-orange-300">Twiggy Genie</p>
        <h1 className="text-4xl font-bold tracking-tight">Safe food ordering over MCP</h1>
        <p className="mt-4 max-w-2xl text-slate-300">
          The Phase 2 foundation is online. The deterministic Commerce API and safety engine are the source of truth for the future Genie
          experience.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {["Profile isolation", "Allergen guardrails", "Cart previews"].map((item) => (
            <div key={item} className="rounded-2xl border border-slate-700 bg-slate-800/70 p-4 text-sm text-slate-200">
              {item}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
