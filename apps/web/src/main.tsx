import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type ChatMessage = { role: "user" | "assistant"; content: string };
type Activity = { tool: string; status: "running" | "done" | "failed" };

const api = async (path: string, body: unknown) => {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error?.message ?? "Request failed");
  return value;
};

function AuthPanel({ onToken }: { onToken: (token: string) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [error, setError] = useState("");
  const submit = async () => {
    try {
      setError("");
      const value = await api(
        `/api/auth/${mode}`,
        mode === "signup" ? { email, password, profile: { city, diet, allergens: [] } } : { email, password },
      );
      onToken(value.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    }
  };
  return (
    <section className="mx-auto mt-16 max-w-md rounded-3xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-300">Twiggy Genie</p>
      <h1 className="mt-3 text-3xl font-bold">Safe food ordering, in chat.</h1>
      <p className="mt-3 text-sm text-slate-400">Genie uses authenticated MCP tools for every catalogue and order operation.</p>
      <div className="mt-6 flex gap-2">
        {(["signup", "login"] as const).map((item) => (
          <button
            key={item}
            onClick={() => setMode(item)}
            className={`rounded-full px-4 py-2 text-sm ${mode === item ? "bg-orange-400 text-slate-950" : "bg-slate-800 text-slate-300"}`}
          >
            {item === "signup" ? "Create account" : "Log in"}
          </button>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        <input className="field" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <input
          className="field"
          type="password"
          placeholder="Password (8+ characters)"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {mode === "signup" && (
          <div className="grid grid-cols-2 gap-3">
            <select className="field" value={city} onChange={(event) => setCity(event.target.value)}>
              {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select className="field" value={diet} onChange={(event) => setDiet(event.target.value)}>
              {["veg", "jain", "eggetarian", "nonveg"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        )}
        <button className="primary w-full" onClick={submit}>
          {mode === "signup" ? "Start ordering" : "Continue"}
        </button>
        {error && <p className="text-sm text-rose-300">{error}</p>}
      </div>
    </section>
  );
}

function Chat({ token }: { token: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "Hi! Tell me what you would like to eat, your city, diet, allergens, budget, or ETA preference." },
  ]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [busy, setBusy] = useState(false);

  const send = async (text = input) => {
    if (!text.trim() || busy) return;
    setInput("");
    setBusy(true);
    setMessages((current) => [...current, { role: "user", content: text }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ conversationId, message: text }),
      });
      if (!response.ok || !response.body) throw new Error("Chat request failed");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const raw of events) {
          const type = raw.match(/^event: (.+)$/m)?.[1];
          const data = raw.match(/^data: (.+)$/m)?.[1];
          if (!data) continue;
          const value = JSON.parse(data);
          if (type === "tool_started") setActivities((current) => [...current, { tool: value.tool, status: "running" }]);
          if (type === "tool_result")
            setActivities((current) => {
              let runningIndex = -1;
              for (let index = current.length - 1; index >= 0; index -= 1) {
                if (current[index].tool === value.tool && current[index].status === "running") {
                  runningIndex = index;
                  break;
                }
              }
              return current.map((item, index) => (index === runningIndex ? { ...item, status: "done" } : item));
            });
          if (type === "assistant_message") setMessages((current) => [...current, { role: "assistant", content: value.content }]);
          if (type === "error") setMessages((current) => [...current, { role: "assistant", content: value.message }]);
          if (type === "done") setConversationId(value.conversationId);
        }
      }
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", content: error instanceof Error ? error.message : "Chat failed" }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 lg:px-8">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-300">Twiggy Genie</p>
          <h1 className="mt-2 text-2xl font-bold">Your safe food companion</h1>
        </div>
        <span className="rounded-full border border-emerald-700/50 bg-emerald-950/40 px-3 py-1 text-xs text-emerald-300">
          Authenticated
        </span>
      </header>
      <div className="mt-6 grid flex-1 gap-6 lg:grid-cols-[1fr_280px]">
        <section className="flex min-h-[620px] flex-col rounded-3xl border border-slate-800 bg-slate-900/80 p-4 shadow-xl">
          <div className="flex-1 space-y-4 overflow-y-auto p-2">
            {messages.map((message, index) => (
              <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.role === "user" ? "bg-orange-400 text-slate-950" : "bg-slate-800 text-slate-200"}`}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {busy && <p className="text-sm text-slate-500">Genie is checking the authenticated tools…</p>}
          </div>
          <div className="mt-4 flex gap-2">
            <input
              className="field flex-1"
              placeholder="Try: Find Jain food in Bengaluru under 500"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void send();
              }}
            />
            <button className="primary" disabled={busy} onClick={() => void send()}>
              Send
            </button>
          </div>
          <button className="mt-2 text-left text-xs text-orange-300" onClick={() => void send("Yes, confirm")}>
            Confirm the pending order
          </button>
        </section>
        <aside className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="font-semibold">Tool activity</h2>
          <p className="mt-2 text-xs text-slate-400">
            Only safe, readable events are shown. Hidden model reasoning and credentials are never exposed.
          </p>
          <div className="mt-5 space-y-2">
            {activities.length === 0 ? (
              <p className="text-sm text-slate-500">No tools called yet.</p>
            ) : (
              activities.map((item, index) => (
                <div key={`${item.tool}-${index}`} className="flex items-center justify-between rounded-xl bg-slate-800 px-3 py-2 text-xs">
                  <span>{item.tool}</span>
                  <span className={item.status === "done" ? "text-emerald-300" : "text-orange-300"}>{item.status}</span>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}

function App() {
  const [token, setToken] = useState<string>();
  return token ? <Chat token={token} /> : <AuthPanel onToken={setToken} />;
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
