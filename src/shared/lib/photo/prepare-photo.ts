import { MIN_SHORT_SIDE, PHOTO_LONG_SIDE } from "./limits";

// High, because the server compresses the photo once more, into the WebP that is stored.
const UPLOAD_QUALITY = 0.92;

const HEIC_TYPES = new Set(["image/heic", "image/heif"]);
const isHeic = (file: File) => HEIC_TYPES.has(file.type) || /\.hei[cf]$/i.test(file.name);

// Chrome, Firefox and Android can't open HEIC, the format iPhones save photos in, so those files go
// through libheif. It is about 3 MB and loads only when such a file is picked. The CSP build is the
// one without eval, which the site's Content-Security-Policy would block.
async function openPhoto(file: File): Promise<ImageBitmap> {
  if (!isHeic(file)) return createImageBitmap(file, { imageOrientation: "from-image" });
  const { heicTo } = await import("heic-to/csp");
  return heicTo({ blob: file, type: "bitmap", options: { imageOrientation: "from-image" } });
}

// Scales a photo down in the browser, so that uploads from a phone are quick, and turns any format it can
// open into JPEG, which every browser can write. The server makes the stored WebP from it (see uploads.ts).
export async function preparePhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await openPhoto(file);
  } catch {
    throw new Error("Браузер не смог открыть файл. Подойдут JPG, PNG, WebP или HEIC.");
  }

  const { width, height } = bitmap;
  if (Math.min(width, height) < MIN_SHORT_SIDE) {
    bitmap.close();
    throw new Error(`Слишком маленькое фото: ${width}×${height}. Нужно от ${MIN_SHORT_SIDE}px по короткой стороне.`);
  }

  const scale = Math.min(1, PHOTO_LONG_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency: without this the transparent parts of a PNG turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", UPLOAD_QUALITY));
  if (!jpeg) throw new Error("Не удалось подготовить фото.");
  return jpeg;
}

// Sends the file to a signed Storage URL, the same form the Supabase client library uses.
export async function uploadToSignedUrl(uploadUrl: string, blob: Blob): Promise<void> {
  const body = new FormData();
  body.append("", blob);
  const response = await fetch(uploadUrl, { method: "PUT", body });
  if (!response.ok) throw new Error("Не удалось загрузить файл.");
}
