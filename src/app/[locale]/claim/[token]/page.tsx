import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getAccount, getAuthUser } from "@/features/auth/dal";
import { getClaimView } from "@/features/vendor-claim/claim";
import { ClaimScreen } from "@/features/vendor-claim/ClaimScreen";

// A personal link: nothing to index, and the link itself stays out of search results.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("VendorClaim");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function ClaimPage(props: PageProps<"/[locale]/claim/[token]">) {
  const [{ token }, locale, user, account] = await Promise.all([
    props.params,
    getLocale(),
    getAuthUser(),
    getAccount(),
  ]);
  const view = await getClaimView(token, account, locale);
  return <ClaimScreen token={token} view={view} user={user} />;
}
