// The send queue: what a visitor did without a connection (a guest's answer, a request to a vendor, a
// heart, a saved invitation), kept on the device until it reaches /api/outbox. Served after worker.js
// in one script (see route.ts), so it uses report() from there.
//
// The queue lives here, in the worker, and not in the page: the worker can still send once the tab is
// closed (Background Sync, Chromium), and one owner of the database means one place for its schema.
// Pages talk to it by messages (src/shared/lib/outbox.ts):
//   OUTBOX_LIST                 the operations
//   OUTBOX_ADD { op }           queue one; a newer one with the same `key` replaces an unsent older one
//   OUTBOX_RETRY { id, patch }  queue a failed or conflicting one again, its payload amended
//   OUTBOX_DISCARD { id }       forget one
//   OUTBOX_FLUSH                try to send now
// Each answers with the list; every change is also announced to all tabs as OUTBOX_CHANGED. Pages of
// a newer deploy may talk to the worker of an older one until it updates, so these only ever grow.
//
// An operation: { id, type, key?, payload, createdAt, status, attempts, nextAttemptAt, result?, doneAt? }
//   pending    waits for its turn (nextAttemptAt) or for the connection
//   auth       the server wants the account signed in again; sent on every try until it is
//   sent       done; `result` is the server's answer
//   conflict   the invitation changed elsewhere; `result.server` is the version there, the couple picks
//   rejected   refused for good (`result.status`: closed, limited, invalid, missing...)
//   failed     the server kept failing; the visitor can try again
// Finished ones are kept a week for the page to show what became of them, then dropped.

const OUTBOX_DB = "tt-offline";
const OUTBOX_DB_VERSION = 1;
const OUTBOX_STORE = "outbox";
const OUTBOX_SYNC_TAG = "outbox";
const OUTBOX_ENDPOINT = "/api/outbox";
// Bound to the signed-in account: signing out drops them, so the next person can't send them.
const ACCOUNT_TYPES = ["favorite", "invitation"];
const MAX_ATTEMPTS = 8;
const KEEP_FINISHED_MS = 7 * 24 * 60 * 60 * 1000;
const FINISHED = ["sent", "conflict", "rejected", "failed"];

let outboxDb = null;

function openOutbox() {
  outboxDb ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(OUTBOX_DB, OUTBOX_DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      // One step per version, in order: a browser that skipped versions runs every step it missed.
      if (event.oldVersion < 1) db.createObjectStore(OUTBOX_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      // Let a newer worker upgrade the database; this one opens it again when it next needs it.
      db.onversionchange = () => {
        db.close();
        outboxDb = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      outboxDb = null;
      reject(request.error);
    };
  });
  return outboxDb;
}

function idbRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function outboxStore(mode) {
  return (await openOutbox()).transaction(OUTBOX_STORE, mode).objectStore(OUTBOX_STORE);
}

const allOps = async () => (await idbRequest((await outboxStore("readonly")).getAll())).sort(byCreation);
const getOp = async (id) => idbRequest((await outboxStore("readonly")).get(id));
const putOp = async (op) => idbRequest((await outboxStore("readwrite")).put(op));
const deleteOp = async (id) => idbRequest((await outboxStore("readwrite")).delete(id));

function byCreation(a, b) {
  return a.createdAt - b.createdAt;
}

async function addOp(op) {
  if (!op || typeof op.id !== "string" || typeof op.type !== "string") throw new Error("Bad outbox operation");
  if (op.key) {
    // The newer heart or save says what the visitor wants now; what the older one wanted never mattered.
    for (const old of await allOps()) {
      if (old.key === op.key && old.id !== op.id && old.status !== "sent") await deleteOp(old.id);
    }
  }
  await putOp({
    id: op.id,
    type: op.type,
    key: op.key,
    payload: op.payload,
    createdAt: Date.now(),
    status: "pending",
    attempts: 0,
    nextAttemptAt: 0,
  });
}

async function retryOp(id, patch) {
  const op = await getOp(id);
  if (!op) return;
  await putOp({
    ...op,
    payload: { ...op.payload, ...patch },
    status: "pending",
    attempts: 0,
    nextAttemptAt: 0,
    result: undefined,
    doneAt: undefined,
  });
}

// Saves what became of an operation, unless the page dropped or replaced it while it was on its way.
async function settle(op, changes) {
  if (!(await getOp(op.id))) return;
  await putOp({ ...op, ...changes });
}

let flushing = null;

