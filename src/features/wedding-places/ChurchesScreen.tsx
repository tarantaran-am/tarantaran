import { getTranslations } from "next-intl/server";
import { getRequestLocale } from "@/i18n/locale";
import { Container } from "@/shared/components/container";
import { JsonLd } from "@/shared/components/JsonLd";
import { PageHeader } from "@/shared/components/PageHeader";
import { MARZES, type MarzSlug } from "@/shared/config/marz";
import { CHURCHES } from "./churches";
import { GuideArticle, GuideCta, GuideFaq, GuideStats, placesJsonLd } from "./GuideSections";
import { PlacesExplorer, type PlaceView } from "./PlacesExplorer";
import { explorerLabels } from "./labels";

const SEO_KEYS = ["city", "etchmiadzin", "mountains", "practical"] as const;
const FAQ_KEYS = ["cost", "registry", "booking", "photo", "documents"] as const;

export async function ChurchesScreen() {
  const [locale, t, tPlaces, tMarz] = await Promise.all([
    getRequestLocale(),
    getTranslations("ChurchesPage"),
    getTranslations("WeddingPlaces"),
    getTranslations("Marz"),
  ]);

  // Yerevan first, then the regions in their usual order; within a region, as listed.
  const sorted = [...CHURCHES].sort((a, b) => MARZES.indexOf(a.marz) - MARZES.indexOf(b.marz));
  const places: PlaceView[] = sorted.map((church) => ({
    id: church.id,
    marz: church.marz,
    name: church.name[locale],
    locality: church.locality[locale],
    address: church.address?.[locale],
    phone: church.phone,
    coords: church.coords,
    note: church.note?.[locale],
    badge: church.unesco ? tPlaces("unesco") : undefined,
    meta: [tPlaces(`kind.${church.kind}`), church.century && tPlaces("century", { c: church.century })]
      .filter(Boolean)
      .join(" · "),
  }));

  const marzNames = Object.fromEntries(MARZES.map((slug) => [slug, tMarz(slug)])) as Record<MarzSlug, string>;

  return (
    <>
      <JsonLd data={placesJsonLd({ places, type: "Church", path: "/wedding-churches", locale, name: t("title") })} />
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description", { count: places.length })} />
      <GuideStats
        items={[
          { value: places.length, label: t("stats.churches") },
          { value: new Set(places.map((p) => p.marz)).size, label: t("stats.marzes") },
          { value: CHURCHES.filter((c) => c.unesco).length, label: t("stats.unesco") },
        ]}
      />

      <Container className="pb-24 md:pb-32">
        <PlacesExplorer places={places} marzNames={marzNames} labels={explorerLabels(tPlaces)} />
        <p className="mt-8 text-[11px] text-muted-foreground">{tPlaces("attribution")}</p>
      </Container>

      <GuideArticle namespace="ChurchesPage" keys={SEO_KEYS} />
      <GuideFaq namespace="ChurchesPage" keys={FAQ_KEYS} />
      <GuideCta namespace="ChurchesPage" />
    </>
  );
}
