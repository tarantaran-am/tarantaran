import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { ChatLinks } from "@/shared/components/ChatLinks";
import { AuthShell } from "@/features/auth/AuthShell";
import { LegalNote } from "@/features/auth/LegalNote";
import { SignInOptions } from "@/features/auth/SignInOptions";
import { SignOutForm } from "@/features/auth/SignOutForm";
import type { AuthUser } from "@/features/auth/dal";
import { cn } from "cn";
import { SITE_URL } from "@/shared/config/seo";
import { confirmClaim } from "./actions";
import type { ClaimPreview, ClaimView } from "./claim";
import { CopyLinkButton } from "./CopyLinkButton";
import { RememberClaim } from "./RememberClaim";
import { claimUrl } from "./token";

// The page a vendor's personal link opens: sign in, then confirm the card is theirs. Taking it over
// waits for that click, so the admin, or a link preview in a chat, opening it changes nothing.
// In an app's own browser (`inApp`) signing in would fail, so the page only asks to open it elsewhere.
export async function ClaimScreen({
  token,
  view,
  user,
  inApp,
}: {
  token: string;
  view: ClaimView;
  user: AuthUser | null;
  inApp: boolean;
}) {
  const [t, tAuth, locale] = await Promise.all([getTranslations("VendorClaim"), getTranslations("Auth"), getLocale()]);
  const shell = { imageAlt: tAuth("imageAlt"), caption: tAuth("caption"), eyebrow: t("eyebrow") };

  if (view.kind === "invalid") {
    return (
      <AuthShell {...shell} title={t("invalid.title")} description={t("invalid.description")}>
        <div className="flex flex-col gap-6">
          <ChatLinks />
          {user && (
            <Link href="/account" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}>
              {t("openAccount")}
            </Link>
          )}
        </div>
      </AuthShell>
    );
  }

  const name = view.card.name;

  if (!user && inApp) {
    const url = claimUrl(SITE_URL, token, locale);
    return (
      <AuthShell {...shell} title={t("title")} description={t("inApp.description")}>
        <div className="flex flex-col gap-6">
          <CardPreview card={view.card} />
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm break-all text-foreground select-all">{url}</p>
          <CopyLinkButton
            url={url}
            labels={{ idle: t("inApp.copy"), copied: t("inApp.copied"), failed: t("inApp.failed") }}
          />
          <p className="text-sm leading-relaxed text-muted-foreground">{t("inApp.hint")}</p>
        </div>
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell {...shell} title={t("title")} description={t("signIn.description", { name })}>
        <div className="flex flex-col gap-8">
          <RememberClaim token={token} />
          <CardPreview card={view.card} />
          <SignInOptions locale={locale} />
          <LegalNote />
        </div>
      </AuthShell>
    );
  }

  const signOut = (
    <SignOutForm locale={locale}>
      <button
        type="submit"
        className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        {t("otherAccount")}
      </button>
    </SignOutForm>
  );

  if (view.kind === "couple" || view.kind === "taken") {
    return (
      <AuthShell
        {...shell}
        title={t(`${view.kind}.title`)}
        description={t(`${view.kind}.description`, { email: user.email, name })}
      >
        <div className="flex flex-col gap-6">
          <CardPreview card={view.card} />
          <ChatLinks />
          {signOut}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell {...shell} title={t("title")} description={t("confirm.description", { name, email: user.email })}>
      <div className="flex flex-col gap-6">
        <CardPreview card={view.card} />
        <form action={confirmClaim}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" size="lg" className="h-12 w-full text-[15px]">
            {t("confirm.submit")}
          </Button>
        </form>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("confirm.hint")}</p>
        {signOut}
      </div>
    </AuthShell>
  );
}

async function CardPreview({ card }: { card: ClaimPreview }) {
  const tCategory = await getTranslations("Category");
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border p-3">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
        {card.cover && <Image src={card.cover} alt="" fill sizes="64px" className="object-cover" />}
      </div>
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{card.name}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{tCategory(`${card.category}.name`)}</p>
      </div>
    </div>
  );
}