function flushOutbox() {
  flushing ??= runFlush().finally(() => {
    flushing = null;
  });
  return flushing;
}

// Sends what is due, oldest first. Returns whether anything is still waiting to be sent.
async function runFlush() {
  const now = Date.now();
  let changed = false;
  let waiting = false;
  for (const op of await allOps()) {
    if (FINISHED.includes(op.status)) {
      if (now - (op.doneAt || op.createdAt) > KEEP_FINISHED_MS) {
        await deleteOp(op.id);
        changed = true;
      }
      continue;
    }
    if (op.status === "pending" && op.nextAttemptAt > now) {
      waiting = true;
      continue;
    }
    const outcome = await sendOp(op);
    changed = true;
    if (outcome === "offline") {
      // No connection: the rest would fail the same way.
      waiting = true;
      break;
    }
    if (outcome === "later") waiting = true;
  }
  if (changed) await announceOutbox();
  return waiting;
}

async function sendOp(op) {
  let response;
  try {
    response = await fetch(OUTBOX_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: op.id, type: op.type, payload: op.payload }),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    // Offline is no fault of the operation: it keeps its place and its count.
    return "offline";
  }
  const result = await response.json().catch(() => ({}));

  if (response.status === 401) {
    await settle(op, { status: "auth" });
    return "later";
  }
  if (response.ok) {
    const status = result.status === "sent" ? "sent" : result.status === "conflict" ? "conflict" : "rejected";
    await settle(op, { status, result, doneAt: Date.now() });
    return status;
  }
  if (response.status >= 500 || response.status === 408 || response.status === 429) {
    const attempts = op.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      report(new Error(`Outbox gave up on a ${op.type} after ${attempts} tries (HTTP ${response.status})`), {
        step: "outbox",
      });
      await settle(op, { status: "failed", attempts, result: { status: "error" }, doneAt: Date.now() });
      return "failed";
    }
    // 30 s, 1 min, 2 min... up to an hour: a server in trouble is not helped by every device at once.
    const delay = Math.min(30_000 * 2 ** (attempts - 1), 60 * 60 * 1000);
    await settle(op, { status: "pending", attempts, nextAttemptAt: Date.now() + delay });
    return "later";
  }
  // 400 or 403: this operation will never be taken as it is.
  await settle(op, { status: "rejected", result: { status: "invalid", ...result }, doneAt: Date.now() });
  return "rejected";
}

async function announceOutbox() {
  const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const tab of tabs) tab.postMessage({ type: "OUTBOX_CHANGED" });
}

async function registerOutboxSync() {
  try {
    await self.registration.sync?.register(OUTBOX_SYNC_TAG);
  } catch {
    // Not supported, or not allowed here: the pages send when they open or come back online.
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (typeof data.type !== "string" || !data.type.startsWith("OUTBOX_")) return;
  const reply = event.ports[0];
  event.waitUntil(
    (async () => {
      try {
        if (data.type === "OUTBOX_ADD") await addOp(data.op);
        else if (data.type === "OUTBOX_RETRY") await retryOp(data.id, data.patch);
        else if (data.type === "OUTBOX_DISCARD") await deleteOp(data.id);
        reply?.postMessage({ ok: true, ops: await allOps() });
        if (data.type === "OUTBOX_LIST") return;
        if (data.type !== "OUTBOX_FLUSH") await announceOutbox();
        // After the answer, so the page shows "queued" before it shows what became of it.
        if (await flushOutbox()) await registerOutboxSync();
      } catch (error) {
        report(error, { step: "outbox", message: data.type });
        reply?.postMessage({ ok: false });
      }
    })(),
  );
});

// Background Sync: Chromium wakes the worker once the device is online, tabs open or not. A rejected
// promise makes it try again later, with its own backoff.
self.addEventListener("sync", (event) => {
  if (event.tag !== OUTBOX_SYNC_TAG) return;
  event.waitUntil(
    flushOutbox().then((waiting) => {
      if (waiting) throw new Error("Outbox still has operations to send");
    }),
  );
});

// Signing out (see the same branch in worker.js): what was queued for the account must not be sent
// for whoever signs in next. Guests' answers and requests to vendors are not anyone's account and stay.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.origin !== self.location.origin) return;
  if (url.pathname !== "/api/auth/signout") return;
  event.waitUntil(
    (async () => {
      for (const op of await allOps()) if (ACCOUNT_TYPES.includes(op.type)) await deleteOp(op.id);
      await announceOutbox();
    })().catch((error) => report(error, { step: "outbox", message: "signout" })),
  );
});
