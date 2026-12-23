// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { PHOTO_LONG_SIDE } from "./limits";

vi.mock("server-only", () => ({}));
const { toWebp } = await import("./to-webp");

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#a05070" } });

describe("toWebp", () => {
  it.each(["jpeg", "png", "webp", "avif"] as const)(
    "stores a %s as WebP, scaled down to the longest side",
    async (format) => {
      const webp = await toWebp(await picture(2400, 1200).toFormat(format).toBuffer());
      expect(await sharp(webp!).metadata()).toMatchObject({
        format: "webp",
        width: PHOTO_LONG_SIDE,
        height: PHOTO_LONG_SIDE / 2,
      });
    },
  );

  it("doesn't enlarge a small photo", async () => {
    const webp = await toWebp(await picture(900, 800).jpeg().toBuffer());
    expect(await sharp(webp!).metadata()).toMatchObject({ width: 900, height: 800 });
  });

  it("applies the phone's rotation and drops the metadata", async () => {
    const webp = await toWebp(await picture(900, 800).jpeg().withMetadata({ orientation: 6 }).toBuffer());
    const metadata = await sharp(webp!).metadata();
    expect(metadata).toMatchObject({ width: 800, height: 900 });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
  });

  it("returns null for a file that is not a photo", async () => {
    expect(await toWebp(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
  });
});
