import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getRequestLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/shared/components/PageHeader";
import { Container } from "@/shared/components/container";
import { buttonVariants } from "@/shared/components/ui/button";
import { ReloadButton } from "./ReloadButton";
import { SavedPages } from "./SavedPages";

// Not a page people visit: the service worker stores it on install and shows it for a page that was
// never saved, under that page's own address, so "try again" reloads what the visitor asked for.
export const dynamic = "force-static";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Offline");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function OfflinePage() {
  const [t, tBrand, locale] = await Promise.all([
    getTranslations("Offline"),
    getTranslations("Brand"),
    getRequestLocale(),
  ]);

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Container className="pb-24 md:pb-32">
        <div className="flex gap-4">
          <ReloadButton className={buttonVariants()}>{t("retry")}</ReloadButton>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            {t("home")}
          </Link>
        </div>
        <SavedPages
          locale={locale}
          // What the root layout's title template ("%s — <brand>") adds to every page's title.
          titleSuffix={` — ${tBrand("name")}`}
          labels={{
            title: t("savedTitle"),
            empty: t("savedEmpty"),
            savedAt: t.raw("savedAt") as string,
            invitation: t("savedInvitation"),
          }}
        />
      </Container>
    </>
  );
}
