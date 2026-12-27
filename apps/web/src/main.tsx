import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type User = { email: string; address?: string; city: string; diet: string; allergens: string[]; budget?: number };
type Dish = { id: string; name: string; price: number; rating: number; allergens: string[]; veg_type: string; prep_minutes: number };
type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  is_open: boolean;
  open_hours: string;
};
type SearchResult = { restaurant: Restaurant; matchingDishes: Dish[]; estimatedEtaMinutes?: number };
type Cart = {
  items: Array<{ dishId: string; name: string; quantity: number; unitPrice: number; price: number; allergens: string[] }>;
  total: number;
  budget?: number;
  estimatedEtaMinutes?: number;
};
type Order = {
  id: string;
  restaurantId: string;
  items: Cart["items"];
  total: number;
  etaMinutes: number;
  status: string;
  address?: string;
  createdAt: string;
  cancelledAt?: string;
};
type ChatMessage = { role: "user" | "assistant"; content: string };
type PersistedConversation = { id: string; messages: ChatMessage[]; updatedAt: string };
type Activity = { id: string; tool: string; status: "running" | "done" | "failed" };
type Tab = "genie" | "discover" | "cart" | "orders" | "profile";
type TimeSuggestion = { timeOfDay: string; reason: string; results: Array<{ dish: Dish; restaurant: Restaurant }> };
const formatInr = (value: number | undefined) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value ?? 0);
const escapeXml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character] ?? character,
  );
const imageSeed = (value: string) => [...value].reduce((total, character) => (total * 31 + character.charCodeAt(0)) >>> 0, 7);
const representativeImage = (title: string, subtitle: string, seedValue: string, kind: "restaurant" | "dish") => {
  const seed = imageSeed(seedValue);
  const hue = seed % 360;
  const accent = (hue + 42) % 360;
  const safeTitle = escapeXml(title.slice(0, 26));
  const safeSubtitle = escapeXml(subtitle.slice(0, 30));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320" role="img"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="hsl(${hue} 58% 34%)"/><stop offset="1" stop-color="hsl(${accent} 66% 52%)"/></linearGradient></defs><rect width="640" height="320" fill="url(#g)"/><circle cx="${80 + (seed % 480)}" cy="${90 + (seed % 130)}" r="${28 + (seed % 32)}" fill="#ffffff20"/><circle cx="125" cy="255" r="155" fill="#00000018"/><path d="M210 210c0-58 48-105 108-105s108 47 108 105" fill="#fff4" stroke="#fff9" stroke-width="8"/><ellipse cx="318" cy="214" rx="125" ry="28" fill="#fff8"/><text x="32" y="52" fill="#fff" font-family="sans-serif" font-size="22" font-weight="700">Representative ${kind} image</text><text x="32" y="260" fill="#fff" font-family="sans-serif" font-size="28" font-weight="800">${safeTitle}</text><text x="32" y="290" fill="#fff" font-family="sans-serif" font-size="18">${safeSubtitle}</text><text x="610" y="306" text-anchor="end" fill="#fff6" font-family="sans-serif" font-size="10">${escapeXml(seedValue)}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};
const restaurantImage = (restaurant: Restaurant) => representativeImage(restaurant.cuisine, restaurant.name, restaurant.id, "restaurant");
const dishImage = (dish: Dish) =>
  representativeImage(dish.name, dish.veg_type === "nonveg" ? "non-vegetarian menu item" : `${dish.veg_type} menu item`, dish.id, "dish");
type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechConstructor = new () => BrowserSpeechRecognition;

const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
const diets = ["veg", "jain", "eggetarian", "nonveg"];
const allergens = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"];
const label = (value: string) => value.split("_").join(" ");
const api = async <T,>(path: string, token: string | undefined, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
  });
  const value = (await response.json().catch(() => ({}))) as { error?: { message?: string } } & T;
  if (!response.ok) throw new Error(value.error?.message ?? "Something went wrong. Please try again.");
  return value;
};

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">✦</span>
      <span>
        Twiggy <b>Genie</b>
      </span>
    </div>
  );
}

