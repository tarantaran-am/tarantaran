"use client";

import { useSyncExternalStore } from "react";
import { useOffline } from "next/offline";

// Whether the page in this tab is stored for offline use. OfflineSupport writes it once the service
// worker answers; anything on the page can read it.
//   unknown      before the worker answered, and on the server
//   saving       the worker is storing the page and what it loaded
//   saved        the page opens without a connection
//   unsupported  no worker here: an old browser, private mode, `next dev` or the kill switch
export type OfflineSaveState = "unknown" | "saving" | "saved" | "unsupported";

let state: OfflineSaveState = "unknown";
const listeners = new Set<() => void>();

export function setOfflineSaveState(next: OfflineSaveState) {
  if (state === next) return;
  state = next;
  // Also on <html data-offline>, for styles and for the end-to-end tests to wait on.
  document.documentElement.dataset.offline = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOfflineSaveState(): OfflineSaveState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => "unknown",
  );
}

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// Asks the browser not to clear this site's caches when the device runs low on space (and, in Safari,
// after a week without a visit). Only where it is a signal the visitor already gave: Chromium decides
// silently, but Firefox would ask with a prompt of its own, so callers keep to an install, a tap or
// a Chromium browser.
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}

// Chromium is the browser that exposes userAgentData; its persist() never prompts.
export function persistsSilently(): boolean {
  return "userAgentData" in navigator;
}

// Whether the page has no connection now. Next.js knows once one of its requests fails (and whether
// the server is reachable, past what the device reports); the browser knows at once when the device
// drops its network, including on a page opened from the cache, where Next.js has not asked yet.
export function useIsOffline(): boolean {
  const failedRequests = useOffline();
  const online = useSyncExternalStore(
    subscribeToConnection,
    () => navigator.onLine,
    () => true,
  );
  return failedRequests || !online;
}

function subscribeToConnection(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

// What served this page, as the service worker says in a Server-Timing header (see servedFrom() in
// src/app/sw.js/worker.js): "cache" or "fallback" when it answered without the network, "swr" for a
// page that only changes with a deploy, answered from this deploy's copy while online.
export function servedFromWorker(name = "sw"): string | undefined {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return navigation?.serverTiming.find((timing) => timing.name === name)?.description;
}

// How old the copy was when this page opened from the cache, in milliseconds; null for a page that
// came from the network. Measured at page load, so it stays the same while the page is open.
export function useCopyAge(): number | null {
  return useSyncExternalStore(noSubscription, copyAge, () => null);
}

function copyAge(): number | null {
  if (servedFromWorker() !== "cache") return null;
  const storedAt = Number(servedFromWorker("sw-stored"));
  return storedAt ? Math.max(0, performance.timeOrigin - storedAt) : null;
}

const noSubscription = () => () => {};

// "3 hours ago", in the page's language.
export function formatAge(ms: number, locale: string): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  // Never "now": a copy is always from a little while ago.
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return format.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return format.format(-hours, "hour");
  return format.format(-Math.round(hours / 24), "day");
}
