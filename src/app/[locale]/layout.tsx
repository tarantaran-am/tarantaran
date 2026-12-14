import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { Analytics } from "@vercel/analytics/next";
import { getTranslations } from "next-intl/server";
import { offlineLabels } from "@/shared/lib/offline-labels";
import "../globals.css";
import { routing } from "@/i18n/routing";
import { fontVariables } from "@/app/fonts";
import { isProductionDeployment } from "@/shared/config/deployment";
import { SITE_URL, localizedOpenGraph } from "@/shared/config/seo";
import { Header } from "@/shared/components/Header";
import { Footer } from "@/shared/components/Footer";
import { OfflineSupport } from "@/shared/components/OfflineSupport";
import { cn } from "cn";

// No timed revalidation: pages are rebuilt on deploy, and admin edits refresh them through
// refreshPublicPages(). A timer only made crawlers trigger rebuilds of unchanged pages.

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await localeParam();
  if (!hasLocale(routing.locales, locale)) return {};

  const [t, tBrand] = await Promise.all([getTranslations("Metadata"), getTranslations("Brand")]);

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("title"),
      template: `%s — ${tBrand("name")}`,
    },
    description: t("description"),
    openGraph: await localizedOpenGraph(),
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await localeParam();

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <html lang={locale} className={cn("h-full antialiased", fontVariables)}>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <NextIntlClientProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </NextIntlClientProvider>
        <OfflineSupport labels={await offlineLabels(locale)} />
        {/* Cookieless page view stats in Vercel; only production, so previews and local runs don't count. */}
        {isProductionDeployment && <Analytics />}
      </body>
    </html>
  );
}
