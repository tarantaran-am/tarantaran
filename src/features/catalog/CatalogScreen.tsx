import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "@/shared/components/SectionHeading";
import { Breadcrumbs } from "@/shared/components/Breadcrumbs";
import { VendorCard } from "@/shared/components/VendorCard";
import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { Pagination } from "@/shared/components/Pagination";
import { CatalogFilters } from "@/features/catalog/CatalogFilters";
import { getCatalogVendors } from "@/shared/lib/queries";
import { getCategories } from "@/shared/lib/categories";
import { getRequestLocale } from "@/i18n/locale";
import { flagParam, parseList, stringParam, type SearchParams } from "@/shared/lib/listing-params";
import { withQuery } from "@/shared/lib/url";
import { CatalogPlaces } from "@/features/wedding-places/CatalogPlaces";

export async function CatalogScreen({ searchParams: params }: { searchParams: SearchParams }) {
  const lang = await getRequestLocale();
  const t = await getTranslations("CatalogPage");
  const tCrumbs = await getTranslations("Breadcrumbs");
  const marz = stringParam(params.marz);
  const categoriesParam = stringParam(params.categories);
  const query = stringParam(params.q);
  const verified = flagParam(params.verified);
  const verifiedParam = verified ? 1 : undefined;

  const [allCategories, { vendors, page, total, totalPages }] = await Promise.all([
    getCategories(),
    getCatalogVendors(lang, { marz, categories: categoriesParam, query, verified, page: Number(params.page) }),
  ]);

  // Past the last page there is nothing to show: a 404, or search engines would keep endless empty pages.
  if (page > totalPages) notFound();

  const selectedCategorySlugs = parseList(categoriesParam);
  const selectedCategoryNames = allCategories
    .filter((c) => selectedCategorySlugs.includes(c.slug))
    .map((c) => c.namePlural);

  const pageHref = (p: number) =>
    withQuery("/catalog", {
      marz,
      categories: categoriesParam,
      q: query,
      verified: verifiedParam,
      page: p > 1 ? p : undefined,
    });

  return (
    <>
      <SectionHeading
        breadcrumbs={
          <Breadcrumbs locale={lang} items={[{ label: tCrumbs("home"), href: "/" }, { label: tCrumbs("catalog") }]} />
        }
        title={t("title")}
        description={t("description")}
      />

      <CatalogFilters marz={marz} query={query} verified={verified} />

      {selectedCategoryNames.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">{t("filters.categoriesLabel")}</span>
          <span className="text-xs text-foreground">{selectedCategoryNames.join(", ")}</span>
          <Link
            href={withQuery("/catalog", { marz, q: query, verified: verifiedParam })}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-3 w-3" />
            {t("filters.clearCategories")}
          </Link>
        </div>
      )}

      <p className="py-6 text-xs text-muted-foreground">{t("found", { count: total })}</p>

      {vendors.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {vendors.map((vendor, i) => (
            <VendorCard
              key={vendor.id}
              vendor={vendor}
              priority={i < 3}
              action={<FavoriteButton vendorId={vendor.id} />}
            />
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} buildHref={pageHref} />

      <CatalogPlaces />
    </>
  );
}
