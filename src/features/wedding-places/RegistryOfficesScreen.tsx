import { getTranslations } from "next-intl/server";
import { MapPin, Navigation, Phone } from "lucide-react";
import { getRequestLocale } from "@/i18n/locale";
import { Container } from "@/shared/components/container";
import { Eyebrow } from "@/shared/components/eyebrow";
import { JsonLd } from "@/shared/components/JsonLd";
import { PageHeader } from "@/shared/components/PageHeader";
import { buttonVariants } from "@/shared/components/ui/button";
import { MARZES, type MarzSlug } from "@/shared/config/marz";
import { REGISTRY_OFFICES } from "./registry-offices";
import { GuideArticle, GuideCta, GuideFaq, GuideStats, placesJsonLd } from "./GuideSections";
import { PlacesExplorer, type PlaceView } from "./PlacesExplorer";
import { explorerLabels } from "./labels";

const SEO_KEYS = ["apply", "documents", "ceremony", "church"] as const;
const FAQ_KEYS = ["anyOffice", "wait", "foreigners", "church", "contacts"] as const;

export async function RegistryOfficesScreen() {
  const [locale, t, tPlaces, tMarz] = await Promise.all([
    getRequestLocale(),
    getTranslations("RegistryOfficesPage"),
    getTranslations("WeddingPlaces"),
    getTranslations("Marz"),
  ]);

  const places: PlaceView[] = REGISTRY_OFFICES.map((office) => ({
    id: office.id,
    marz: office.marz,
    name: office.name[locale],
    locality: office.featured ? office.locality[locale] : tPlaces("office"),
    address: office.address?.[locale],
    phone: office.phone,
    coords: office.coords,
    featured: office.featured,
  }));

  const marzNames = Object.fromEntries(MARZES.map((slug) => [slug, tMarz(slug)])) as Record<MarzSlug, string>;
  const palace = places.find((place) => place.featured);
  // Search engines get a full name, e.g. "Civil registry office — Abovyan".
  const ldPlaces = places.map((place) =>
    place.featured ? place : { ...place, name: `${tPlaces("office")} — ${place.name}`, locality: place.name },
  );

  return (
    <>
      <JsonLd
        data={placesJsonLd({
          places: ldPlaces,
          type: "GovernmentOffice",
          path: "/registry-offices",
          locale,
          name: t("title"),
        })}
      />
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description", { count: places.length })} />
      <GuideStats
        items={[
          { value: places.length, label: t("stats.offices") },
          { value: new Set(places.map((p) => p.marz)).size, label: t("stats.marzes") },
          { value: places.filter((p) => p.marz === "yerevan").length, label: t("stats.yerevan") },
        ]}
      />

      {palace && (
        <Container className="pb-14 md:pb-16">
          <div className="relative overflow-hidden rounded-[28px] bg-foreground p-8 text-background md:p-12">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -right-6 font-serif text-[180px] leading-none text-background/[0.06] select-none md:text-[260px]"
            >
              ∞
            </span>
            <div className="relative grid gap-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-end">
              <div>
                <Eyebrow className="mb-4 text-background/60">{t("featured.eyebrow")}</Eyebrow>
                <h2 className="font-serif text-[length:var(--text-section-sm)] leading-[1.1]">{palace.name}</h2>
                <p className="mt-4 max-w-lg text-sm leading-relaxed text-background/75">{t("featured.text")}</p>
              </div>
              <div className="flex flex-col gap-3 text-sm text-background/80">
                {palace.address && (
                  <span className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="size-4 shrink-0" />
                    {palace.address}
                  </span>
                )}
                {palace.phone && (
                  <a
                    href={`tel:${palace.phone.replace(/\s/g, "")}`}
                    className="flex w-fit items-center gap-2 hover:text-background"
                  >
                    <Phone aria-hidden="true" className="size-4 shrink-0" />
                    {palace.phone}
                  </a>
                )}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${palace.coords[0]}%2C${palace.coords[1]}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "outline",
                    size: "lg",
                    className:
                      "mt-2 w-fit border-background/30 bg-transparent text-background hover:bg-background/10 hover:text-background",
                  })}
                >
                  <Navigation aria-hidden="true" />
                  {tPlaces("route")}
                </a>
              </div>
            </div>
          </div>
        </Container>
      )}

      <Container className="pb-24 md:pb-32">
        <PlacesExplorer places={places} marzNames={marzNames} labels={explorerLabels(tPlaces)} />
        <p className="mt-8 text-[11px] text-muted-foreground">{tPlaces("attribution")}</p>
      </Container>

      <GuideArticle namespace="RegistryOfficesPage" keys={SEO_KEYS} />
      <GuideFaq namespace="RegistryOfficesPage" keys={FAQ_KEYS} />
      <GuideCta namespace="RegistryOfficesPage" />
    </>
  );
}
