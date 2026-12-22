import type { MarzSlug } from "@/shared/config/marz";
import type { CategorySlug } from "@/shared/config/category";
import type { CuisineSlug } from "@/shared/config/cuisine";
import type { SocialNetwork } from "@/shared/config/social";

export type Locale = "hy" | "ru" | "en";

// What is known about a venue. Null, or an empty list, is "not known": the page leaves it out.
export interface VenueDetails {
  capacity: number | null;
  // Per guest, in AMD.
  priceFrom: number | null;
  priceTo: number | null;
  cuisines: CuisineSlug[];
  parking: boolean | null;
  outdoor: boolean | null;
  coords: [latitude: number, longitude: number] | null;
}

export interface Vendor {
  id: string;
  slug: string;
  // The page lives under this one.
  categorySlug: CategorySlug;
  // Listed in these too.
  extraCategorySlugs: CategorySlug[];
  name: string;
  marzes: MarzSlug[];
  address: string;
  description: string;
  phone: string;
  socials: Partial<Record<SocialNetwork, string>>;
  cover: string;
  photos: string[];
  venue: VenueDetails;
  isVerified: boolean;
  /** Unconfirmed and with no owner: the page offers "Is this your page?". */
  canClaim: boolean;
}

export interface Category {
  slug: CategorySlug;
  name: string;
  namePlural: string;
  // "Wedding cakes to order": the page heading, and with the place added, its <title>.
  title: string;
  description: string;
  cover: string;
}
