import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { authPageMetadata } from "@/features/auth/metadata";
import { ConfirmScreen } from "@/features/auth/ConfirmScreen";
import { isClaimToken } from "@/features/vendor-claim/token";

export const generateMetadata = authPageMetadata("confirm");

export default async function ConfirmPage(props: PageProps<"/[locale]/login/confirm">) {
  const { token_hash: tokenHash, claim } = await props.searchParams;
  if (typeof tokenHash === "string" && tokenHash)
    return (
      <ConfirmScreen tokenHash={tokenHash} claim={typeof claim === "string" && isClaimToken(claim) ? claim : null} />
    );
  redirect({ href: "/login", locale: await getLocale() });
}
