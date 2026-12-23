// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
  createSignedUploadUrl: vi.fn(async (path: string) => `https://storage.test/sign/${path}`),
  publicUrl: (path: string) => `https://storage.test/public/${path}`,
  downloadObject: vi.fn(),
  uploadObject: vi.fn(),
  listOldestObjects: vi.fn(),
  removeObjects: vi.fn(),
}));
const convert = vi.hoisted(() => ({ toWebp: vi.fn() }));
const sentry = vi.hoisted(() => ({ captureException: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/shared/lib/storage", () => ({ bucketStorage: () => storage }));
vi.mock("./to-webp", () => convert);
vi.mock("@sentry/nextjs", () => sentry);

const { startPhotoUpload, finishPhotoUpload, removeAbandonedUploads } = await import("./uploads");

const OWNER = "0b6f4e8a-3c1d-4f7e-9a2b-5c8d7e6f1a2b";
const OTHER = "5f0c2a1e-7b3d-4e9f-8a6c-1d2e3f4a5b6c";

beforeEach(() => {
  vi.clearAllMocks();
  storage.downloadObject.mockResolvedValue(new Uint8Array([1]));
  storage.uploadObject.mockResolvedValue(undefined);
  storage.removeObjects.mockResolvedValue(undefined);
  convert.toWebp.mockResolvedValue(Buffer.from("webp"));
});

describe("finishPhotoUpload", () => {
  it("stores the WebP in the folder and deletes the uploaded file", async () => {
    const { path } = await startPhotoUpload("vendors", OWNER);
    const url = await finishPhotoUpload("vendors", OWNER, path, `applications/${OWNER}`);

    expect(url).toMatch(new RegExp(`^https://storage.test/public/applications/${OWNER}/[0-9a-f-]{36}\\.webp$`));
    expect(storage.uploadObject).toHaveBeenCalledWith(
      expect.stringMatching(/\.webp$/),
      Buffer.from("webp"),
      "image/webp",
    );
    expect(storage.removeObjects).toHaveBeenCalledWith([path]);
  });

  it("refuses another owner's upload and any path it didn't give out", async () => {
    const { path } = await startPhotoUpload("vendors", OTHER);
    for (const wrong of [path, `${OWNER}/${OTHER}.webp`, `uploads/${OWNER}.../../x`, `uploads/${OWNER}.`]) {
      expect(await finishPhotoUpload("vendors", OWNER, wrong, OWNER)).toBeNull();
    }
    expect(storage.downloadObject).not.toHaveBeenCalled();
    expect(storage.removeObjects).not.toHaveBeenCalled();
  });

  it("deletes a file that is not a photo and stores nothing", async () => {
    convert.toWebp.mockResolvedValue(null);
    const { path } = await startPhotoUpload("vendors", OWNER);
    expect(await finishPhotoUpload("vendors", OWNER, path, OWNER)).toBeNull();
    expect(storage.uploadObject).not.toHaveBeenCalled();
    expect(storage.removeObjects).toHaveBeenCalledWith([path]);
  });

  it("keeps the uploaded file when storing the WebP fails", async () => {
    storage.uploadObject.mockRejectedValue(new Error("down"));
    const { path } = await startPhotoUpload("vendors", OWNER);
    await expect(finishPhotoUpload("vendors", OWNER, path, OWNER)).rejects.toThrow("down");
    expect(storage.removeObjects).not.toHaveBeenCalled();
  });

  it("still returns the photo when only deleting the source fails", async () => {
    storage.removeObjects.mockRejectedValue(new Error("down"));
    const { path } = await startPhotoUpload("vendors", OWNER);
    expect(await finishPhotoUpload("vendors", OWNER, path, OWNER)).toMatch(/\.webp$/);
    expect(sentry.captureException).toHaveBeenCalled();
  });
});

describe("removeAbandonedUploads", () => {
  it("deletes only files older than a day", async () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    storage.listOldestObjects.mockResolvedValue([
      { path: "uploads/old", createdAt: new Date("2026-12-22T11:00:00Z") },
      { path: "uploads/new", createdAt: new Date("2026-12-23T11:00:00Z") },
    ]);
    expect(await removeAbandonedUploads("vendors", now)).toBe(1);
    expect(storage.removeObjects).toHaveBeenCalledWith(["uploads/old"]);
  });
});
