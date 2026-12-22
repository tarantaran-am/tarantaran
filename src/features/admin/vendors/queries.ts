import "server-only";
import { getTranslations } from "next-intl/server";
import type { OutreachStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import { CATEGORIES, isCategory } from "@/shared/config/category";
import { MARZES } from "@/shared/config/marz";
import { CUISINES } from "@/shared/config/cuisine";
import { SOCIAL_NETWORKS } from "@/shared/config/social";
import { requireAdmin } from "@/features/admin/auth/dal";
import { getShownVendorWhere } from "@/shared/lib/site-settings";
import { shownVendorWhere } from "@/shared/lib/vendor-status";
import type { VendorFormValues } from "./schema";

export type VendorStatusFilter = "all" | "published" | "hidden";

export type VendorOutreachFilter = "all" | OutreachStatus;

export type VendorListFilters = {
  query: string;
  category: string;
  status: VendorStatusFilter;
  outreach: VendorOutreachFilter;
};

async function statusWhere(filter: VendorStatusFilter): Promise<Prisma.VendorWhereInput> {
  if (filter === "published") return getShownVendorWhere();
  return filter === "hidden" ? { isPublished: false } : {};
}

function outreachWhere(filter: VendorOutreachFilter): Prisma.VendorWhereInput {
  if (filter === "all") return {};
  return { outreachStatus: filter };
}

export async function listVendors({ query, category, status, outreach }: VendorListFilters) {
  await requireAdmin();

  // AND keeps the filters from overwriting each other's keys.
  const where: Prisma.VendorWhereInput = {
    AND: [
      isCategory(category) ? { OR: [{ category }, { extraCategories: { has: category } }] } : {},
      await statusWhere(status),
      outreachWhere(outreach),
      query
        ? {
            OR: [
              { nameRu: { contains: query, mode: "insensitive" } },
              { nameHy: { contains: query, mode: "insensitive" } },
              { nameEn: { contains: query, mode: "insensitive" } },
              { slug: { contains: query, mode: "insensitive" } },
              { instagram: { contains: query.replace(/^@/, ""), mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  return prisma.vendor.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      nameRu: true,
      instagram: true,
      category: true,
      extraCategories: true,
      isPublished: true,
      outreachStatus: true,
      confirmedAt: true,
      trialUntil: true,
      marzes: true,
      claimToken: true,
      application: { select: { account: { select: { email: true } } } },
      _count: { select: { photos: true } },
    },
  });
}

// How many cards «Скрыть неподтверждённых» takes off the site, for the warning before it is turned on.
export async function countUnconfirmed() {
  await requireAdmin();
  const count = (hideUnconfirmed: boolean, where: Prisma.VendorWhereInput = {}) =>
    prisma.vendor.count({ where: { ...shownVendorWhere(hideUnconfirmed), ...where } });
  const [total, confirmed, venues, confirmedVenues] = await Promise.all([
    count(false),
    count(true),
    count(false, { category: "venues" }),
    count(true, { category: "venues" }),
  ]);
  return { total, confirmed, venues, confirmedVenues };
}

export type UnconfirmedCounts = Awaited<ReturnType<typeof countUnconfirmed>>;

// Who the card belongs to: the vendor's account, or the personal link that hands it over while it has none.
export async function getVendorOwner(vendorId: string) {
  await requireAdmin();
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: {
      claimToken: true,
      outreachStatus: true,
      application: {
        select: { id: true, status: true, account: { select: { email: true, name: true, createdAt: true } } },
      },
    },
  });
  return (
    vendor && {
      claimToken: vendor.claimToken,
      owner: vendor.application,
      outreachStatus: vendor.outreachStatus,
    }
  );
}

// How a yes/no the admin may leave unanswered travels in the form.
const flagValue = (value: boolean | null) => (value === null ? "" : value ? "yes" : "no");

export async function getVendorFormValues(id: string): Promise<{ values: VendorFormValues; slug: string } | null> {
  await requireAdmin();

  const vendor = await prisma.vendor.findUnique({ where: { id } });
  if (!vendor) return null;

  return {
    slug: vendor.slug,
    values: {
      slug: vendor.slug,
      nameRu: vendor.nameRu,
      nameHy: vendor.nameHy ?? "",
      nameEn: vendor.nameEn ?? "",
      descriptionRu: vendor.descriptionRu,
      descriptionHy: vendor.descriptionHy ?? "",
      descriptionEn: vendor.descriptionEn ?? "",
      category: vendor.category,
      extraCategories: vendor.extraCategories,
      phone: vendor.phone ?? "",
      address: vendor.address ?? "",
      marzes: vendor.marzes,
      capacity: vendor.capacity?.toString() ?? "",
      guestPriceFrom: vendor.guestPriceFrom?.toString() ?? "",
      guestPriceTo: vendor.guestPriceTo?.toString() ?? "",
      cuisines: vendor.cuisines,
      parking: flagValue(vendor.parking),
      outdoor: flagValue(vendor.outdoor),
      coords: vendor.latitude !== null && vendor.longitude !== null ? `${vendor.latitude}, ${vendor.longitude}` : "",
      isPublished: vendor.isPublished,
      ...(Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, vendor[network] ?? ""])) as Record<
        (typeof SOCIAL_NETWORKS)[number],
        string
      >),
    },
  };
}

export async function getVendorPhotos(vendorId: string) {
  await requireAdmin();
  const photos = await prisma.photo.findMany({
    where: { vendorId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, blobUrl: true, isCover: true, isApproved: true },
  });
  return photos.map(({ blobUrl, ...photo }) => ({ ...photo, url: blobUrl }));
}

// Russian labels from the site's own translations, so the admin and the site never disagree.
export async function getVendorOptions() {
  const [tCategory, tMarz, tVenue] = await Promise.all([
    getTranslations({ locale: "ru", namespace: "Category" }),
    getTranslations({ locale: "ru", namespace: "Marz" }),
    getTranslations({ locale: "ru", namespace: "VenueDetails" }),
  ]);
  return {
    categories: CATEGORIES.map((value) => ({ value, label: tCategory(`${value}.name`) })),
    marzes: MARZES.map((value) => ({ value, label: tMarz(value) })),
    cuisines: CUISINES.map((value) => ({ value, label: tVenue(`cuisines.${value}`) })),
  };
}

export type VendorOptions = Awaited<ReturnType<typeof getVendorOptions>>;