function AuthScreen({ onToken }: { onToken: (token: string) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [form, setForm] = useState({ email: "", password: "", city: "Bengaluru", diet: "veg", address: "", budget: "" });
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [error, setError] = useState("");
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async () => {
    try {
      setError("");
      const body =
        mode === "signup"
          ? {
              email: form.email,
              password: form.password,
              profile: {
                city: form.city,
                diet: form.diet,
                address: form.address || undefined,
                budget: form.budget ? Number(form.budget) : undefined,
                allergens: selectedAllergens,
              },
            }
          : { email: form.email, password: form.password };
      const value = await api<{ token: string }>(`/api/auth/${mode}`, undefined, { method: "POST", body: JSON.stringify(body) });
      onToken(value.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    }
  };
  return (
    <div className="auth-page">
      <div className="auth-art">
        <div className="orb orb-one" />
        <div className="orb orb-two" />
        <Brand />
        <div className="auth-hero">
          <p className="eyebrow">Your table, thoughtfully found</p>
          <h1>
            Good food.
            <br />
            <em>Better choices.</em>
          </h1>
          <p>Genie makes every order feel personal, safe and delightfully simple.</p>
          <div className="trust-row">
            <span>◉ Real restaurants</span>
            <span>◉ Safety-first</span>
          </div>
        </div>
      </div>
      <section className="auth-card">
        <Brand />
        <div className="auth-tabs">
          <button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>
            Create account
          </button>
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>
            Log in
          </button>
        </div>
        <h2>{mode === "signup" ? "Make yourself at home" : "Welcome back"}</h2>
        <p className="muted">
          {mode === "signup" ? "Set your food preferences once. Genie remembers safely." : "Continue your food journey with Genie."}
        </p>
        <div className="form-stack">
          <label>
            Email
            <input
              aria-label="Email"
              type="email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              aria-label="Password"
              type="password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              placeholder="8+ characters"
            />
          </label>
          {mode === "signup" && (
            <>
              <div className="form-grid">
                <label>
                  City
                  <select value={form.city} onChange={(e) => update("city", e.target.value)}>
                    {cities.map((city) => (
                      <option key={city}>{city}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Diet
                  <select value={form.diet} onChange={(e) => update("diet", e.target.value)}>
                    {diets.map((diet) => (
                      <option key={diet}>{diet}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Delivery address
                <input value={form.address} onChange={(e) => update("address", e.target.value)} placeholder="Area or landmark" />
              </label>
              <label>
                Default budget <span className="label-hint">optional · INR</span>
                <input inputMode="numeric" value={form.budget} onChange={(e) => update("budget", e.target.value)} placeholder="e.g. 500" />
              </label>
              <div>
                <span className="field-label">Avoid these allergens</span>
                <ChipSelector selected={selectedAllergens} setSelected={setSelectedAllergens} />
              </div>
            </>
          )}
        </div>
        <button className="button button-primary button-wide auth-submit" onClick={() => void submit()}>
          {mode === "signup" ? "Create my Genie" : "Continue"}
          <span>→</span>
        </button>
        {error && <p className="error-text">{error}</p>}
        <p className="fine-print">Your profile is used only to personalize safe recommendations.</p>
      </section>
    </div>
  );
}

function ChipSelector({ selected, setSelected }: { selected: string[]; setSelected: (values: string[]) => void }) {
  return (
    <div className="chip-wrap">
      {allergens.map((item) => (
        <button
          type="button"
          className={`chip ${selected.includes(item) ? "selected" : ""}`}
          key={item}
          onClick={() => setSelected(selected.includes(item) ? selected.filter((x) => x !== item) : [...selected, item])}
        >
          {item.replace("_", " ")}
        </button>
      ))}
    </div>
  );
}
function ToolRail({ activities }: { activities: Activity[] }) {
  return (
    <aside className="tool-rail">
      <div className="rail-heading">
        <span className="status-dot" />
        Live activity
      </div>
      <p className="muted small">Genie uses authenticated commerce tools. No hidden reasoning is shown.</p>
      {activities.length === 0 ? (
        <div className="empty-rail">
          <span>⌁</span>
          <p>Tool activity will appear here as Genie works.</p>
        </div>
      ) : (
        <div className="activity-list">
          {activities.slice(-8).map((activity) => (
            <div className="activity-item" key={activity.id}>
              <span className={`activity-icon ${activity.status}`}>
                {activity.status === "done" ? "✓" : activity.status === "failed" ? "!" : "·"}
              </span>
              <div>
                <b>{label(activity.tool)}</b>
                <small>{activity.status === "running" ? "Working…" : activity.status}</small>
              </div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}

function ChatView({ token, onRefresh, onOrderPlaced }: { token: string; onRefresh: () => void; onOrderPlaced: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "Hi, I’m Genie. Tell me what you’re craving, and I’ll find something safe and delicious." },
  ]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string>();
  const [suggestion, setSuggestion] = useState<TimeSuggestion>();
  const [speechLanguage, setSpeechLanguage] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [speakReplies, setSpeakReplies] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | undefined>(undefined);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    void api<{ conversation: PersistedConversation | null }>("/api/conversations/latest", token)
      .then(({ conversation }) => {
        if (!active || !conversation || conversation.messages.length === 0) return;
        setConversationId(conversation.id);
        setMessages(conversation.messages.map(({ role, content }) => ({ role, content })));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [token]);
  const speak = (content: string) => {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = speechLanguage;
    window.speechSynthesis.speak(utterance);
  };
  const stopListening = () => {
    recognitionRef.current?.abort();
    recognitionRef.current = undefined;
    setIsListening(false);
  };
  const startListening = () => {
    setVoiceError("");
    const speechWindow = window as Window & { SpeechRecognition?: SpeechConstructor; webkitSpeechRecognition?: SpeechConstructor };
    const Constructor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Constructor) {
      setVoiceError("Speech recognition is not supported in this browser. You can keep using text chat.");
      return;
    }
    stopListening();
    const recognition = new Constructor();
    recognition.lang = speechLanguage;
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) setInput((current) => (current ? `${current} ${transcript}` : transcript));
    };
    recognition.onerror = (event) => {
      setVoiceError(
        event.error === "not-allowed"
          ? "Microphone permission was denied. You can keep using text chat."
          : "I could not hear that. Please try again.",
      );
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setVoiceError("Microphone is unavailable right now. You can keep using text chat.");
      setIsListening(false);
    }
  };
  useEffect(() => {
    void api<TimeSuggestion>(
      `/api/suggestions?timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata")}`,
      token,
    )
      .then(setSuggestion)
      .catch(() => undefined);
    return () => {
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, [token]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activities]);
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
      if (!response.ok || !response.body) throw new Error("Chat connection failed");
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
          const value = JSON.parse(data) as Record<string, string>;
          if (type === "tool_started")
            setActivities((current) => [...current, { id: crypto.randomUUID(), tool: value.tool, status: "running" }]);
          if (type === "tool_result")
            setActivities((current) => {
              const copy = [...current];
              let index = -1;
              for (let i = copy.length - 1; i >= 0; i -= 1)
                if (copy[i].tool === value.tool && copy[i].status === "running") {
                  index = i;
                  break;
                }
              if (index >= 0) copy[index] = { ...copy[index], status: "done" };
              return copy;
            });
          if (type === "assistant_message") {
            setMessages((current) => [...current, { role: "assistant", content: value.content }]);
            speak(value.content);
          }
          if (type === "error") {
            setActivities((current) => current.map((item) => (item.status === "running" ? { ...item, status: "failed" } : item)));
            setMessages((current) => {
              const last = current.at(-1);
              return last?.role === "assistant" && last.content === value.message
                ? current
                : [...current, { role: "assistant", content: value.message }];
            });
          }
          if (type === "done") setConversationId(value.conversationId);
        }
      }
    } catch (err) {
      setMessages((current) => [
        ...current,
        { role: "assistant", content: err instanceof Error ? err.message : "The connection was interrupted. Try again." },
      ]);
    } finally {
      setBusy(false);
      onRefresh();
    }
  };
  const prompts = ["Find Jain food in Bengaluru under ₹500", "Something spicy, no dairy", "Show me my recent order"];
  return (
    <div className="chat-layout">
      <section className="chat-panel">
        <div className="chat-topline">
          <div>
            <p className="eyebrow">Your personal food companion</p>
            <h1>What are you in the mood for?</h1>
          </div>
          <button
            className="icon-button"
            title="Start a new chat"
            aria-label="Start a new chat"
            onClick={() => {
              setConversationId(undefined);
              setMessages([{ role: "assistant", content: "Fresh start. What would you like to eat today?" }]);
              setActivities([]);
            }}
          >
            ＋
          </button>
        </div>
        <div className="suggestion-row">
          {prompts.map((prompt) => (
            <button key={prompt} onClick={() => void send(prompt)}>
              {prompt}
              <span>↗</span>
            </button>
          ))}
        </div>
        {suggestion && suggestion.results.length > 0 && (
          <div className="time-suggestion" aria-label={`${suggestion.timeOfDay} suggestions`}>
            <div>
              <b>Good for {suggestion.timeOfDay}</b>
              <span>{suggestion.reason}</span>
            </div>
            <div className="time-suggestion-items">
              {suggestion.results.slice(0, 3).map((item) => (
                <button key={item.dish.id} onClick={() => void send(`Tell me about ${item.dish.name}`)}>
                  {item.dish.name} · ₹{item.dish.price}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="messages" aria-live="polite">
          {messages.map((message, index) => (
            <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
              <div className={`avatar ${message.role}`}>{message.role === "assistant" ? "✦" : "You"}</div>
              <div className={`message-bubble ${message.role}`}>{message.content}</div>
            </div>
          ))}
          {busy && (
            <div className="message-row assistant">
              <div className="avatar assistant">✦</div>
              <div className="message-bubble assistant typing">
                <i />
                <i />
                <i /> Genie is checking
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
        <div className="composer">
          <button
            className={`voice-button ${isListening ? "active" : ""}`}
            type="button"
            aria-label={isListening ? "Stop listening" : "Use voice input"}
            title={isListening ? "Stop listening" : "Use voice input"}
            onClick={isListening ? stopListening : startListening}
            disabled={busy}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="control-icon">
              {isListening ? (
                <path d="M6 6h12v12H6z" />
              ) : (
                <>
                  <rect x="8" y="3" width="8" height="12" rx="4" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
                </>
              )}
            </svg>
          </button>
          <input
            aria-label="Message Genie"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void send();
            }}
            placeholder="Ask Genie anything about your next meal…"
            disabled={busy}
          />
          <select
            className="voice-language"
            aria-label="Voice language"
            value={speechLanguage}
            onChange={(e) => setSpeechLanguage(e.target.value)}
          >
            <option value="en-IN">English</option>
            <option value="hi-IN">हिन्दी</option>
          </select>
          <button className="send-button" aria-label="Send message" disabled={busy} onClick={() => void send()}>
            ↑
          </button>
        </div>
        <div className="voice-controls">
          <label>
            <input type="checkbox" checked={speakReplies} onChange={(e) => setSpeakReplies(e.target.checked)} />
            <svg viewBox="0 0 24 24" aria-hidden="true" className="control-icon">
              <path d="M4 9v6h4l5 4V5L8 9H4z" />
              <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
            </svg>
            Read replies aloud
          </label>
          {speakReplies && (
            <button type="button" onClick={() => window.speechSynthesis?.cancel()}>
              Stop speaking
            </button>
          )}
          {voiceError && <span className="error-text">{voiceError}</span>}
        </div>
        <p className="composer-note">Genie checks diet, allergens, budget and availability before every action.</p>
      </section>
      <ToolRail activities={activities} />
    </div>
  );
}

function DiscoverView({ token, user, onCartChange }: { token: string; user: User; onCartChange: () => void }) {
  const [city, setCity] = useState(user.city);
  const [diet, setDiet] = useState(user.diet);
  const [budget, setBudget] = useState(user.budget ? String(user.budget) : "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recommendation, setRecommendation] = useState<{ reason: string }>();
  const [error, setError] = useState("");
  const [cart, setCart] = useState<Cart>();
  const [replacement, setReplacement] = useState<{ dishId: string; name: string }>();
  const refreshDiscoverCart = async () => {
    const value = await api<{ cart: Cart }>("/api/cart", token);
    setCart(value.cart);
  };
  const search = async () => {
    try {
      setError("");
      const query = new URLSearchParams({ city, diet, maxPrice: budget });
      const value = await api<{ results: SearchResult[] }>(`/api/restaurants/search?${query}`, token);
      setResults(value.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    }
  };
  useEffect(() => {
    void api<{ reason: string }>("/api/recommendations", token)
      .then(setRecommendation)
      .catch(() => undefined);
    void refreshDiscoverCart().catch(() => undefined);
    void search();
  }, [user.city, user.diet, user.budget]);
  const mutateQuantity = async (dishId: string, quantity: number) => {
    try {
      if (quantity <= 0) await api(`/api/cart/items/${dishId}`, token, { method: "DELETE" });
      else if (cart?.items.some((item) => item.dishId === dishId))
        await api(`/api/cart/items/${dishId}`, token, { method: "PATCH", body: JSON.stringify({ quantity }) });
      else
        await api("/api/cart/items", token, {
          method: "POST",
          body: JSON.stringify({ dishId, quantity, budget: budget ? Number(budget) : undefined }),
        });
      await refreshDiscoverCart();
      onCartChange();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update cart";
      const dish = results.flatMap((result) => result.matchingDishes).find((item) => item.id === dishId);
      if (message.includes("one restaurant") && dish) setReplacement({ dishId, name: dish.name });
      else setError(message);
    }
  };
  return (
    <div className="content-view">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Discover</p>
          <h1>Find your next favourite</h1>
          <p className="muted">Real menus, filtered by your safety profile.</p>
        </div>
        <div className="search-controls">
          <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Search city">
            {cities.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select value={diet} onChange={(e) => setDiet(e.target.value)} aria-label="Diet">
            {diets.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <input value={budget} onChange={(e) => setBudget(e.target.value)} aria-label="Budget" placeholder="Budget" />
          <button className="button button-primary" onClick={() => void search()}>
            Search
          </button>
        </div>
      </div>
      {recommendation && (
        <section className="recommendation-banner">
          <div className="sparkle">✦</div>
          <div>
            <b>Picked for you</b>
            <p>{recommendation.reason}</p>
          </div>
        </section>
      )}
      {error && <p className="error-text">{error}</p>}
      {replacement && (
        <div className="confirm-banner" role="alertdialog" aria-label="Replace cart confirmation">
          <p>Your cart contains dishes from another restaurant. Replace it with {replacement.name} and continue?</p>
          <button
            className="button button-primary"
            onClick={() => {
              void api("/api/cart/items", token, {
                method: "POST",
                body: JSON.stringify({
                  dishId: replacement.dishId,
                  quantity: 1,
                  replaceCart: true,
                  budget: budget ? Number(budget) : undefined,
                }),
              })
                .then(async () => {
                  setReplacement(undefined);
                  await refreshDiscoverCart();
                  onCartChange();
                })
                .catch((err) => setError(err instanceof Error ? err.message : "Could not replace cart"));
            }}
          >
            Replace cart and add
          </button>
          <button className="button button-ghost" onClick={() => setReplacement(undefined)}>
            Keep current cart
          </button>
        </div>
      )}
      <div className="restaurant-grid">
        {results.map((result) => (
          <article className="restaurant-card" key={result.restaurant.id}>
            <div className="restaurant-art">
              <img
                src={restaurantImage(result.restaurant)}
                alt={`Representative ${result.restaurant.cuisine} image for ${result.restaurant.name}`}
                loading="lazy"
                decoding="async"
              />
              <small>{result.restaurant.rating.toFixed(1)} ★</small>
            </div>
            <div className="card-body">
              <div className="card-title">
                <div>
                  <h3>{result.restaurant.name}</h3>
                  <p>
                    {result.restaurant.cuisine} · {result.restaurant.city}
                  </p>
                </div>
                <span className="open-badge">Open</span>
              </div>
              <p className="card-description">
                {result.restaurant.cuisine} menu with safety-filtered dishes and server-verified availability.
              </p>
              <div className="dish-list">
                {result.matchingDishes.slice(0, 3).map((dish) => (
                  <div className="dish-row" key={dish.id}>
                    <img
                      className="dish-image"
                      src={dishImage(dish)}
                      alt={`Representative image for ${dish.name}`}
                      loading="lazy"
                      decoding="async"
                    />
                    <div>
                      <b>{dish.name}</b>
                      <small>
                        ₹{dish.price} · {dish.prep_minutes} min
                      </small>
                    </div>
                    <div className="dish-quantity" aria-label={`${dish.name} quantity controls`}>
                      <button
                        className="quantity-button"
                        onClick={() =>
                          void mutateQuantity(
                            dish.id,
                            Math.max(0, (cart?.items.find((item) => item.dishId === dish.id)?.quantity ?? 0) - 1),
                          )
                        }
                        aria-label={`Decrease ${dish.name}`}
                      >
                        −
                      </button>
                      <span>{cart?.items.find((item) => item.dishId === dish.id)?.quantity ?? 0}</span>
                      <button
                        className="quantity-button"
                        onClick={() =>
                          void mutateQuantity(dish.id, (cart?.items.find((item) => item.dishId === dish.id)?.quantity ?? 0) + 1)
                        }
                        aria-label={`Increase ${dish.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
      {results.length === 0 && (
        <div className="empty-state">
          <span>⌂</span>
          <h3>No matching tables yet</h3>
          <p>Try a wider budget or another city. Genie will keep your restrictions in place.</p>
        </div>
      )}
    </div>
  );
}

function CartView({
  token,
  cart,
  refresh,
  onOrderPlaced,
}: {
  token: string;
  cart: Cart | undefined;
  refresh: () => void;
  onOrderPlaced: () => void;
}) {
  const [preview, setPreview] = useState<Record<string, unknown>>();
  const [error, setError] = useState("");
  const update = async (dishId: string, quantity: number) => {
    try {
      if (quantity < 1) await api(`/api/cart/items/${dishId}`, token, { method: "DELETE" });
      else await api(`/api/cart/items/${dishId}`, token, { method: "PATCH", body: JSON.stringify({ quantity }) });
      setPreview(undefined);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update cart");
    }
  };
  const doPreview = async () => {
    try {
      setError("");
      setPreview(await api<Record<string, unknown>>("/api/orders/preview", token, { method: "POST", body: "{}" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not preview order");
    }
  };
  const place = async () => {
    if (!preview) return;
    try {
      const confirmationId = preview.confirmationId as string;
      const highValue = Boolean(preview.requiresHighValueConfirmation);
      let response = await api<Record<string, unknown>>("/api/orders/place", token, {
        method: "POST",
        body: JSON.stringify({ confirmationId, explicitConfirmation: true, stage: highValue ? "approve" : "commit" }),
      });
      if (highValue) {
        response = await api<Record<string, unknown>>("/api/orders/place", token, {
          method: "POST",
          body: JSON.stringify({ confirmationId, explicitConfirmation: true, approvalNonce: response.approvalNonce, stage: "commit" }),
        });
      }
      if (response.order) {
        setPreview(undefined);
        refresh();
        onOrderPlaced();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order");
    }
  };
  return (
    <div className="content-view narrow">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your basket</p>
          <h1>Ready when you are</h1>
          <p className="muted">Prices and safety checks are recalculated by the server.</p>
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
      {!cart?.items.length ? (
        <div className="empty-state">
          <span>◌</span>
          <h3>Your cart is waiting</h3>
          <p>Find a dish in Discover or ask Genie to start a recommendation.</p>
        </div>
      ) : (
        <div className="cart-layout">
          <section className="cart-card">
            {cart.items.map((item) => (
              <div className="cart-line" key={item.dishId}>
                <div className="cart-thumb">{item.name.slice(0, 1)}</div>
                <div className="cart-line-main">
                  <b>{item.name}</b>
                  <small>
                    ₹{item.unitPrice} each · {item.allergens.length ? item.allergens.join(", ") : "No listed allergens"}
                  </small>
                </div>
                <div className="quantity">
                  <button onClick={() => void update(item.dishId, item.quantity - 1)} aria-label={`Decrease ${item.name}`}>
                    −
                  </button>
                  <b>{item.quantity}</b>
                  <button onClick={() => void update(item.dishId, item.quantity + 1)} aria-label={`Increase ${item.name}`}>
                    ＋
                  </button>
                </div>
                <strong>₹{item.price}</strong>
              </div>
            ))}
            <div className="cart-total">
              <span>Order total</span>
              <strong>₹{cart.total}</strong>
            </div>
          </section>
          <aside className="checkout-card">
            <span className="eyebrow">At a glance</span>
            <div className="checkout-stat">
              <span>Estimated delivery</span>
              <b>{cart.estimatedEtaMinutes ?? "—"} min</b>
            </div>
            <div className="checkout-stat">
              <span>Budget limit</span>
              <b>{cart.budget ? `₹${cart.budget}` : "Not set"}</b>
            </div>
            <button className="button button-secondary button-wide" onClick={() => void doPreview()}>
              Review order
            </button>
            {preview && (
              <div className="preview-box">
                <b>Exact preview</b>
                <p>
                  ₹{String(preview.total)} · {String(preview.estimatedEtaMinutes)} min
                </p>
                {Boolean(preview.requiresHighValueConfirmation) && (
                  <p className="warning-text">This order needs an additional confirmation above ₹2,000.</p>
                )}
                <button className="button button-primary button-wide" onClick={() => void place()}>
                  Confirm and place
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function Tracking({ order }: { order: Order }) {
  const states = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
  const current = order.cancelledAt ? -1 : states.indexOf(order.status);
  return (
    <section className="tracking-card">
      <div className="tracking-top">
        <div>
          <span className="eyebrow">Live order status</span>
          <h2>{order.cancelledAt ? "Order cancelled" : label(order.status)}</h2>
        </div>
        <span className="live-pill">
          <span className="status-dot" />
          Live
        </span>
      </div>
      <div className="timeline">
        {states.map((state, index) => (
          <div className={`timeline-step ${index <= current ? "complete" : ""} ${index === current ? "current" : ""}`} key={state}>
            <span>{index < current ? "✓" : index + 1}</span>
            <small>{label(state)}</small>
          </div>
        ))}
      </div>
      <p className="muted small">Estimated arrival: {order.etaMinutes} minutes. No driver location is inferred.</p>
    </section>
  );
}
function OrdersView({ token }: { token: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tracked, setTracked] = useState<Order>();
  const [error, setError] = useState("");
  const load = () =>
    void api<{ orders: Order[] }>("/api/orders", token)
      .then((value) => setOrders(value.orders))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load orders"));
  useEffect(load, []);
  useEffect(() => {
    if (!tracked) return;
    const controller = new AbortController();
    const run = async () => {
      const response = await fetch(`/api/orders/${tracked.id}/stream`, {
        headers: { authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!response.body) return;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        buffer += decoder.decode(part.value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const data = chunk.match(/^data: (.+)$/m)?.[1];
          if (data) {
            const next = JSON.parse(data) as { order: Order };
            setTracked(next.order);
            setOrders((current) => current.map((order) => (order.id === next.order.id ? next.order : order)));
          }
        }
      }
    };
    void run().catch(() => undefined);
    return () => controller.abort();
  }, [tracked?.id, token]);
  const cancel = async (order: Order) => {
    try {
      await api(`/api/orders/${order.id}/cancel`, token, { method: "POST", body: "{}" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel order");
    }
  };
  return (
    <div className="content-view narrow">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your journey</p>
          <h1>Orders & tracking</h1>
          <p className="muted">Every status comes from the Commerce API.</p>
        </div>
        <button className="button button-ghost" onClick={load}>
          ↻ Refresh
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
      {tracked && <Tracking order={tracked} />}
      {orders.length === 0 ? (
        <div className="empty-state">
          <span>✦</span>
          <h3>Your story starts here</h3>
          <p>Once you place an order, its real-time journey will live here.</p>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <div className="order-card-top">
                <div>
                  <span className="order-label">
                    {order.status === "DELIVERED" ? "Delivered" : order.cancelledAt ? "Cancelled" : "Order"}
                  </span>
                  <h3>{order.restaurantId}</h3>
                  <p>
                    {new Date(order.createdAt).toLocaleString()} · {order.items.length} item{order.items.length === 1 ? "" : "s"}
                  </p>
                </div>
                <strong>₹{order.total}</strong>
              </div>
              <div className="order-items">
                {order.items.map((item) => (
                  <span key={item.dishId}>
                    {item.quantity}× {item.name}
                  </span>
                ))}
              </div>
              <div className="order-actions">
                <button className="button button-secondary" onClick={() => setTracked(order)}>
                  Track order
                </button>
                {!order.cancelledAt && ["PLACED", "ACCEPTED"].includes(order.status) && (
                  <button className="button button-ghost" onClick={() => void cancel(order)}>
                    Cancel
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ProfileView({ token, user, onUser }: { token: string; user: User; onUser: (user: User) => void }) {
  const [form, setForm] = useState({
    city: user.city,
    diet: user.diet,
    address: user.address ?? "",
    budget: user.budget?.toString() ?? "",
  });
  const [selected, setSelected] = useState(user.allergens);
  const [saved, setSaved] = useState("");
  const save = async () => {
    try {
      const value = await api<{ user: User }>("/api/profile", token, {
        method: "PATCH",
        body: JSON.stringify({ ...form, budget: form.budget ? Number(form.budget) : undefined, allergens: selected }),
      });
      onUser(value.user);
      setSaved("Profile saved safely.");
    } catch (err) {
      setSaved(err instanceof Error ? err.message : "Could not save profile");
    }
  };
  return (
    <div className="content-view narrow">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your preferences</p>
          <h1>Make Genie more you</h1>
          <p className="muted">These settings are enforced in every recommendation and order.</p>
        </div>
      </div>
      <section className="profile-card">
        <div className="profile-intro">
          <div className="profile-avatar">{user.email.slice(0, 1).toUpperCase()}</div>
          <div>
            <h2>{user.email}</h2>
            <p className="muted">Personal profile</p>
          </div>
        </div>
        <div className="form-stack">
          <div className="form-grid">
            <label>
              Delivery city
              <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
                {cities.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Diet
              <select value={form.diet} onChange={(e) => setForm({ ...form, diet: e.target.value })}>
                {diets.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Delivery address
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </label>
          <label>
            Default budget · INR
            <input inputMode="numeric" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
          </label>
          <div>
            <span className="field-label">Allergens to avoid</span>
            <ChipSelector selected={selected} setSelected={setSelected} />
          </div>
          <div className="save-row">
            <button className="button button-primary" onClick={() => void save()}>
              Save preferences
            </button>
            {saved && <span className={saved.includes("saved") ? "success-text" : "error-text"}>{saved}</span>}
          </div>
        </div>
      </section>
    </div>
  );
}

function AppShell({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("genie");
  const [user, setUser] = useState<User>();
  const [cart, setCart] = useState<Cart>();
  const [cartCount, setCartCount] = useState(0);
  const refreshCart = () =>
    void api<{ cart: Cart }>("/api/cart", token)
      .then((value) => {
        setCart(value.cart);
        setCartCount(value.cart.items.reduce((sum, item) => sum + item.quantity, 0));
      })
      .catch(() => undefined);
  useEffect(() => {
    void api<{ user: User }>("/api/profile", token)
      .then((value) => setUser(value.user))
      .catch(() => onLogout());
    refreshCart();
  }, [token]);
  const titles: Record<Tab, string> = { genie: "Genie", discover: "Discover", cart: "Cart", orders: "Orders", profile: "Profile" };
  if (!user) return <div className="loading-screen">Loading your profile…</div>;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <p className="sidebar-label">Your space</p>
        <nav>
          {(["genie", "discover", "cart", "orders", "profile"] as Tab[]).map((item) => (
            <button className={tab === item ? "nav-item active" : "nav-item"} key={item} onClick={() => setTab(item)}>
              <span className="nav-icon">
                {item === "genie" ? "✦" : item === "discover" ? "⌕" : item === "cart" ? "▱" : item === "orders" ? "◷" : "◎"}
              </span>
              {titles[item]}
              {item === "cart" && cartCount > 0 && <b className="nav-count">{cartCount}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="mini-profile">
            <span>{user.email.slice(0, 1).toUpperCase()}</span>
            <div>
              <b>{user.email.split("@")[0]}</b>
              <small>
                {user.city} · {user.diet}
              </small>
            </div>
          </div>
          <button className="logout-button" onClick={onLogout}>
            ↪ Log out
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="mobile-header">
          <Brand />
          <button className="icon-button" onClick={onLogout} aria-label="Log out">
            ↪
          </button>
        </header>
        <div className="mobile-title">
          <span>{titles[tab]}</span>
        </div>
        {tab === "genie" && (
          <ChatView
            token={token}
            onRefresh={refreshCart}
            onOrderPlaced={() => {
              refreshCart();
              setTab("orders");
            }}
          />
        )}
        {tab === "discover" && <DiscoverView token={token} user={user} onCartChange={refreshCart} />}
        {tab === "cart" && <CartView token={token} cart={cart} refresh={refreshCart} onOrderPlaced={() => setTab("orders")} />}
        {tab === "orders" && <OrdersView token={token} />}
        {tab === "profile" && <ProfileView token={token} user={user} onUser={setUser} />}
      </main>
    </div>
  );
}
function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem("twiggy-token") ?? "");
  const login = (value: string) => {
    sessionStorage.setItem("twiggy-token", value);
    setToken(value);
  };
  return token ? (
    <AppShell
      token={token}
      onLogout={() => {
        sessionStorage.removeItem("twiggy-token");
        setToken("");
      }}
    />
  ) : (
    <AuthScreen onToken={login} />
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
