// Off in `next dev` (a worker caching chunks fights hot reload) and when NEXT_PUBLIC_SW_DISABLED=1:
// that is the kill switch. Set it and redeploy, and every browser that opens the site takes down its
// worker and deletes the caches, should a release of the worker ever misbehave (/sw.js then serves a
// worker that removes itself, see src/app/sw.js/route.ts).
export const SERVICE_WORKER_ENABLED =
  process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SW_DISABLED !== "1";

// The send queue alone (src/shared/lib/outbox.ts): with NEXT_PUBLIC_OUTBOX_DISABLED=1 forms, hearts and
// the builder send as they did before it, retried by Next.js while the tab stays open, and the rest of
// offline support stays. Operations devices queued before still go out from their workers.
export const OUTBOX_ENABLED = SERVICE_WORKER_ENABLED && process.env.NEXT_PUBLIC_OUTBOX_DISABLED !== "1";
