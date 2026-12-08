import * as Sentry from "@sentry/nextjs";
import { isProductionDeployment } from "./shared/config/deployment";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: isProductionDeployment,
  tracesSampleRate: 0.1,
  // Without a connection, errors and logs wait in IndexedDB and go out once it is back: offline
  // support reports what happened while the site ran from its cache (src/shared/lib/offline-telemetry.ts).
  // flushAtStartup: what an earlier visit left in the queue goes out as soon as the site opens again.
  transport: (options: Parameters<typeof Sentry.makeFetchTransport>[0]) =>
    Sentry.makeBrowserOfflineTransport(Sentry.makeFetchTransport)({ ...options, flushAtStartup: true }),
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
