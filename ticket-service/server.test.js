const test = require("node:test");
const assert = require("node:assert");
const { createApp } = require("./server");

let server, base;
test.before(async () => {
  const app = createApp(":memory:");
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://localhost:${server.address().port}`;
});
test.after(() => server.close());

const call = (p, method = "GET", body) =>
  fetch(base + p, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });

test("creates a ticket starting at SS-1001 with Pending review status", async () => {
  const r = await call("/api/tickets", "POST", { category: "receipt_printing", description: "Receipt printer failure", priority: "Medium" });
  assert.strictEqual(r.status, 201);
  const t = await r.json();
  assert.strictEqual(t.ticket_id, "SS-1001");
  assert.strictEqual(t.status, "Pending review");
});

test("rejects invalid input with 400", async () => {
  const r = await call("/api/tickets", "POST", { category: "banana", description: "x" });
  assert.strictEqual(r.status, 400);
});

test("human approval gate and state machine", async () => {
  const bad = await call("/api/tickets/SS-1001", "PATCH", { status: "Resolved" });
  assert.strictEqual(bad.status, 400); // cannot skip approval
  const ok = await call("/api/tickets/SS-1001/approve", "POST", { approver: "engineer-1" });
  assert.strictEqual((await ok.json()).status, "Approved");
  const again = await call("/api/tickets/SS-1001/approve", "POST", {});
  assert.strictEqual(again.status, 409);
  const done = await call("/api/tickets/SS-1001", "PATCH", { status: "Resolved" });
  assert.strictEqual((await done.json()).status, "Resolved");
});

test("stats and 404", async () => {
  const s = await (await call("/api/stats")).json();
  assert.strictEqual(s.total, 1);
  assert.strictEqual((await call("/api/tickets/SS-9999")).status, 404);
});
