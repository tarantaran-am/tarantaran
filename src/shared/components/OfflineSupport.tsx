"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { WifiOff } from "lucide-react";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { SERVICE_WORKER_ENABLED } from "@/shared/config/offline";
import {
  formatAge,
  isStandalone,
  requestPersistentStorage,
  servedFromWorker,
  setOfflineSaveState,
  useCopyAge,
  useIsOffline,
} from "@/shared/lib/offline-state";
import {
  logOfflineEvent,
  pageKind,
  reportOfflineError,
  reportServiceWorkerError,
} from "@/shared/lib/offline-telemetry";
import { discardOp, retryOp, startOutbox, useOutbox, type OutboxOp } from "@/shared/lib/outbox";

// bannerCached and cachedCopy are raw templates with an {age} placeholder, filled in on the client.
export type OfflineLabels = {
  banner: string;
  bannerCached: string;
  cachedCopy: string;
  reload: string;
  updateAvailable: string;
  update: string;
  // The send queue's operations that need the visitor (see OutboxNotice).
  outboxAuth: string;
  signIn: string;
  outboxFailed: string;
  retry: string;
  dismiss: string;
  outboxConflict: string;
  open: string;
};

// Registers the service worker (src/app/sw.js), says when the page runs without a connection, and
// offers a reload when a new deploy has its worker ready. Mounted once in each root layout.
export function OfflineSupport({ labels }: { labels: OfflineLabels }) {
  const isOffline = useIsOffline();
  const waiting = useWaitingWorker();
  // The age of the copy this page opened from, if it did; it says nothing of pages reached after it.
  const copyAge = useCopyAge();
  const pathname = usePathname();
  const [firstPathname] = useState(pathname);
  const age = copyAge !== null && pathname === firstPathname ? formatAge(copyAge, document.documentElement.lang) : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4">
      {isOffline && (
        <p
          role="status"
          className="pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-sm text-background shadow-lg"
        >
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          {age ? labels.bannerCached.replace("{age}", age) : labels.banner}
        </p>
      )}
      {/* Opened from the cache with the network there after all (it was too slow, or came back). */}
      {age && !isOffline && (
        <div
          role="status"
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-sm shadow-lg"
        >
          <span>{labels.cachedCopy.replace("{age}", age)}</span>
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            {labels.reload}
          </Button>
        </div>
      )}
      {!isOffline && <OutboxNotice labels={labels} pathname={pathname} />}
      {waiting && !isOffline && (
        <div
          role="status"
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-sm shadow-lg"
        >
          <span>{labels.updateAvailable}</span>
          <Button size="sm" onClick={() => activate(waiting)}>
            {labels.update}
          </Button>
        </div>
      )}
    </div>
  );
}

