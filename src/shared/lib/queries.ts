import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/shared/lib/db";
import {
  Prisma,
  type Category as CategoryEnum,
  type Cuisine,
  type Marz,
  type OutreachStatus,
} from "@/generated/prisma/client";
import { normalizePage, normalizeQuery, parseList } from "@/shared/lib/listing-params";
import { rotationOrder, rotationSeed } from "@/shared/lib/vendor-rotation";
import { isMarz, type MarzSlug } from "@/shared/config/marz";
import { isCategory, type CategorySlug } from "@/shared/config/category";
import type { CuisineSlug } from "@/shared/config/cuisine";
import { SOCIAL_NETWORKS, socialUrl } from "@/shared/config/social";
import type { Locale, Vendor } from "@/shared/model/types";
import { VERIFIED_VENDOR } from "@/shared/lib/vendor-status";
import { getShownVendorWhere } from "@/shared/lib/site-settings";
import { VENDOR_COUNTS_TAG, VENDOR_PATHS_TAG, VENDOR_TOTAL_TAG, vendorTag } from "@/shared/lib/vendor-cache-tags";

type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const _marzMatchesSchema: Exact<MarzSlug, Marz> = true;
void _marzMatchesSchema;
const _categoryMatchesSchema: Exact<CategorySlug, CategoryEnum> = true;
void _categoryMatchesSchema;
const _cuisineMatchesSchema: Exact<CuisineSlug, Cuisine> = true;
void _cuisineMatchesSchema;

export type { Locale };

type Trilingual = {
  hy?: string | null;
  ru: string;
  en?: string | null;
};

// The queries behind cached pages keep their results in the Next.js data cache under a tag (see
// vendor-cache-tags.ts), and admin edits expire the tags. That cache outlives a deploy, so the build is
// part of the key: new code never reads results shaped by the old one.
const CACHE_KEY = ["vendors", process.env.NEXT_PUBLIC_APP_VERSION ?? "dev"];

function pick(v: Trilingual, locale: Locale): string {
  const value = locale === "hy" ? v.hy : locale === "en" ? v.en : v.ru;
  return value?.trim() ? value : v.ru;
}

type PhotoRow = { blobUrl: string; isCover: boolean };

type VendorRow = {
  id: string;
  slug: string;
  nameHy: string | null;
  nameRu: string;
  nameEn: string | null;
  descriptionHy: string | null;
  descriptionRu: string;
  descriptionEn: string | null;
  marzes: Marz[];
  address: string | null;
  phone: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  telegram: string | null;
  whatsapp: string | null;
  website: string | null;
  capacity: number | null;
  guestPriceFrom: number | null;
  guestPriceTo: number | null;
  cuisines: Cuisine[];
  parking: boolean | null;
  outdoor: boolean | null;
  latitude: number | null;
  longitude: number | null;
  category: CategoryEnum;
  extraCategories: CategoryEnum[];
  outreachStatus: OutreachStatus;
  claimToken: string | null;
  photos: PhotoRow[];
};

const vendorSelect = {
  id: true,
  slug: true,
  nameHy: true,
  nameRu: true,
  nameEn: true,
  descriptionHy: true,
  descriptionRu: true,
  descriptionEn: true,
  marzes: true,
  address: true,
  phone: true,
  instagram: true,
  facebook: true,
  tiktok: true,
  telegram: true,
  whatsapp: true,
  website: true,
  capacity: true,
  guestPriceFrom: true,
  guestPriceTo: true,
  cuisines: true,
  parking: true,
  outdoor: true,
  latitude: true,
  longitude: true,
  category: true,
  extraCategories: true,
  outreachStatus: true,
  // Read only to tell whether the card has an owner; the token itself never leaves toVendor.
  claimToken: true,
  photos: {
    where: { isApproved: true },
    orderBy: { sortOrder: "asc" },
    select: { blobUrl: true, isCover: true },
  },
} as const;

