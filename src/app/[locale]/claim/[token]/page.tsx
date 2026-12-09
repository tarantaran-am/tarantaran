import type { Metadata } from "next";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { getAccount, getAuthUser } from "@/features/auth/dal";
import { getClaimView } from "@/features/vendor-claim/claim";
import { ClaimScreen } from "@/features/vendor-claim/ClaimScreen";
import { isInAppBrowser } from "@/features/vendor-claim/in-app-browser";

// A personal link: nothing to index, and the link itself stays out of search results.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("VendorClaim");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function ClaimPage(props: PageProps<"/[locale]/claim/[token]">) {
  const [{ token }, locale, user, account, requestHeaders] = await Promise.all([
    props.params,
    getLocale(),
    getAuthUser(),
    getAccount(),
    headers(),
  ]);
  const view = await getClaimView(token, account, locale);
  const inApp = isInAppBrowser(requestHeaders.get("user-agent"));
  return <ClaimScreen token={token} view={view} user={user} inApp={inApp} />;
}
