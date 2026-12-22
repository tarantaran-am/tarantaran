import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getRequestLocale } from "@/i18n/locale";
import { getVendor } from "@/shared/lib/queries";
import { isCategory } from "@/shared/config/category";
import { MARZES } from "@/shared/config/marz";
import { localizedAlternates, localizedOpenGraph } from "@/shared/config/seo";
import { titleWithinLimit, withCallToAction } from "@/shared/lib/meta-text";
import type { Vendor } from "@/shared/model/types";

// Descriptions shorter than this ("Music is life") get the headline, what the vendor does and where, before them.
const MIN_DESCRIPTION = 80;

type HeadlineValues = { name: string; role: string; where: string };

async function headlineValues(vendor: Vendor): Promise<HeadlineValues> {
  const [tCategory, tWhere] = await Promise.all([getTranslations("Category"), getTranslations("MarzIn")]);
  const [firstMarz] = vendor.marzes;
  const where = !firstMarz
    ? tWhere("armenia")
    : vendor.marzes.length >= MARZES.length
      ? tWhere("all")
      : tWhere(firstMarz);
  return { name: vendor.name, role: tCategory(`${vendor.categorySlug}.vendorRole`), where };
}

// "Zohrabyan Photography, wedding photographer in Yerevan": the title, and the alt text of the vendor's photos.
export async function getVendorHeadline(vendor: Vendor): Promise<string> {
  const t = await getTranslations("VendorPage");
  return t("metaTitle", await headlineValues(vendor));
}

// Venues are searched by name plus "photo", "address" or "phone", so the title says which of these the page has.
function venueTitle(
  t: Awaited<ReturnType<typeof getTranslations<"VendorPage">>>,
  vendor: Vendor,
  values: HeadlineValues,
): string {
  const facts = [
    vendor.photos.length > 0 && t("metaFacts.photos"),
    vendor.address && t("metaFacts.address"),
    vendor.phone && t("metaFacts.phone"),
  ].filter(Boolean);
  return facts.length > 0
    ? t("metaTitleVenueWith", { ...values, facts: facts.join(", ") })
    : t("metaTitleVenue", values);
}

export async function getVendorMetadata(categorySlug: string, slug: string): Promise<Metadata> {
  if (!isCategory(categorySlug)) return {};
  const vendor = await getVendor(categorySlug, slug, await getRequestLocale());
  if (!vendor) return {};

  const [t, values] = await Promise.all([getTranslations("VendorPage"), headlineValues(vendor)]);
  const path = `/catalog/${categorySlug}/${slug}`;
  const title = vendor.categorySlug === "venues" ? venueTitle(t, vendor, values) : t("metaTitle", values);
  const about =
    vendor.description.length < MIN_DESCRIPTION ? `${t("metaLead", values)} ${vendor.description}` : vendor.description;
  const description = withCallToAction(about, t("metaCall"), t("metaStop"));

  return {
    title: titleWithinLimit(title),
    description,
    ...(await localizedAlternates(path)),
    openGraph: await localizedOpenGraph(path, {
      title,
      description,
      images: vendor.photos.length > 0 ? vendor.photos : undefined,
    }),
  };
}
