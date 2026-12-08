"use client";

import { useEffect, useSyncExternalStore } from "react";
import { discardOp, getOutbox, subscribeOutbox, type OutboxOp } from "@/shared/lib/outbox";

// The couple's saved vendor ids, fetched once per page load and shared by every heart on it.
// null until they arrive, or for anyone who is not a signed-in couple.
//
// What a heart shows is the server's list with the presses still on their way laid over it: those
// in flight as Server Actions, and those made without a connection, waiting in the send queue
// (src/shared/lib/outbox.ts). The list comes through the service worker, which keeps the last copy
// for when there is no connection.
let serverIds: Set<string> | null = null;
let shown: ReadonlySet<string> | null = null;
let loading = false;
const inFlight = new Map<string, boolean>();
const listeners = new Set<() => void>();

type FavoriteOp = OutboxOp<{ vendorId: string; saved: boolean }>;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function recompute() {
  if (serverIds) {
    const next = new Set(serverIds);
    for (const op of queuedPresses()) toggle(next, op.payload.vendorId, op.payload.saved);
    for (const [vendorId, saved] of inFlight) toggle(next, vendorId, saved);
    shown = next;
  }
  listeners.forEach((listener) => listener());
}

function toggle(ids: Set<string>, vendorId: string, saved: boolean) {
  if (saved) ids.add(vendorId);
  else ids.delete(vendorId);
}

function queuedPresses(): FavoriteOp[] {
  return getOutbox().filter(
    (op): op is FavoriteOp => op.type === "favorite" && (op.status === "pending" || op.status === "auth"),
  );
}

// A queued press the server took becomes part of its list; one it refused just goes, and the heart
// with it. Either way the queue has no more use for it.
subscribeOutbox(() => {
  for (const op of getOutbox()) {
    if (op.type !== "favorite" || op.status === "pending" || op.status === "auth") continue;
    const { vendorId, saved } = (op as FavoriteOp).payload;
    if (op.status === "sent" && serverIds) toggle(serverIds, vendorId, saved);
    void discardOp(op.id);
  }
  recompute();
});

function load() {
  if (loading) return;
  loading = true;
  fetch("/api/favorites")
    .then((response) => (response.ok ? (response.json() as Promise<{ ids: string[] }>) : Promise.reject()))
    .then((data) => {
      serverIds = new Set(data.ids);
      recompute();
    })
    // Hearts stay usable, only shown empty: waiting on a list that never comes would lock them.
    .catch(() => {
      serverIds = new Set();
      recompute();
    });
}

export function useFavoriteIds(enabled: boolean): ReadonlySet<string> | null {
  const value = useSyncExternalStore(
    subscribe,
    () => shown,
    () => null,
  );
  useEffect(() => {
    if (enabled) load();
  }, [enabled]);
  return enabled ? value : null;
}

// A press sent as a Server Action: shown at once, and kept in the list once the server confirms.
export function pressFavorite(vendorId: string, saved: boolean, request: Promise<void>) {
  inFlight.set(vendorId, saved);
  recompute();
  request
    .then(() => {
      if (serverIds) toggle(serverIds, vendorId, saved);
      // Through the service worker, which keeps the list for opening without a connection: the copy
      // it has must not be older than this press.
      void fetch("/api/favorites").catch(() => {});
    })
    .catch(() => {})
    .finally(() => {
      if (inFlight.get(vendorId) === saved) inFlight.delete(vendorId);
      recompute();
    });
}

// A press being handed to the send queue: shown at once, then by the queue's own list.
export function holdFavorite(vendorId: string, saved: boolean, until: Promise<unknown>) {
  inFlight.set(vendorId, saved);
  recompute();
  void until.finally(() => {
    if (inFlight.get(vendorId) === saved) inFlight.delete(vendorId);
    recompute();
  });
}
