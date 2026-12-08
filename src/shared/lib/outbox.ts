"use client";

import { useSyncExternalStore } from "react";
import { OUTBOX_ENABLED } from "@/shared/config/offline";
import { logOfflineEvent } from "./offline-telemetry";

// The page's side of the send queue kept by the service worker (src/app/sw.js/outbox.js): what a
// visitor does without a connection is handed to the worker, which sends it once the connection is
// back, also after the tab is closed. Forms use it only when there is no connection and the worker
// has answered (`isOutboxReady`); otherwise they send as they always did.

export type OutboxType = "rsvp" | "lead" | "favorite" | "invitation";
export type OutboxStatus = "pending" | "auth" | "sent" | "conflict" | "rejected" | "failed";

export type OutboxOp<Payload = Record<string, unknown>> = {
  id: string;
  type: OutboxType;
  key?: string;
  payload: Payload;
  createdAt: number;
  status: OutboxStatus;
  attempts: number;
  nextAttemptAt: number;
  // The server's answer once it gave one: { status: "sent" | "closed" | "conflict" | ..., ... }.
  result?: { status: string; [key: string]: unknown };
  doneAt?: number;
};

type Reply = { ok: boolean; ops?: OutboxOp[] };

const NO_OPS: OutboxOp[] = [];
let ops: OutboxOp[] = NO_OPS;
let ready = false;
let started = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function update(next: OutboxOp[]) {
  logTransitions(ops, next);
  ops = next;
  listeners.forEach((listener) => listener());
  scheduleRetry();
}

export function useOutbox(): OutboxOp[] {
  return useSyncExternalStore(
    subscribe,
    () => ops,
    () => NO_OPS,
  );
}

export function getOutbox(): OutboxOp[] {
  return ops;
}

export function subscribeOutbox(listener: () => void): () => void {
  return subscribe(listener);
}

// Whether a form can hand its data to the queue right now; read at the moment of submitting.
export function isOutboxReady(): boolean {
  return ready;
}

export function useOutboxReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );
}

// Called by OfflineSupport once the worker is registered: asks for the queue, keeps up with it and
// sends what waits whenever the page opens, comes back into view or gets its connection back.
export function startOutbox() {
  if (started || !OUTBOX_ENABLED || !("serviceWorker" in navigator)) return;
  started = true;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    if (event.data?.type === "OUTBOX_CHANGED") void ask({ type: "OUTBOX_LIST" });
  });
  window.addEventListener("online", () => void flushOutbox());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flushOutbox();
  });
  void flushOutbox();
}

// Asks the worker for the queue as it is now; subscribers hear of it like of any change.
export async function refreshOutbox(): Promise<void> {
  await ask({ type: "OUTBOX_LIST" });
}

export async function flushOutbox(): Promise<void> {
  await ask({ type: "OUTBOX_FLUSH" });
}

// Hands an operation to the worker. False when it could not take it: the caller sends it the usual way.
export async function enqueue(op: { id: string; type: OutboxType; key?: string; payload: object }): Promise<boolean> {
  const reply = await ask({ type: "OUTBOX_ADD", op });
  if (!reply?.ok) return false;
  logOfflineEvent("outbox_queued", { type: op.type });
  // Chromium then sends it even if the tab is closed before the connection comes back.
  const registration = await navigator.serviceWorker.getRegistration();
  await (registration as SyncRegistration | undefined)?.sync?.register("outbox").catch(() => {});
  return true;
}

export async function retryOp(id: string, patch?: object): Promise<void> {
  await ask({ type: "OUTBOX_RETRY", id, patch });
}

export async function discardOp(id: string): Promise<void> {
  await ask({ type: "OUTBOX_DISCARD", id });
}

type SyncRegistration = ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } };

// One message to the active worker, and its answer. A worker of a deploy from before the queue never
// answers: the timeout leaves the page sending the usual way until that worker is replaced.
async function ask(message: object): Promise<Reply | null> {
  if (!OUTBOX_ENABLED || !("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  const worker = registration?.active;
  if (!worker) return null;
  const reply = await new Promise<Reply | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), 5000);
    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent<Reply>) => {
      clearTimeout(timer);
      resolve(event.data);
    };
    worker.postMessage(message, [channel.port2]);
  });
  if (reply?.ok && reply.ops) {
    ready = true;
    update(reply.ops);
  } else if (!reply) {
    ready = false;
    listeners.forEach((listener) => listener());
  }
  return reply;
}

// The worker can't keep a timer while idle: an open page wakes it when a retry falls due.
let retryTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleRetry() {
  clearTimeout(retryTimer);
  const due = ops.filter((op) => op.status === "pending" && op.nextAttemptAt > 0).map((op) => op.nextAttemptAt);
  if (due.length === 0) return;
  retryTimer = setTimeout(() => void flushOutbox(), Math.max(1000, Math.min(...due) - Date.now()));
}

// How queued operations end, for the offline telemetry: how long they waited, and what refused them.
function logTransitions(before: OutboxOp[], after: OutboxOp[]) {
  const previous = new Map(before.map((op) => [op.id, op.status]));
  for (const op of after) {
    const was = previous.get(op.id);
    if (!was || was === op.status || (was !== "pending" && was !== "auth")) continue;
    if (op.status === "sent") {
      logOfflineEvent("outbox_sent", {
        type: op.type,
        waitedMinutes: Math.round((Date.now() - op.createdAt) / 60_000),
      });
    } else if (op.status !== "pending" && op.status !== "auth") {
      logOfflineEvent("outbox_failed", { type: op.type, status: op.result?.status ?? op.status });
    }
  }
}
