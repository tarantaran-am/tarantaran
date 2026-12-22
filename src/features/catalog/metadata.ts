import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCategory } from "@/shared/lib/categories";
import { flagParam, listingAddress, stringParam, type SearchParams } from "@/shared/lib/listing-params";
import { withCallToAction } from "@/shared/lib/meta-text";
import { getVendorCountByCategory } from "@/shared/lib/queries";
import { localizedAlternates, localizedOpenGraph } from "@/shared/config/seo";

export async function getCategoryMetadata(categorySlug: string, searchParams: SearchParams): Promise<Metadata> {
  const category = await getCategory(categorySlug);
  if (!category) return {};
  const [t, counts] = await Promise.all([getTranslations("CategoryPage"), getVendorCountByCategory()]);
  // The place is only in the <title>: the heading on the page stays true whatever the marz filter shows.
  const title = t("metaTitle", { title: category.title });
  const description = withCallToAction(
    t("metaDescription", { title, count: counts[category.slug] ?? 0 }),
    t("metaCall"),
  );
  return listingMetadata({
    path: `/catalog/${categorySlug}`,
    searchParams,
    filtered: Boolean(stringParam(searchParams.marz)) || flagParam(searchParams.verified),
    title,
    description,
    images: [category.cover],
  });
}

export async function getCatalogMetadata(searchParams: SearchParams): Promise<Metadata> {
  const t = await getTranslations("CatalogPage");
  return listingMetadata({
    path: "/catalog",
    searchParams,
    filtered:
      ["marz", "categories", "q"].some((key) => stringParam(searchParams[key])) || flagParam(searchParams.verified),
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

// A page of a listing is a page of its own for search engines, so the vendors it links to count. A filtered
// listing isn't: any combination of filters points to the whole listing.
async function listingMetadata({
  path,
  searchParams,
  filtered,
  title,
  description,
  images,
}: {
  path: string;
  searchParams: SearchParams;
  filtered: boolean;
  title: string;
  description: string;
  images?: string[];
}): Promise<Metadata> {
  const t = await getTranslations("Pagination");
  const address = listingAddress(path, { page: searchParams.page, filtered });
  const pageTitle = address.page > 1 ? t("metaTitle", { title, page: address.page }) : title;
  return {
    title: pageTitle,
    description,
    ...(await localizedAlternates(address.path)),
    openGraph: await localizedOpenGraph(address.path, { title: pageTitle, description, images }),
  };
}