// What was done without a connection and could not simply be sent once it came back. Shown only in
// the browser (the queue is empty on the server), so `document` is there. A guest's answer
// shows on its form and a heart quietly goes back, so neither is here; nor an invitation's conflict on
// that invitation's own builder, which asks there.
function OutboxNotice({ labels, pathname }: { labels: OfflineLabels; pathname: string }) {
  const ops = useOutbox();
  const mine = ops.filter((op) => op.type === "lead" || op.type === "invitation");
  const conflict = mine.find(
    (op) => op.status === "conflict" && !pathname.endsWith(`/invitations/${invitationOf(op)}`),
  );
  const needsSignIn = ops.some((op) => op.status === "auth");
  const failed = mine.filter((op) => op.status === "failed" || op.status === "rejected");

  const card =
    "pointer-events-auto flex max-w-md flex-wrap items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-sm shadow-lg";
  if (needsSignIn) {
    return (
      <div role="status" className={card}>
        <span className="min-w-0 flex-1">{labels.outboxAuth}</span>
        <Link href={`/${document.documentElement.lang}/login`} className={buttonVariants({ size: "sm" })}>
          {labels.signIn}
        </Link>
      </div>
    );
  }
  if (conflict) {
    return (
      <div role="status" className={card}>
        <span className="min-w-0 flex-1">{labels.outboxConflict}</span>
        <Link
          href={`/${document.documentElement.lang}/invitations/${invitationOf(conflict)}`}
          className={buttonVariants({ size: "sm" })}
        >
          {labels.open}
        </Link>
      </div>
    );
  }
  if (failed.length > 0) {
    return (
      <div role="status" className={card}>
        <span className="min-w-0 flex-1">{labels.outboxFailed}</span>
        {failed.some((op) => op.status === "failed") && (
          <Button size="sm" onClick={() => failed.forEach((op) => op.status === "failed" && void retryOp(op.id))}>
            {labels.retry}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => failed.forEach((op) => void discardOp(op.id))}>
          {labels.dismiss}
        </Button>
      </div>
    );
  }
  return null;
}

function invitationOf(op: OutboxOp): string {
  return String(op.payload.invitationId ?? "");
}

// The worker of a newer deploy, installed and waiting for this tab's permission to take over.
function useWaitingWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !SERVICE_WORKER_ENABLED) {
      setOfflineSaveState("unsupported");
      // Kill switch and local development: take down any worker a previous build left behind.
      if ("serviceWorker" in navigator) void removeWorkers();
      return;
    }
    const container = navigator.serviceWorker;

    let cancelled = false;
    let registrationRef: ServiceWorkerRegistration | null = null;
    const offer = (worker: ServiceWorker | null) => {
      // No controller means a first visit: the new worker takes the page on its own, nothing to offer.
      if (worker && container.controller && !cancelled) setWaiting(worker);
    };

    setOfflineSaveState("saving");
    if (isStandalone()) void requestPersistentStorage();

    const served = servedFromWorker();
    if (served === "cache") logOfflineEvent("opened_from_cache");
    else if (served === "fallback") logOfflineEvent("fallback_shown");

    // The send queue needs a worker in charge, not this registration: offline, a page opened from the
    // cache may fail to check /sw.js for updates while the worker it has is there all along.
    void container.ready.then(() => {
      if (!cancelled) startOutbox();
    });

    container
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        registrationRef = registration;
        offer(registration.waiting);
        // A new worker may already be installing when the page asks: the update check of the page load
        // itself can get there first.
        const watch = (installing: ServiceWorker | null) =>
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed") offer(installing);
          });
        watch(registration.installing);
        registration.addEventListener("updatefound", () => watch(registration.installing));
        return Promise.all([container.ready, pageLoaded()]);
      })
      .then(([registration]) => saveThisPage(registration.active))
      .then(({ saved, stored }) => {
        if (stored && pageKind() === "invitation") logOfflineEvent("invitation_saved");
        if (!cancelled) setOfflineSaveState(saved ? "saved" : "unknown");
      })
      .catch((error: unknown) => {
        // Private mode or a blocked worker: the site works as before, only without offline copies.
        if (isFaultOfOurs(error)) reportOfflineError(error, "register");
        if (!cancelled) setOfflineSaveState("unsupported");
      });

    const onWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === "SW_ERROR") reportServiceWorkerError(event.data.error, event.data.context ?? {});
    };
    container.addEventListener("message", onWorkerMessage);
    const onInstalled = () => logOfflineEvent("installed");
    window.addEventListener("appinstalled", onInstalled);

    // A first visit also changes controller, when the new worker claims the page: only a reload the
    // visitor asked for may follow.
    const onControllerChange = () => {
      if (!updateRequested || reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    container.addEventListener("controllerchange", onControllerChange);

    // Browsers look for a new worker on full page loads; a tab that stays open and navigates on the
    // client looks when the visitor comes back to it.
    const onVisible = () => {
      if (document.visibilityState === "visible") registrationRef?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      container.removeEventListener("controllerchange", onControllerChange);
      container.removeEventListener("message", onWorkerMessage);
      window.removeEventListener("appinstalled", onInstalled);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return waiting;
}

// Whether a failed registration is worth an issue in Sentry. Not when Firefox's private windows refuse
// with a SecurityError, nor when the network failed while the worker's script was being fetched (the
// next visit registers it); a bad status or MIME type of /sw.js, on the other hand, is ours to fix.
function isFaultOfOurs(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "SecurityError") return false;
  // Google's renderer (Googlebot, GoogleOther) stubs register() with a plain Error("Rejected"): crawlers
  // get no worker, by design.
  if (error instanceof Error && error.message === "Rejected") return false;
  if (!navigator.onLine) return false;
  return !(error instanceof Error && /unknown error occurred when fetching the script/i.test(error.message));
}

let updateRequested = false;
let reloaded = false;

function activate(worker: ServiceWorker) {
  // The reload follows in the controllerchange listener, once the new worker is in charge.
  updateRequested = true;
  worker.postMessage({ type: "SKIP_WAITING" });
}

function pageLoaded(): Promise<void> {
  if (document.readyState === "complete") return Promise.resolve();
  return new Promise((resolve) => window.addEventListener("load", () => resolve(), { once: true }));
}

type SaveResult = { saved: boolean; stored: boolean };

// Hands the worker what this page loaded and waits for its answer: whether the page is now stored,
// and whether it was stored just now rather than on an earlier visit.
function saveThisPage(worker: ServiceWorker | null): Promise<SaveResult> {
  const nothing: SaveResult = { saved: false, stored: false };
  if (!worker) return Promise.resolve(nothing);
  return new Promise((resolve) => {
    // A worker busy for this long (or one too old to answer) leaves the state as it was.
    setTimeout(() => resolve(nothing), 30_000);
    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent<Partial<SaveResult>>) =>
      resolve({ saved: event.data.saved === true, stored: event.data.stored === true });
    worker.postMessage({ type: "CACHE_URLS", urls: loadedUrls() }, [channel.port2]);
  });
}

// What this page fetched before the worker could see it: the page itself, its chunks, fonts and images.
function loadedUrls(): string[] {
  const resources = performance
    .getEntriesByType("resource")
    .map((entry) => entry.name)
    .filter((name) => name.startsWith(window.location.origin));
  return [window.location.origin + window.location.pathname + window.location.search, ...new Set(resources)];
}

async function removeWorkers() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
  if ("caches" in window) {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("tt-")).map((name) => caches.delete(name)));
  }
}
