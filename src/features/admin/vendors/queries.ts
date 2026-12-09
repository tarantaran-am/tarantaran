import "server-only";
import { getTranslations } from "next-intl/server";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import { CATEGORIES, isCategory } from "@/shared/config/category";
import { MARZES } from "@/shared/config/marz";
import { SOCIAL_NETWORKS } from "@/shared/config/social";
import { requireAdmin } from "@/features/admin/auth/dal";
import type { VendorFormValues } from "./schema";

// "removal": vendors who asked to be taken off the site; they are hidden too.
export type VendorStatusFilter = "all" | "published" | "hidden" | "removal";

export type VendorVerificationFilter = "all" | "verified" | "unverified";

// Whether the admin has messaged a vendor yet. Only unverified vendors have that checkbox, so both
// "yes" and "no" list unverified vendors only.
export type VendorMessagedFilter = "all" | "yes" | "no";

export type VendorListFilters = {
  query: string;
  category: string;
  status: VendorStatusFilter;
  verification: VendorVerificationFilter;
  messaged: VendorMessagedFilter;
};

const STATUS_WHERE: Record<VendorStatusFilter, Prisma.VendorWhereInput> = {
  all: {},
  published: { isPublished: true },
  hidden: { isPublished: false },
  removal: { removalRequestedAt: { not: null } },
};

const VERIFICATION_WHERE: Record<VendorVerificationFilter, Prisma.VendorWhereInput> = {
  all: {},
  verified: { isVerified: true },
  unverified: { isVerified: false },
};

const MESSAGED_WHERE: Record<VendorMessagedFilter, Prisma.VendorWhereInput> = {
  all: {},
  yes: { isVerified: false, messagedAt: { not: null } },
  no: { isVerified: false, messagedAt: null },
};

export async function listVendors({ query, category, status, verification, messaged }: VendorListFilters) {
  await requireAdmin();

  // AND keeps the filters from overwriting each other's keys (verification and messaged both set isVerified).
  const where: Prisma.VendorWhereInput = {
    AND: [
      isCategory(category) ? { OR: [{ category }, { extraCategories: { has: category } }] } : {},
      STATUS_WHERE[status],
      VERIFICATION_WHERE[verification],
      MESSAGED_WHERE[messaged],
      query
        ? {
            OR: [
              { nameRu: { contains: query, mode: "insensitive" } },
              { nameHy: { contains: query, mode: "insensitive" } },
              { nameEn: { contains: query, mode: "insensitive" } },
              { slug: { contains: query, mode: "insensitive" } },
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
      category: true,
      extraCategories: true,
      isPublished: true,
      isVerified: true,
      messagedAt: true,
      removalRequestedAt: true,
      marzes: true,
      claimToken: true,
      application: { select: { account: { select: { email: true } } } },
      _count: { select: { photos: true, leads: true } },
    },
  });
}

// Who the card belongs to: the vendor's account, or the personal link that hands it over while it has none.
export async function getVendorOwner(vendorId: string) {
  await requireAdmin();
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: {
      claimToken: true,
      application: {
        select: { id: true, status: true, account: { select: { email: true, name: true, createdAt: true } } },
      },
    },
  });
  return vendor && { claimToken: vendor.claimToken, owner: vendor.application };
}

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
      isPublished: vendor.isPublished,
      isVerified: vendor.isVerified,
      removalRequested: vendor.removalRequestedAt !== null,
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
  const [tCategory, tMarz] = await Promise.all([
    getTranslations({ locale: "ru", namespace: "Category" }),
    getTranslations({ locale: "ru", namespace: "Marz" }),
  ]);
  return {
    categories: CATEGORIES.map((value) => ({ value, label: tCategory(`${value}.name`) })),
    marzes: MARZES.map((value) => ({ value, label: tMarz(value) })),
  };
}

export type VendorOptions = Awaited<ReturnType<typeof getVendorOptions>>;
