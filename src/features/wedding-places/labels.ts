import type { getTranslations } from "next-intl/server";
import type { ExplorerLabels } from "./PlacesExplorer";

type PlacesTranslator = Awaited<ReturnType<typeof getTranslations<"WeddingPlaces">>>;

export function explorerLabels(t: PlacesTranslator): ExplorerLabels {
  return {
    all: t("all"),
    yerevanInset: t("yerevanInset"),
    route: t("route"),
    openInMaps: t("openInMaps"),
    // The explorer fills in the number itself as the filter changes.
    count: t.raw("count") as string,
    mapAria: t("mapAria"),
  };
}
