import { z } from "@/shared/lib/zod";
import { CATEGORIES } from "@/shared/config/category";
import { MARZES } from "@/shared/config/marz";
import { CUISINES } from "@/shared/config/cuisine";
import { SOCIAL_NETWORKS } from "@/shared/config/social";

// The vendor form's fields, as the server action reads them from FormData.
export const VENDOR_TEXT_FIELDS = [
  "slug",
  "nameRu",
  "nameHy",
  "nameEn",
  "descriptionRu",
  "descriptionHy",
  "descriptionEn",
  "category",
  "phone",
  "address",
  "capacity",
  "guestPriceFrom",
  "guestPriceTo",
  "parking",
  "outdoor",
  "coords",
  ...SOCIAL_NETWORKS,
] as const;

export type VendorFormValues = Record<(typeof VENDOR_TEXT_FIELDS)[number], string> & {
  extraCategories: string[];
  marzes: string[];
  cuisines: string[];
  isPublished: boolean;
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

// Handles and full links are both fine: the site turns handles into links (see socialUrl).
const socialLink = optionalText(300).refine((value) => value === null || !/\s/.test(value));

// "15 000" and "15000" are the same number.
const optionalInt = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .refine((value) => value === "" || (/^\d{1,9}$/.test(value) && Number(value) >= 1 && Number(value) <= max))
    .transform((value) => (value === "" ? null : Number(value)));

// "yes", "no", or empty while it isn't known.
const optionalFlag = z.enum(["", "yes", "no"]).transform((value) => (value === "" ? null : value === "yes"));

// Armenia with a margin: catches a latitude and a longitude pasted the wrong way round.
const inArmenia = ([latitude, longitude]: [number, number]) =>
  latitude > 38.7 && latitude < 41.4 && longitude > 43.3 && longitude < 46.8;

// "40.1777, 44.5126", as maps copy it.
export function parseCoords(value: string): [number, number] | null {
  const match = /^\s*(\d{1,2}(?:\.\d+)?)\s*,\s*(\d{1,2}(?:\.\d+)?)\s*$/.exec(value);
  if (!match) return null;
  const coords: [number, number] = [Number(match[1]), Number(match[2])];
  return inArmenia(coords) ? coords : null;
}

const vendorFields = z.object({
  // Existing slugs mix case and underscores (REC_agency, dj_goodmen), so those stay allowed.
  slug: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{1,59}$/),
  nameRu: z.string().trim().min(1).max(120),
  nameHy: optionalText(120),
  nameEn: optionalText(120),
  descriptionRu: z.string().trim().min(1).max(5000),
  descriptionHy: optionalText(5000),
  descriptionEn: optionalText(5000),
  category: z.enum(CATEGORIES),
  extraCategories: z.array(z.enum(CATEGORIES)),
  // Optional: some vendors, often the top ones, only list social links.
  phone: optionalText(30).refine(
    (value) => value === null || (/^\+?[\d\s()-]+$/.test(value) && (value.match(/\d/g)?.length ?? 0) >= 8),
  ),
  address: optionalText(300),
  marzes: z.array(z.enum(MARZES)).min(1),
  capacity: optionalInt(10_000),
  guestPriceFrom: optionalInt(1_000_000),
  guestPriceTo: optionalInt(1_000_000),
  cuisines: z.array(z.enum(CUISINES)),
  parking: optionalFlag,
  outdoor: optionalFlag,
  coords: z.string().refine((value) => value.trim() === "" || parseCoords(value) !== null),
  ...(Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, socialLink])) as Record<
    (typeof SOCIAL_NETWORKS)[number],
    typeof socialLink
  >),
  isPublished: z.boolean(),
});

export const vendorSlugSchema = vendorFields.shape.slug;

export const vendorSchema = vendorFields
  .refine(({ guestPriceFrom, guestPriceTo }) => !guestPriceFrom || !guestPriceTo || guestPriceFrom <= guestPriceTo, {
    path: ["guestPriceTo"],
  })
  // The card keeps the two numbers apart.
  .transform(({ coords, ...fields }) => {
    const [latitude, longitude] = parseCoords(coords) ?? [null, null];
    return { ...fields, latitude, longitude };
  });

export type VendorField = keyof VendorFormValues;

export const VENDOR_FIELD_ERRORS: Partial<Record<VendorField, string>> = {
  slug: "Латиница, цифры, «-» или «_», от 2 до 60 символов.",
  nameRu: "Укажите название на русском.",
  descriptionRu: "Добавьте описание на русском.",
  category: "Выберите категорию.",
  phone: "Телефон с кодом страны, например +374 91 23 45 67.",
  marzes: "Отметьте хотя бы один марз.",
  capacity: "Число гостей, например 350.",
  guestPriceFrom: "Сумма в драмах, например 15 000.",
  guestPriceTo: "Сумма в драмах, не меньше цены «от».",
  coords: "Широта и долгота через запятую, например 40.1777, 44.5126.",
};
