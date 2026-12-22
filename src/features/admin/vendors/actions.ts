"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { Prisma, type OutreachStatus } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import { requireAdmin } from "@/features/admin/auth/dal";
import { readVendorPagesState, refreshVendorPages } from "@/features/admin/revalidate";
import { bucketStorage } from "@/shared/lib/storage";
import { newClaimToken } from "@/features/vendor-claim/claim";
import { SITE_SETTINGS_TAG } from "@/shared/lib/site-settings";
import { VENDOR_COUNTS_TAG, VENDOR_PATHS_TAG, VENDOR_TOTAL_TAG, vendorTag } from "@/shared/lib/vendor-cache-tags";
import { contentChanged } from "./content";
import { OUTREACH_STATUSES } from "./outreach";
import { VENDOR_TEXT_FIELDS, vendorSchema, type VendorField, type VendorFormValues } from "./schema";

export type VendorFormState =
  | { status: "idle" }
  | { status: "saved"; values: VendorFormValues }
  // The values come back so the form can be refilled after React resets it.
  | { status: "invalid"; values: VendorFormValues; invalid: VendorField[]; slugTaken?: boolean }
  | { status: "error"; values: VendorFormValues };

function readForm(formData: FormData): VendorFormValues {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    ...(Object.fromEntries(VENDOR_TEXT_FIELDS.map((field) => [field, text(field)])) as Record<
      (typeof VENDOR_TEXT_FIELDS)[number],
      string
    >),
    extraCategories: formData.getAll("extraCategories").filter((value): value is string => typeof value === "string"),
    marzes: formData.getAll("marzes").filter((value): value is string => typeof value === "string"),
    cuisines: formData.getAll("cuisines").filter((value): value is string => typeof value === "string"),
    isPublished: formData.get("isPublished") === "on",
  };
}

// Creates a vendor when `vendorId` is null, otherwise updates it.
export async function saveVendor(
  vendorId: string | null,
  _previous: VendorFormState,
  formData: FormData,
): Promise<VendorFormState> {
  await requireAdmin();

  const values = readForm(formData);
  const parsed = vendorSchema.safeParse(values);
  if (!parsed.success) {
    const invalid = [...new Set(parsed.error.issues.map((issue) => issue.path[0] as VendorField))];
    return { status: "invalid", values, invalid };
  }

  const data = parsed.data;

  let id = vendorId;
  const before = vendorId ? await readVendorPagesState(vendorId) : null;
  try {
    if (id) {
      const current = await prisma.vendor.findUniqueOrThrow({ where: { id } });
      const contentUpdatedAt = contentChanged(current, data) ? new Date() : current.contentUpdatedAt;
      await prisma.vendor.update({ where: { id }, data: { ...data, contentUpdatedAt } });
    } else {
      id = (await prisma.vendor.create({ data, select: { id: true } })).id;
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "invalid", values, invalid: ["slug"], slugTaken: true };
    }
    Sentry.captureException(error);
    return { status: "error", values };
  }

  await refreshVendorPages(before, await readVendorPagesState(id));
  if (!vendorId) redirect(`/admin/vendors/${id}`);
  return { status: "saved", values };
}

// Unlinks the card from the vendor's account: their application goes, so the account is left without a
// card, and the card gets a new personal link; the old one stays dead. Files the account proposed and
// the card does not use are cleared from Storage.
export async function releaseVendor(vendorId: string): Promise<void> {
  await requireAdmin();
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { photos: { select: { blobUrl: true } }, application: { select: { id: true, photoUrls: true } } },
  });
  if (!vendor?.application) return;

  await prisma.$transaction([
    prisma.vendorApplication.delete({ where: { id: vendor.application.id } }),
    prisma.vendor.update({ where: { id: vendorId }, data: { claimToken: newClaimToken() } }),
  ]);

  const onCard = new Set(vendor.photos.map((photo) => photo.blobUrl));
  const { pathFromPublicUrl, removeObjects } = bucketStorage("vendors");
  const paths = vendor.application.photoUrls
    .filter((url) => !onCard.has(url))
    .map(pathFromPublicUrl)
    .filter((path) => path !== null);
  await removeObjects(paths).catch((error) => Sentry.captureException(error));

  revalidatePath("/admin", "layout");
  revalidatePath("/[locale]/account", "page");
}

// The status of the admin's contact with the vendor, set on the vendor's page. Only "agreed" changes the
// public pages by itself (the badge and the catalog order); moving to or from "declined" does more.
export async function setVendorOutreach(vendorId: string, status: OutreachStatus): Promise<void> {
  await requireAdmin();
  if (!OUTREACH_STATUSES.includes(status)) return;
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: {
      outreachStatus: true,
      photos: { select: { blobUrl: true } },
      application: { select: { id: true, photoUrls: true } },
    },
  });
  if (!vendor || vendor.outreachStatus === status) return;
  const before = await readVendorPagesState(vendorId);

  if (status === "declined") await decline(vendorId, vendor);
  else if (vendor.outreachStatus === "declined") await undecline(vendorId, status, Boolean(vendor.application));
  else await prisma.vendor.update({ where: { id: vendorId }, data: { outreachStatus: status } });

  revalidatePath("/admin", "layout");
  revalidatePath("/[locale]/account", "page");
  await refreshVendorPages(before, await readVendorPagesState(vendorId));
}

