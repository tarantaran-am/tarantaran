import "server-only";
import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { bucketStorage } from "@/shared/lib/storage";
import { toWebp } from "./to-webp";

// How every photo gets in: the browser uploads it straight to Storage, to a temporary file in "uploads"
// (Vercel takes no request over 4.5 MB), then the server turns that file into the WebP the site uses and
// deletes it. Files whose upload was never finished are removed by /api/cron/cleanup-uploads.
const UPLOADS_FOLDER = "uploads";

const MAX_UPLOAD_BYTES = 20_000_000;

// A signed upload URL works for two hours, so a file older than a day is certainly abandoned.
const ABANDONED_AFTER_MS = 24 * 60 * 60 * 1000;

export type PhotoUpload = { path: string; uploadUrl: string };

// `owner` is the id of what the photo is for; finishPhotoUpload takes only files of the same owner.
export async function startPhotoUpload(bucket: string, owner: string): Promise<PhotoUpload> {
  const path = `${UPLOADS_FOLDER}/${owner}.${randomUUID()}`;
  return { path, uploadUrl: await bucketStorage(bucket).createSignedUploadUrl(path) };
}

// The path comes back from the browser, so it is checked to be one startPhotoUpload gave out for this owner.
const isUploadOf = (owner: string, path: string) =>
  path.startsWith(`${UPLOADS_FOLDER}/${owner}.`) &&
  /^[0-9a-f-]{36}$/.test(path.slice(`${UPLOADS_FOLDER}/${owner}.`.length));

// Stores the uploaded photo as WebP in `folder` and returns its public URL, or null when there is no such
// upload or it is not a photo. Each file has a fresh name, so a replaced photo can't hide behind a
// year-long CDN cache of the old one.
export async function finishPhotoUpload(
  bucket: string,
  owner: string,
  path: string,
  folder: string,
): Promise<string | null> {
  if (!isUploadOf(owner, path)) return null;
  const storage = bucketStorage(bucket);
  const original = await storage.downloadObject(path, MAX_UPLOAD_BYTES);
  const webp = original && (await toWebp(original));

  let url: string | null = null;
  if (webp) {
    const stored = `${folder}/${randomUUID()}.webp`;
    await storage.uploadObject(stored, webp, "image/webp");
    url = storage.publicUrl(stored);
  }
  // The photo is saved by now; a source that stays behind is picked up by the nightly cleanup.
  await storage.removeObjects([path]).catch((error) => Sentry.captureException(error));
  return url;
}

export async function removeAbandonedUploads(bucket: string, now = Date.now()): Promise<number> {
  const storage = bucketStorage(bucket);
  const files = await storage.listOldestObjects(UPLOADS_FOLDER);
  const abandoned = files.filter(({ createdAt }) => now - createdAt.getTime() > ABANDONED_AFTER_MS);
  await storage.removeObjects(abandoned.map(({ path }) => path));
  return abandoned.length;
}
