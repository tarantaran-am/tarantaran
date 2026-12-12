import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link, getPathname } from "@/i18n/navigation";
import { Container } from "@/shared/components/container";
import { Eyebrow } from "@/shared/components/eyebrow";
import { FaqList, faqJsonLd } from "@/shared/components/FaqList";
import { JsonLd } from "@/shared/components/JsonLd";
import { buttonVariants } from "@/shared/components/ui/button";
import { SITE_URL } from "@/shared/config/seo";
import type { Locale } from "@/shared/model/types";
import type { PlaceView } from "./PlacesExplorer";

const linkClass = "text-foreground underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground";

// Tags the FAQ answers may use to link to other pages.
export const answerLinks = {
  registry: (chunks: ReactNode) => (
    <Link href="/registry-offices" className={linkClass}>
      {chunks}
    </Link>
  ),
  churches: (chunks: ReactNode) => (
    <Link href="/wedding-churches" className={linkClass}>
      {chunks}
    </Link>
  ),
  photographers: (chunks: ReactNode) => (
    <Link href="/catalog/photographers" className={linkClass}>
      {chunks}
    </Link>
  ),
  article: (chunks: ReactNode) => (
    <Link href="/blog/church-ceremony" className={linkClass}>
      {chunks}
    </Link>
  ),
};

const stripTags = (text: string) => text.replace(/<\/?[a-z]+>/g, "");

export function GuideStats({ items }: { items: { value: number; label: string }[] }) {
  return (
    <Container className="pb-14 md:pb-16">
      <div className="flex flex-wrap gap-10 border-t border-border pt-8 md:gap-16">
        {items.map((item) => (
          <div key={item.label}>
            <div className="font-serif text-[length:var(--text-section-sm)] leading-none text-foreground">
              {item.value}
            </div>
            <div className="mt-2 text-[11px] text-muted-foreground">{item.label}</div>
          </div>
        ))}
      </div>
    </Container>
  );
}

// The text for search engines, laid out as a numbered two-column article.
export async function GuideArticle({ namespace, keys }: { namespace: string; keys: readonly string[] }) {
  const t = await getTranslations(namespace);
  return (
    <section className="border-t border-border py-24 md:py-32">
      <Container>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.618fr)] lg:gap-24">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow className="mb-4">{t("seo.eyebrow")}</Eyebrow>
            <h2 className="font-serif text-[length:var(--text-section)] leading-[1.1] text-foreground">
              {t("seo.title")}
            </h2>
          </div>
          <ol className="flex flex-col">
            {keys.map((key, index) => (
              <li
                key={key}
                className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 border-t border-border py-8 first:border-t-0 first:pt-0 md:grid-cols-[3.5rem_minmax(0,1fr)]"
              >
                <span className="font-serif text-2xl leading-none text-primary/70 md:text-3xl">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="mb-3 text-[17px] font-medium text-foreground">{t(`seo.items.${key}.title`)}</h3>
                  <p className="text-[15px] leading-relaxed text-foreground/80">{t(`seo.items.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}

export async function GuideFaq({ namespace, keys }: { namespace: string; keys: readonly string[] }) {
  const t = await getTranslations(namespace);
  const jsonLd = faqJsonLd(
    keys.map((key) => ({
      question: t(`faq.items.${key}.q`),
      answer: stripTags(t.raw(`faq.items.${key}.a`) as string),
    })),
  );
  return (
    <section className="pb-24 md:pb-32">
      <JsonLd data={jsonLd} />
      <Container>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.618fr)] lg:gap-24">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow className="mb-4">{t("faq.eyebrow")}</Eyebrow>
            <h2 className="font-serif text-[length:var(--text-section-sm)] leading-[1.15] text-foreground">
              {t("faq.title")}
            </h2>
          </div>
          <FaqList
            items={keys.map((key) => ({
              id: key,
              question: t(`faq.items.${key}.q`),
              answer: t.rich(`faq.items.${key}.a`, answerLinks),
            }))}
          />
        </div>
      </Container>
    </section>
  );
}

export async function GuideCta({ namespace }: { namespace: string }) {
  const t = await getTranslations(namespace);
  return (
    <Container className="pb-24 md:pb-32">
      <div className="flex flex-col gap-6 rounded-[20px] bg-muted p-8 md:flex-row md:items-center md:justify-between md:p-10">
        <div>
          <h2 className="mb-2 font-serif text-2xl text-foreground">{t("cta.title")}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("cta.desc")}</p>
        </div>
        <Link href="/catalog" className={buttonVariants({ size: "lg" })}>
          {t("cta.button")}
        </Link>
      </div>
    </Container>
  );
}

// schema.org list of the places, with coordinates, for search engines.
export function placesJsonLd({
  places,
  type,
  path,
  locale,
  name,
}: {
  places: PlaceView[];
  type: "Church" | "GovernmentOffice";
  path: string;
  locale: Locale;
  name: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: new URL(getPathname({ href: path, locale }), SITE_URL).toString(),
    numberOfItems: places.length,
    itemListElement: places.map((place, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": type,
        name: place.name,
        ...(place.phone ? { telephone: place.phone } : {}),
        address: {
          "@type": "PostalAddress",
          addressCountry: "AM",
          addressLocality: place.locality,
          ...(place.address ? { streetAddress: place.address } : {}),
        },
        geo: { "@type": "GeoCoordinates", latitude: place.coords[0], longitude: place.coords[1] },
      },
    })),
  };
}
