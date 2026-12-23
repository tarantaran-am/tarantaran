// Shared by the browser, which scales photos down, and the server, which stores them.

// The longest side of a stored photo: the widest the site ever shows (deviceSizes in next.config.ts).
export const PHOTO_LONG_SIDE = 1920;

// Smaller photos look blurry, so they are refused.
export const MIN_SHORT_SIDE = 800;

// What the file pickers offer. HEIC is how iPhones save photos; the extensions are listed too, since
// Chrome often reports such files with no type at all.
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif";