function toVendor(row: VendorRow, locale: Locale): Vendor {
  const cover = row.photos.find((p) => p.isCover)?.blobUrl ?? row.photos[0]?.blobUrl ?? "";

  return {
    id: row.id,
    slug: row.slug,
    categorySlug: row.category,
    extraCategorySlugs: row.extraCategories,
    name: pick({ hy: row.nameHy, ru: row.nameRu, en: row.nameEn }, locale),
    marzes: row.marzes,
    address: row.address ?? "",
    description: pick({ hy: row.descriptionHy, ru: row.descriptionRu, en: row.descriptionEn }, locale),
    phone: row.phone ?? "",
    socials: Object.fromEntries(
      SOCIAL_NETWORKS.map((network) => [network, row[network] ? socialUrl(network, row[network]) : undefined]).filter(
        ([, url]) => url,
      ),
    ),
    cover,
    photos: row.photos.map((p) => p.blobUrl),
    venue: {
      capacity: row.capacity,
      priceFrom: row.guestPriceFrom,
      priceTo: row.guestPriceTo,
      cuisines: row.cuisines,
      parking: row.parking,
      outdoor: row.outdoor,
      coords: row.latitude !== null && row.longitude !== null ? [row.latitude, row.longitude] : null,
    },
    isVerified: row.outreachStatus === "agreed",
    // No owner yet (an owned card has no personal link) and not confirmed: "Is this your page?" is shown.
    canClaim: row.outreachStatus !== "agreed" && row.claimToken !== null,
  };
}

export const getVendorCountByCategory = cache(
  unstable_cache(
    async (): Promise<Partial<Record<CategorySlug, number>>> => {
      const rows = await prisma.vendor.findMany({
        where: await getShownVendorWhere(),
        select: { category: true, extraCategories: true },
      });
      const counts: Partial<Record<CategorySlug, number>> = {};
      for (const row of rows) {
        for (const category of [row.category, ...row.extraCategories]) counts[category] = (counts[category] ?? 0) + 1;
      }
      return counts;
    },
    [...CACHE_KEY, "counts"],
    { tags: [VENDOR_COUNTS_TAG] },
  ),
);

export const getPublishedVendorCount = cache(
  unstable_cache(
    async (): Promise<number> => prisma.vendor.count({ where: await getShownVendorWhere() }),
    [...CACHE_KEY, "total"],
    {
      tags: [VENDOR_TOTAL_TAG],
    },
  ),
);

export type VendorFilters = {
  marz?: string;
  verified?: boolean;
  page?: number;
};

const verifiedWhere = (verified: boolean | undefined): Prisma.VendorWhereInput => (verified ? VERIFIED_VENDOR : {});

export type VendorPage = {
  vendors: Vendor[];
  page: number;
  totalPages: number;
  total: number;
};

export const PAGE_SIZE = 24;

function marzWhere(marz: string | undefined): Prisma.VendorWhereInput {
  const values = parseList(marz);
  return values.length > 0 ? { marzes: { hasSome: values.filter(isMarz) } } : {};
}

// A vendor is listed in its own category and in its extra ones. Wrapped in AND so a search's own OR doesn't replace it.
function inCategories(slugs: CategorySlug[]): Prisma.VendorWhereInput {
  return { AND: [{ OR: [{ category: { in: slugs } }, { extraCategories: { hasSome: slugs } }] }] };
}

function categoriesWhere(categories: string | undefined): Prisma.VendorWhereInput {
  const slugs = parseList(categories).filter(isCategory);
  return slugs.length > 0 ? inCategories(slugs) : {};
}

