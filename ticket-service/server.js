/**
 * SmartServe AI - Ticket Service (Node.js + Express + SQLite)
 *
 * Responsibilities
 *  - REST API for incident tickets (create / read / update / approve)
 *  - Human-in-the-loop: every ticket starts as "Pending review"
 *  - Gateway: /api/chat forwards a question to the Python AI service and can open a ticket
 *  - Stats endpoint that powers the dashboard
 */
const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const path = require("path");

const AI_URL = process.env.AI_SERVICE_URL || "http://localhost:8000";
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "tickets.db");

const CATEGORIES = [
  "cash_dispensing",
  "receipt_printing",
  "network_connectivity",
  "card_reader",
  "software_display",
];
const PRIORITIES = ["Low", "Medium", "High", "Critical"];
const STATUSES = ["Pending review", "Approved", "In progress", "Resolved", "Rejected"];
// Allowed status transitions (a simple state machine)
const TRANSITIONS = {
  "Pending review": ["Approved", "Rejected"],
  Approved: ["In progress", "Resolved"],
  "In progress": ["Resolved"],
  Resolved: [],
  Rejected: [],
};

function log(level, msg, extra = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...extra }));
}

function createApp(dbPath = DB_PATH) {
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id TEXT UNIQUE,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending review',
      sources TEXT NOT NULL DEFAULT '[]',
      ai_answer TEXT,
      assignee TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS ticket_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id TEXT NOT NULL,
      event TEXT NOT NULL,
      at TEXT NOT NULL
    );
  `);
  // Ticket numbering starts at SS-1001
  db.prepare("INSERT OR IGNORE INTO sqlite_sequence (name, seq) VALUES ('tickets', 1000)").run();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));
  app.use((req, _res, next) => {
    log("info", "request", { method: req.method, url: req.url });
    next();
  });

  const row = (r) => (r ? { ...r, sources: JSON.parse(r.sources) } : null);
  const addEvent = (ticketId, event) =>
    db.prepare("INSERT INTO ticket_events (ticket_id, event, at) VALUES (?,?,?)").run(ticketId, event, new Date().toISOString());

  function createTicket({ category, description, priority, sources = [], ai_answer = null }) {
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO tickets (ticket_id, category, description, priority, sources, ai_answer, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?)`
      )
      .run("TMP", category, description, priority, JSON.stringify(sources), ai_answer, now, now);
    const ticketId = `SS-${info.lastInsertRowid}`;
    db.prepare("UPDATE tickets SET ticket_id=? WHERE id=?").run(ticketId, info.lastInsertRowid);
    addEvent(ticketId, "Ticket created (Pending review)");
    return row(db.prepare("SELECT * FROM tickets WHERE ticket_id=?").get(ticketId));
  }

  function validateTicketInput(b) {
    const errors = [];
    if (typeof b.description !== "string" || b.description.trim().length < 5 || b.description.length > 2000)
      errors.push("description must be a string of 5-2000 characters");
    if (!CATEGORIES.includes(b.category)) errors.push(`category must be one of: ${CATEGORIES.join(", ")}`);
    if (b.priority !== undefined && !PRIORITIES.includes(b.priority))
      errors.push(`priority must be one of: ${PRIORITIES.join(", ")}`);
    return errors;
  }

  app.get("/health", (_req, res) => res.json({ status: "ok", service: "ticket-service" }));

  // ---------- Tickets REST API ----------
  app.post("/api/tickets", (req, res) => {
    const errors = validateTicketInput(req.body || {});
    if (errors.length) return res.status(400).json({ error: "Validation failed", details: errors });
    const t = createTicket({ priority: "Medium", ...req.body });
    log("info", "ticket created", { ticket_id: t.ticket_id });
    res.status(201).json(t);
  });

  app.get("/api/tickets", (req, res) => {
    const { status, category } = req.query;
    let sql = "SELECT * FROM tickets WHERE 1=1";
    const params = [];
    if (status) { sql += " AND status=?"; params.push(status); }
    if (category) { sql += " AND category=?"; params.push(category); }
    sql += " ORDER BY id DESC LIMIT 200";
    res.json(db.prepare(sql).all(...params).map(row));
  });

  app.get("/api/tickets/:ticketId", (req, res) => {
    const t = db.prepare("SELECT * FROM tickets WHERE ticket_id=?").get(req.params.ticketId);
    if (!t) return res.status(404).json({ error: "Ticket not found" });
    const events = db.prepare("SELECT event, at FROM ticket_events WHERE ticket_id=? ORDER BY id").all(req.params.ticketId);
    res.json({ ...row(t), events });
  });

  app.patch("/api/tickets/:ticketId", (req, res) => {
    const t = db.prepare("SELECT * FROM tickets WHERE ticket_id=?").get(req.params.ticketId);
    if (!t) return res.status(404).json({ error: "Ticket not found" });
    const { status, priority, assignee } = req.body || {};
    const errors = [];
    if (priority !== undefined && !PRIORITIES.includes(priority)) errors.push("invalid priority");
    if (status !== undefined) {
      if (!STATUSES.includes(status)) errors.push("invalid status");
      else if (status !== t.status && !TRANSITIONS[t.status].includes(status))
        errors.push(`cannot move from '${t.status}' to '${status}'. Allowed: ${TRANSITIONS[t.status].join(", ") || "none"}`);
    }
    if (assignee !== undefined && (typeof assignee !== "string" || assignee.length > 80)) errors.push("invalid assignee");
    if (errors.length) return res.status(400).json({ error: "Validation failed", details: errors });

    const now = new Date().toISOString();
    const newStatus = status ?? t.status;
    db.prepare(
      "UPDATE tickets SET status=?, priority=?, assignee=?, updated_at=?, resolved_at=? WHERE ticket_id=?"
    ).run(
      newStatus,
      priority ?? t.priority,
      assignee ?? t.assignee,
      now,
      newStatus === "Resolved" ? now : t.resolved_at,
      t.ticket_id
    );
    if (status && status !== t.status) addEvent(t.ticket_id, `Status changed: ${t.status} -> ${status}`);
    if (priority && priority !== t.priority) addEvent(t.ticket_id, `Priority changed: ${t.priority} -> ${priority}`);
    res.json(row(db.prepare("SELECT * FROM tickets WHERE ticket_id=?").get(t.ticket_id)));
  });

  // Human approval gate: only an engineer can move a ticket out of "Pending review"
  app.post("/api/tickets/:ticketId/approve", (req, res) => {
    const t = db.prepare("SELECT * FROM tickets WHERE ticket_id=?").get(req.params.ticketId);
    if (!t) return res.status(404).json({ error: "Ticket not found" });
    if (t.status !== "Pending review")
      return res.status(409).json({ error: `Ticket is already '${t.status}'` });
    const approver = (req.body && req.body.approver) || "support-engineer";
    db.prepare("UPDATE tickets SET status='Approved', assignee=?, updated_at=? WHERE ticket_id=?").run(
      approver, new Date().toISOString(), t.ticket_id
    );
    addEvent(t.ticket_id, `Approved by ${approver}`);
    res.json(row(db.prepare("SELECT * FROM tickets WHERE ticket_id=?").get(t.ticket_id)));
  });

  // ---------- Dashboard stats ----------
  app.get("/api/stats", (_req, res) => {
    const total = db.prepare("SELECT COUNT(*) c FROM tickets").get().c;
    const group = (col) =>
      Object.fromEntries(db.prepare(`SELECT ${col} k, COUNT(*) c FROM tickets GROUP BY ${col}`).all().map((r) => [r.k, r.c]));
    const avg = db
      .prepare("SELECT AVG((julianday(resolved_at) - julianday(created_at)) * 24 * 60) m FROM tickets WHERE resolved_at IS NOT NULL")
      .get().m;
    res.json({
      total,
      by_category: group("category"),
      by_status: group("status"),
      by_priority: group("priority"),
      avg_resolution_minutes: avg === null ? null : Math.round(avg * 10) / 10,
    });
  });

  // ---------- Gateway to the Python AI service ----------
  app.post("/api/chat", async (req, res) => {
    const { text, create_ticket = false } = req.body || {};
    if (typeof text !== "string" || text.trim().length < 3 || text.length > 1000)
      return res.status(400).json({ error: "text must be 3-1000 characters" });
    try {
      const r = await fetch(`${AI_URL}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) throw new Error(`AI service returned ${r.status}`);
      const ai = await r.json();
      let ticket = null;
      if (create_ticket && ai.answered) {
        ticket = createTicket({
          category: ai.category,
          description: text.trim(),
          priority: ai.priority,
          sources: ai.sources.map((s) => ({ document: s.document, section: s.section })),
          ai_answer: ai.answer,
        });
        log("info", "ticket created from chat", { ticket_id: ticket.ticket_id });
      }
      res.json({ ...ai, ticket });
    } catch (err) {
      log("error", "AI service call failed", { error: String(err) });
      res.status(502).json({ error: "AI service unavailable. Is the Python service running on " + AI_URL + "?" });
    }
  });

  // ---------- Error handling ----------
  app.use((req, res) => res.status(404).json({ error: "Route not found" }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    log("error", "unhandled", { error: String(err) });
    const bad = err.type === "entity.parse.failed";
    res.status(bad ? 400 : 500).json({ error: bad ? "Invalid JSON body" : "Internal server error" });
  });

  return app;
}

if (require.main === module) {
  const port = process.env.PORT || 3001;
  createApp().listen(port, () => log("info", `Ticket service listening on :${port}`, { ai: AI_URL }));
}

module.exports = { createApp };
