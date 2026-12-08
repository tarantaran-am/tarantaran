import "server-only";
import { getTranslations } from "next-intl/server";
import type { OfflineLabels } from "@/shared/components/OfflineSupport";

// OfflineSupport's texts, for both root layouts: the site's in its locale, an invitation's in its own
// language. The {age} templates stay raw: the age is only known in the browser.
export async function offlineLabels(locale: string): Promise<OfflineLabels> {
  const t = await getTranslations({ locale, namespace: "Offline" });
  return {
    banner: t("banner"),
    bannerCached: t.raw("bannerCached") as string,
    cachedCopy: t.raw("cachedCopy") as string,
    reload: t("reload"),
    updateAvailable: t("updateAvailable"),
    update: t("update"),
    outboxAuth: t("outboxAuth"),
    signIn: t("signIn"),
    outboxFailed: t("outboxFailed"),
    retry: t("outboxRetry"),
    dismiss: t("outboxDismiss"),
    outboxConflict: t("outboxConflict"),
    open: t("outboxOpen"),
  };
}
