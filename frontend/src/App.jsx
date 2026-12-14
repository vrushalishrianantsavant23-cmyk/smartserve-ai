import { useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const API = import.meta.env.VITE_API_URL || ""; // empty = same origin (Vite proxy in dev)

async function api(path, options) {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const pretty = (s) => (s || "").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const PRIORITY_COLOR = { Low: "#5b8def", Medium: "#e0a526", High: "#e8742c", Critical: "#d6334a" };
const STATUS_ORDER = ["Pending review", "Approved", "In progress", "Resolved", "Rejected"];
const CHART_COLORS = ["#2dd4bf", "#60a5fa", "#fbbf24", "#f472b6", "#a78bfa"];

const EXAMPLES = [
  "Our ATM has reported a receipt printing failure. Help me understand the issue and create a support ticket.",
  "The ATM is showing a cash dispensing error. What should I do?",
  "Terminal shows host connection lost and is offline",
  "How do I bake a chocolate cake?",
];

function Badge({ children, color }) {
  return <span className="badge" style={{ background: color + "22", color, borderColor: color + "66" }}>{children}</span>;
}

/* ---------------- Assistant ---------------- */
function Assistant({ onTicket }) {
  const [messages, setMessages] = useState([
    { role: "bot", text: "Hi! Describe a terminal problem in plain English. I will classify it, search the manuals, cite my sources, and open a ticket for an engineer to review." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [openTicket, setOpenTicket] = useState(true);
  const endRef = useRef(null);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, busy]);

  async function send(text) {
    const q = (text ?? input).trim();
    if (q.length < 3 || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setBusy(true);
    try {
      const data = await api("/api/chat", { method: "POST", body: JSON.stringify({ text: q, create_ticket: openTicket }) });
      setMessages((m) => [...m, { role: "bot", data }]);
      if (data.ticket) onTicket();
    } catch (e) {
      setMessages((m) => [...m, { role: "bot", error: e.message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card chat">
      <div className="messages">
        {messages.map((m, i) => (
          <div key={i} className={"msg " + m.role}>
            {m.role === "user" && <p>{m.text}</p>}
            {m.role === "bot" && m.text && <p>{m.text}</p>}
            {m.error && <p className="err">⚠ {m.error}</p>}
            {m.data && <BotAnswer d={m.data} />}
          </div>
        ))}
        {busy && <div className="msg bot"><p className="muted">Analysing…</p></div>}
        <div ref={endRef} />
      </div>
      <div className="examples">
        {EXAMPLES.map((e) => (
          <button key={e} className="chip" onClick={() => send(e)}>{e.length > 48 ? e.slice(0, 46) + "…" : e}</button>
        ))}
      </div>
      <label className="toggle">
        <input type="checkbox" checked={openTicket} onChange={(e) => setOpenTicket(e.target.checked)} />
        Automatically open a ticket (needs engineer approval)
      </label>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Describe the terminal problem…" maxLength={1000} />
        <button disabled={busy || input.trim().length < 3}>Send</button>
      </form>
    </div>
  );
}

function BotAnswer({ d }) {
  return (
    <div className="answer">
      <div className="meta">
        <Badge color="#2dd4bf">{d.category_label}</Badge>
        <Badge color={PRIORITY_COLOR[d.priority]}>{d.priority} priority</Badge>
        <Badge color={d.answered ? "#34d399" : "#f87171"}>{d.answered ? `Grounded · ${Math.round(d.retrieval_confidence * 100)}% match` : "No reliable answer"}</Badge>
        <span className="muted small">{d.mode} · {d.latency_ms} ms</span>
      </div>
      <p className="pre">{d.answer}</p>
      {d.sources?.length > 0 && (
        <div className="sources">
          <strong>Sources</strong>
          {d.sources.map((s, i) => (
            <div key={i} className="source">📄 {s.document} — <em>{s.section}</em> <span className="muted small">({Math.round(s.score * 100)}%)</span></div>
          ))}
        </div>
      )}
      {d.ticket && (
        <div className="ticketbox">
          <strong>🎫 Ticket created</strong>
          <table>
            <tbody>
              <tr><td>Ticket ID</td><td>{d.ticket.ticket_id}</td></tr>
              <tr><td>Category</td><td>{pretty(d.ticket.category)}</td></tr>
              <tr><td>Priority</td><td>{d.ticket.priority}</td></tr>
              <tr><td>Status</td><td>{d.ticket.status}</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ---------------- Tickets ---------------- */
function Tickets({ refreshKey, onChange }) {
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      setTickets(await api("/api/tickets" + (filter ? `?status=${encodeURIComponent(filter)}` : "")));
      setError("");
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, [filter, refreshKey]);

  async function act(id, action) {
    try {
      if (action === "approve") await api(`/api/tickets/${id}/approve`, { method: "POST", body: JSON.stringify({ approver: "support-engineer" }) });
      else await api(`/api/tickets/${id}`, { method: "PATCH", body: JSON.stringify({ status: action }) });
      await load(); onChange();
    } catch (e) { setError(e.message); }
  }

  const next = { "Pending review": [["approve", "Approve"], ["Rejected", "Reject"]], Approved: [["In progress", "Start work"], ["Resolved", "Resolve"]], "In progress": [["Resolved", "Resolve"]] };

  return (
    <div className="card">
      <div className="row between">
        <h2>Engineer review queue</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All statuses</option>
          {STATUS_ORDER.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {error && <p className="err">⚠ {error}</p>}
      {tickets.length === 0 && <p className="muted">No tickets yet. Ask the assistant about a terminal problem to create one.</p>}
      {tickets.map((t) => (
        <div className="ticket" key={t.ticket_id}>
          <div className="row between">
            <strong>{t.ticket_id}</strong>
            <span><Badge color={PRIORITY_COLOR[t.priority]}>{t.priority}</Badge> <Badge color="#94a3b8">{t.status}</Badge></span>
          </div>
          <div className="muted small">{pretty(t.category)} · {new Date(t.created_at).toLocaleString()}{t.assignee ? ` · ${t.assignee}` : ""}</div>
          <p>{t.description}</p>
          {t.sources.length > 0 && <div className="muted small">Docs: {t.sources.map((s) => s.section).join(", ")}</div>}
          <div className="row gap">
            {(next[t.status] || []).map(([a, label]) => (
              <button key={a} className={a === "Rejected" ? "ghost" : ""} onClick={() => act(t.ticket_id, a)}>{label}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Dashboard ---------------- */
function Dashboard({ refreshKey }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/api/stats").then(setStats).catch((e) => setError(e.message)); }, [refreshKey]);
  if (error) return <div className="card"><p className="err">⚠ {error}</p></div>;
  if (!stats) return <div className="card"><p className="muted">Loading…</p></div>;

  const cat = Object.entries(stats.by_category).map(([k, v]) => ({ name: pretty(k), value: v }));
  const status = STATUS_ORDER.map((s) => ({ name: s, value: stats.by_status[s] || 0 }));
  const open = (stats.by_status["Pending review"] || 0) + (stats.by_status["Approved"] || 0) + (stats.by_status["In progress"] || 0);

  return (
    <div className="dash">
      <div className="kpis">
        <div className="card kpi"><span>Total incidents</span><b>{stats.total}</b></div>
        <div className="card kpi"><span>Open tickets</span><b>{open}</b></div>
        <div className="card kpi"><span>Awaiting review</span><b>{stats.by_status["Pending review"] || 0}</b></div>
        <div className="card kpi"><span>Avg resolution</span><b>{stats.avg_resolution_minutes ?? "–"}<small>{stats.avg_resolution_minutes != null ? " min" : ""}</small></b></div>
      </div>
      <div className="charts">
        <div className="card">
          <h3>Incidents by category</h3>
          {cat.length === 0 ? <p className="muted">No data yet.</p> : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={cat} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2} label>
                  {cat.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="legend">{cat.map((c, i) => <span key={c.name}><i style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />{c.name}</span>)}</div>
        </div>
        <div className="card">
          <h3>Tickets by status</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={status}>
              <CartesianGrid strokeDasharray="3 3" stroke="#243049" />
              <XAxis dataKey="name" stroke="#8aa0c0" fontSize={11} />
              <YAxis allowDecimals={false} stroke="#8aa0c0" />
              <Tooltip contentStyle={{ background: "#0f1a2e", border: "1px solid #243049" }} />
              <Bar dataKey="value" fill="#2dd4bf" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/* ---------------- App shell ---------------- */
export default function App() {
  const [tab, setTab] = useState("assistant");
  const [refreshKey, setRefreshKey] = useState(0);
  const bump = () => setRefreshKey((k) => k + 1);
  const tabs = [["assistant", "💬 Assistant"], ["tickets", "🎫 Tickets"], ["dashboard", "📊 Dashboard"]];
  return (
    <div className="app">
      <header>
        <div>
          <h1>SmartServe <span>AI</span></h1>
          <p className="muted">Intelligent ATM &amp; banking terminal support copilot · demo with fictional manuals</p>
        </div>
        <nav>{tabs.map(([k, label]) => <button key={k} className={tab === k ? "active" : ""} onClick={() => { setTab(k); bump(); }}>{label}</button>)}</nav>
      </header>
      {tab === "assistant" && <Assistant onTicket={bump} />}
      {tab === "tickets" && <Tickets refreshKey={refreshKey} onChange={bump} />}
      {tab === "dashboard" && <Dashboard refreshKey={refreshKey} />}
      <footer className="muted small">Simulated environment · no real banking systems or ATM hardware are connected.</footer>
    </div>
  );
}