async function findVendorPage(
  where: Prisma.VendorWhereInput,
  locale: Locale,
  requestedPage: number | undefined,
): Promise<VendorPage> {
  const page = normalizePage(requestedPage);
  // The rotation order can't be expressed in Prisma's orderBy, so rank the matching ids here and load only the page.
  const found = await prisma.vendor.findMany({ where, select: { id: true, outreachStatus: true } });
  const candidates = found.map((row) => ({ id: row.id, isVerified: row.outreachStatus === "agreed" }));
  const total = candidates.length;
  const pageIds = rotationOrder(candidates, rotationSeed(new Date())).slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const rows =
    pageIds.length > 0 ? await prisma.vendor.findMany({ where: { id: { in: pageIds } }, select: vendorSelect }) : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  return {
    vendors: pageIds.flatMap((id) => {
      const row = byId.get(id);
      return row ? [toVendor(row, locale)] : [];
    }),
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
  };
}

export async function getVendorsByCategory(
  categorySlug: CategorySlug,
  locale: Locale,
  filters: VendorFilters = {},
): Promise<VendorPage> {
  return findVendorPage(
    {
      ...(await getShownVendorWhere()),
      ...inCategories([categorySlug]),
      ...marzWhere(filters.marz),
      ...verifiedWhere(filters.verified),
    },
    locale,
    filters.page,
  );
}

export const getVendor = cache(
  async (categorySlug: CategorySlug, slug: string, locale: Locale): Promise<Vendor | undefined> => {
    // The tag depends on the address, so the cached function is made per call. A missing vendor is
    // cached as null: the cache stores JSON, which has no undefined.
    const load = unstable_cache(
      async (): Promise<Vendor | null> => {
        const row = await prisma.vendor.findFirst({
          where: { slug, category: categorySlug, ...(await getShownVendorWhere()) },
          select: vendorSelect,
        });
        return row ? toVendor(row, locale) : null;
      },
      [...CACHE_KEY, "vendor", categorySlug, slug, locale],
      { tags: [vendorTag(categorySlug, slug)] },
    );
    return (await load()) ?? undefined;
  },
);

export type CatalogFilters = {
  marz?: string;
  categories?: string;
  query?: string;
  verified?: boolean;
  page?: number;
};

const SEARCH_FIELDS = [
  "nameHy",
  "nameRu",
  "nameEn",
  "descriptionHy",
  "descriptionRu",
  "descriptionEn",
] as const satisfies (keyof Prisma.VendorWhereInput)[];

export async function getCatalogVendors(locale: Locale, filters: CatalogFilters = {}): Promise<VendorPage> {
  const query = normalizeQuery(filters.query);
  return findVendorPage(
    {
      ...(await getShownVendorWhere()),
      ...marzWhere(filters.marz),
      ...categoriesWhere(filters.categories),
      ...verifiedWhere(filters.verified),
      ...(query
        ? {
            OR: SEARCH_FIELDS.map((field) => ({ [field]: { contains: query, mode: "insensitive" } })),
          }
        : {}),
    },
    locale,
    filters.page,
  );
}

// `updatedAt` is when the page's content last changed, null when that isn't known. A string: the cache stores JSON.
export const getVendorPaths = unstable_cache(
  async (): Promise<{ category: CategorySlug; slug: string; updatedAt: string | null }[]> => {
    const rows = await prisma.vendor.findMany({
      where: await getShownVendorWhere(),
      select: { slug: true, category: true, contentUpdatedAt: true },
    });
    return rows.map((r) => ({
      category: r.category,
      slug: r.slug,
      updatedAt: r.contentUpdatedAt?.toISOString() ?? null,
    }));
  },
  [...CACHE_KEY, "paths"],
  { tags: [VENDOR_PATHS_TAG] },
);

// A couple's saved vendors, the latest first. Vendors taken down since are left out, not shown broken.
export async function getFavoriteVendors(accountId: string, locale: Locale): Promise<Vendor[]> {
  const rows = await prisma.favorite.findMany({
    where: { accountId, vendor: await getShownVendorWhere() },
    orderBy: { createdAt: "desc" },
    select: { vendor: { select: vendorSelect } },
  });
  return rows.map((r) => toVendor(r.vendor, locale));
}
