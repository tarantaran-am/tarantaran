"use client";

import * as Sentry from "@sentry/nextjs";

// How offline support does in the wild, in Sentry: errors as issues tagged area=offline or
// area=service-worker, and usage as logs named offline.<event> (Explore → Logs, filter by message).
// Sentry runs on the production deployment only, so elsewhere these do nothing. What happens without
// a connection waits on the device and goes out once it is back (the offline transport in
// instrumentation-client.ts).

type OfflineEvent =
  /** A page opened from the cache, because the network failed or was too slow. */
  | "opened_from_cache"
  /** The offline page, for a page never saved. */
  | "fallback_shown"
  /** An invitation stored on this device for the first time. */
  | "invitation_saved"
  /** "Add to Home Screen" pressed: outcome accepted, dismissed or ios_hint. */
  | "install_prompt"
  /** The browser installed the site or an invitation on the home screen. */
  | "installed"
  /** Something done without a connection handed to the send queue: type rsvp, lead, favorite, invitation. */
  | "outbox_queued"
  /** A queued operation reached the server, waitedMinutes after it was queued. */
  | "outbox_sent"
  /** A queued operation refused for good (status closed, limited, invalid, conflict...) or given up on. */
  | "outbox_failed";

type Attributes = Record<string, string | number | boolean>;

export function logOfflineEvent(event: OfflineEvent, attributes: Attributes = {}) {
  Sentry.logger.info(`offline.${event}`, { area: "offline", kind: pageKind(), ...attributes });
}

export function reportOfflineError(error: unknown, step: string) {
  Sentry.captureException(error, { tags: { area: "offline", step } });
}

// An error the service worker passed on (src/app/sw.js/worker.js, report()).
export function reportServiceWorkerError(
  data: { name: string; message: string; stack?: string },
  context: Record<string, string | undefined>,
) {
  const error = new Error(data.message);
  error.name = data.name;
  if (data.stack) error.stack = data.stack;
  Sentry.captureException(error, {
    tags: { area: "service-worker", step: context.step ?? "unknown" },
    extra: context,
  });
}

export function pageKind(): "invitation" | "site" {
  return window.location.pathname.startsWith("/i/") ? "invitation" : "site";
}
