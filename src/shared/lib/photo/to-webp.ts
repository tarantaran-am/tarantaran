import "server-only";
import sharp from "sharp";
import { PHOTO_LONG_SIDE } from "./limits";

const WEBP_QUALITY = 80;

// Far more than the browser sends (see prepare-photo.ts): stops a small file that unpacks into a huge picture.
const MAX_PIXELS = 50_000_000;

// The one format photos are stored in. Applies the EXIF rotation and drops the rest of the metadata, such
// as where the photo was taken. Null when the file is not a photo we can read.
export async function toWebp(file: Uint8Array): Promise<Buffer | null> {
  try {
    return await sharp(file, { limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize({ width: PHOTO_LONG_SIDE, height: PHOTO_LONG_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
  } catch {
    return null;
  }
}
