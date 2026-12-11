import { useTranslations } from "next-intl";
import { SearchField } from "@/shared/components/SearchField";
import { MarzFilter } from "@/features/catalog/MarzFilter";
import { VerifiedFilter } from "@/features/catalog/VerifiedFilter";

export function CatalogFilters({ marz, query, verified }: { marz: string; query: string; verified: boolean }) {
  const t = useTranslations("CatalogPage");

  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchField query={query} placeholder={t("filters.searchPlaceholder")} className="min-w-[220px] flex-1" />
      <MarzFilter marz={marz} />
      <VerifiedFilter verified={verified} />
    </div>
  );
}
