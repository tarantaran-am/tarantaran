"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/lib/db";
import { requireAdmin } from "@/features/admin/auth/dal";
import { refreshPublicPages } from "@/features/admin/revalidate";
import { bucketStorage } from "@/shared/lib/storage";
import { newClaimToken } from "@/features/vendor-claim/claim";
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
    isPublished: formData.get("isPublished") === "on",
    isVerified: formData.get("isVerified") === "on",
    removalRequested: formData.get("removalRequested") === "on",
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

  // A vendor who asked to be taken off the site stays hidden: the mark keeps its first date.
  const { removalRequested, ...fields } = parsed.data;
  let removalRequestedAt: Date | null = null;
  if (removalRequested) {
    const current = vendorId
      ? await prisma.vendor.findUnique({ where: { id: vendorId }, select: { removalRequestedAt: true } })
      : null;
    removalRequestedAt = current?.removalRequestedAt ?? new Date();
  }
  const data = { ...fields, isPublished: removalRequested ? false : fields.isPublished, removalRequestedAt };
  const saved = { ...values, isPublished: data.isPublished };

  let id = vendorId;
  try {
    if (id) {
      await prisma.vendor.update({ where: { id }, data });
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

  refreshPublicPages();
  if (!vendorId) redirect(`/admin/vendors/${id}`);
  return { status: "saved", values: saved };
}

// Removes the vendor for good: photos, contact stats, leads and favorites go with it (cascade),
// then the photo files are cleared from Storage.
export async function deleteVendor(vendorId: string): Promise<void> {
  await requireAdmin();
  const photos = await prisma.photo.findMany({ where: { vendorId }, select: { blobUrl: true } });
  await prisma.vendor.deleteMany({ where: { id: vendorId } });

  // The row is gone either way; files left behind in Storage are harmless, so a failure here isn't fatal.
  const { pathFromPublicUrl, removeObjects } = bucketStorage("vendors");
  const paths = photos.map((photo) => pathFromPublicUrl(photo.blobUrl)).filter((path) => path !== null);
  await removeObjects(paths).catch((error) => Sentry.captureException(error));

  revalidatePath("/admin", "layout");
  refreshPublicPages();
  redirect("/admin/vendors");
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

// The "messaged" tick in the vendor list: only a note for the admin, so no public page changes.
export async function setVendorMessaged(vendorId: string, messaged: boolean): Promise<void> {
  await requireAdmin();
  await prisma.vendor.updateMany({ where: { id: vendorId }, data: { messagedAt: messaged ? new Date() : null } });
  revalidatePath("/admin/vendors");
}