// The vendor doesn't want to be on the site. The card is kept so the same vendor is never added again by
// mistake, but it is hidden, loses the personal link, and its photos are deleted: from the card, from the
// owner's proposal, and from Storage. An owner stays linked and sees in the account that the page was
// taken down; they can no longer edit it.
async function decline(
  vendorId: string,
  vendor: { photos: { blobUrl: string }[]; application: { id: string; photoUrls: string[] } | null },
) {
  await prisma.$transaction([
    prisma.photo.deleteMany({ where: { vendorId } }),
    prisma.vendor.update({
      where: { id: vendorId },
      data: { outreachStatus: "declined", isPublished: false, claimToken: null },
    }),
    ...(vendor.application
      ? [prisma.vendorApplication.update({ where: { id: vendor.application.id }, data: { photoUrls: [] } })]
      : []),
  ]);

  // The rows are gone either way; files left behind in Storage are harmless, so a failure here isn't fatal.
  const urls = new Set([...vendor.photos.map((photo) => photo.blobUrl), ...(vendor.application?.photoUrls ?? [])]);
  const { pathFromPublicUrl, removeObjects } = bucketStorage("vendors");
  const paths = [...urls].map(pathFromPublicUrl).filter((path) => path !== null);
  await removeObjects(paths).catch((error) => Sentry.captureException(error));
}

// The vendor changed their mind: back on the site, with no photos until new ones are added. A card with no
// owner gets a new personal link; the old one stays dead.
async function undecline(vendorId: string, status: OutreachStatus, hasOwner: boolean) {
  await prisma.vendor.update({
    where: { id: vendorId },
    data: { outreachStatus: status, isPublished: true, ...(hasOwner ? {} : { claimToken: newClaimToken() }) },
  });
}

// Deletes the card for good, for one that is out of date or wrong (a vendor who doesn't want to be on the
// site is "declined" instead, so they are never added again). Photos, contact stats, leads and favorites go
// with it (cascade), and so does the owner's application: their account stays, left without a card. The
// photo files, the card's and the application's, are cleared from Storage.
export async function deleteVendor(vendorId: string): Promise<void> {
  await requireAdmin();
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { photos: { select: { blobUrl: true } }, application: { select: { photoUrls: true } } },
  });
  if (!vendor) redirect("/admin/vendors");
  const before = await readVendorPagesState(vendorId);

  await prisma.$transaction([
    prisma.vendorApplication.deleteMany({ where: { vendorId } }),
    prisma.vendor.deleteMany({ where: { id: vendorId } }),
  ]);

  // The rows are gone either way; files left behind in Storage are harmless, so a failure here isn't fatal.
  const urls = new Set([...vendor.photos.map((photo) => photo.blobUrl), ...(vendor.application?.photoUrls ?? [])]);
  const { pathFromPublicUrl, removeObjects } = bucketStorage("vendors");
  const paths = [...urls].map(pathFromPublicUrl).filter((path) => path !== null);
  await removeObjects(paths).catch((error) => Sentry.captureException(error));

  revalidatePath("/admin", "layout");
  revalidatePath("/[locale]/account", "page");
  await refreshVendorPages(before, null);
  redirect("/admin/vendors");
}

// The "На сайте" tick in the vendor list.
export async function setVendorPublished(vendorId: string, published: boolean): Promise<void> {
  await requireAdmin();
  const before = await readVendorPagesState(vendorId);
  await prisma.vendor.updateMany({ where: { id: vendorId }, data: { isPublished: published } });
  revalidatePath("/admin", "layout");
  await refreshVendorPages(before, await readVendorPagesState(vendorId));
}

export type VendorDateField = "confirmedAt" | "trialUntil";

// A date in the vendor list ("Подтверждён", "Trial до"): "YYYY-MM-DD", or "" to clear it. Admin-only, so no
// public page changes.
export async function setVendorDate(vendorId: string, field: VendorDateField, date: string): Promise<void> {
  await requireAdmin();
  if (field !== "confirmedAt" && field !== "trialUntil") return;
  if (date !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const value = date ? new Date(`${date}T00:00:00Z`) : null;
  if (value && Number.isNaN(value.getTime())) return;
  await prisma.vendor.updateMany({ where: { id: vendorId }, data: { [field]: value } });
  revalidatePath("/admin", "layout");
}

// «Скрыть неподтверждённых»: the site shows only vendors who agreed, or again everyone it showed before.
// Expires the setting and the data of every vendor whose visibility it flips.
export async function setHideUnconfirmedVendors(hide: boolean) {
  await requireAdmin();
  if (typeof hide !== "boolean") return;
  await prisma.siteSettings.upsert({
    where: { id: 1 },
    create: { id: 1, hideUnconfirmedVendors: hide },
    update: { hideUnconfirmedVendors: hide },
  });

  const flipped = await prisma.vendor.findMany({
    where: { isPublished: true, outreachStatus: { in: ["not_contacted", "awaiting_reply"] } },
    select: { category: true, slug: true },
  });
  for (const tag of [SITE_SETTINGS_TAG, VENDOR_COUNTS_TAG, VENDOR_TOTAL_TAG, VENDOR_PATHS_TAG]) updateTag(tag);
  for (const vendor of flipped) updateTag(vendorTag(vendor.category, vendor.slug));
  revalidatePath("/admin", "layout");
}
