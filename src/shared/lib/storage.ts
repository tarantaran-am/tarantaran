import "server-only";
import { env } from "@/env";

function config() {
  return { storageUrl: `${env.SUPABASE_URL.replace(/\/$/, "")}/storage/v1`, key: env.SUPABASE_SERVICE_ROLE_KEY };
}

function authHeaders(key: string): Record<string, string> {
  // Legacy service keys are JWTs and also go in Authorization; the newer sb_secret_ keys only in apikey.
  const headers: Record<string, string> = { apikey: key };
  if (key.split(".").length === 3) headers.Authorization = `Bearer ${key}`;
  return headers;
}

// Helpers for one public Supabase Storage bucket: "vendors" holds vendor photos (the old import script
// used it too), "invitations" the couples' photos.
export function bucketStorage(bucket: string) {
  return {
    publicUrl: (path: string) => publicUrl(bucket, path),
    pathFromPublicUrl: (url: string) => pathFromPublicUrl(bucket, url),
    createSignedUploadUrl: (path: string) => createSignedUploadUrl(bucket, path),
    objectExists: (path: string) => objectExists(bucket, path),
    downloadObject: (path: string, maxBytes: number) => downloadObject(bucket, path, maxBytes),
    uploadObject: (path: string, body: Buffer, contentType: string) => uploadObject(bucket, path, body, contentType),
    listOldestObjects: (folder: string) => listOldestObjects(bucket, folder),
    removeObjects: (paths: string[]) => removeObjects(bucket, paths),
  };
}

function publicUrl(bucket: string, path: string): string {
  return `${config().storageUrl}/object/public/${bucket}/${path}`;
}

// The object path inside the bucket for one of our public URLs, or null for anything else.
function pathFromPublicUrl(bucket: string, url: string): string | null {
  const prefix = `${config().storageUrl}/object/public/${bucket}/`;
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

// A one-off URL the browser uploads a file to directly, so large photos never go through a request to our server.
async function createSignedUploadUrl(bucket: string, path: string): Promise<string> {
  const { storageUrl, key } = config();
  const response = await fetch(`${storageUrl}/object/upload/sign/${bucket}/${path}`, {
    method: "POST",
    headers: authHeaders(key),
  });
  if (!response.ok)
    throw new Error(`Signing an upload for ${path} failed: ${response.status} ${await response.text()}`);
  const { url } = (await response.json()) as { url: string };
  return `${storageUrl}${url}`;
}

async function objectExists(bucket: string, path: string): Promise<boolean> {
  const { storageUrl, key } = config();
  const response = await fetch(`${storageUrl}/object/info/${bucket}/${path}`, { headers: authHeaders(key) });
  return response.ok;
}

// Null when there is no such file or it is bigger than `maxBytes`.
async function downloadObject(bucket: string, path: string, maxBytes: number): Promise<Uint8Array | null> {
  const { storageUrl, key } = config();
  const response = await fetch(`${storageUrl}/object/authenticated/${bucket}/${path}`, {
    headers: authHeaders(key),
    cache: "no-store",
  });
  // Storage answers 400 as well as 404 for a missing file.
  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok) throw new Error(`Downloading ${path} failed: ${response.status} ${await response.text()}`);
  if (Number(response.headers.get("content-length") ?? 0) > maxBytes) {
    await response.body?.cancel();
    return null;
  }
  const file = new Uint8Array(await response.arrayBuffer());
  return file.length > maxBytes ? null : file;
}

// For files that never change at their address: browsers and CDNs may keep them for a year.
async function uploadObject(bucket: string, path: string, body: Buffer, contentType: string): Promise<void> {
  const { storageUrl, key } = config();
  const response = await fetch(`${storageUrl}/object/${bucket}/${path}`, {
    method: "POST",
    headers: { ...authHeaders(key), "Content-Type": contentType, "Cache-Control": "max-age=31536000" },
    body: new Uint8Array(body),
  });
  if (!response.ok) throw new Error(`Uploading ${path} failed: ${response.status} ${await response.text()}`);
}

// Up to 1000 files directly in the folder, the oldest first.
async function listOldestObjects(bucket: string, folder: string): Promise<{ path: string; createdAt: Date }[]> {
  const { storageUrl, key } = config();
  const response = await fetch(`${storageUrl}/object/list/${bucket}`, {
    method: "POST",
    headers: { ...authHeaders(key), "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: folder, limit: 1000, sortBy: { column: "created_at", order: "asc" } }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Listing ${folder} failed: ${response.status} ${await response.text()}`);
  const entries = (await response.json()) as { name: string; created_at: string | null }[];
  // Subfolders come back without a date.
  return entries.flatMap(({ name, created_at }) =>
    created_at ? [{ path: `${folder}/${name}`, createdAt: new Date(created_at) }] : [],
  );
}

async function removeObjects(bucket: string, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { storageUrl, key } = config();
  const response = await fetch(`${storageUrl}/object/${bucket}`, {
    method: "DELETE",
    headers: { ...authHeaders(key), "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: paths }),
  });
  if (!response.ok) throw new Error(`Removing ${paths.join(", ")} failed: ${response.status} ${await response.text()}`);
}
