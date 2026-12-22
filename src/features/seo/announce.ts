import "server-only";
import { after } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getPathname } from "@/i18n/navigation";
import { isProductionDeployment } from "@/shared/config/deployment";
import { SITE_URL } from "@/shared/config/seo";
import { INDEXNOW_LOCALES, submitToIndexNow } from "./indexnow";

// Tells search engines that these pages appeared, changed or are gone. `paths` have no language in them. Runs
// after the response, and a failure only goes to Sentry: the crawler finds the pages later anyway.
export function announcePages(paths: string[]): void {
  if (!isProductionDeployment || paths.length === 0) return;
  const urls = paths.flatMap((path) =>
    INDEXNOW_LOCALES.map((locale) => new URL(getPathname({ href: path, locale }), SITE_URL).toString()),
  );
  after(() => submitToIndexNow(urls).catch((error) => Sentry.captureException(error)));
}
