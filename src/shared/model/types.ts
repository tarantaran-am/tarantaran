import type { MarzSlug } from "@/shared/config/marz";
import type { CategorySlug } from "@/shared/config/category";
import type { SocialNetwork } from "@/shared/config/social";

export type Locale = "hy" | "ru" | "en";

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
