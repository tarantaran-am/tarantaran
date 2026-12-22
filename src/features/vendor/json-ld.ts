import { MARZES, type MarzSlug } from "@/shared/config/marz";
import type { Vendor } from "@/shared/model/types";

// schema.org description of the vendor, for search engines. `marzName` gives a region's name in the page's language.
export function vendorJsonLd(vendor: Vendor, pageUrl: string, marzName: (marz: MarzSlug) => string) {
  const { capacity, coords } = vendor.venue;
  const [onlyMarz, ...otherMarzes] = vendor.marzes;
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": pageUrl,
    url: pageUrl,
    name: vendor.name,
    description: vendor.description,
    image: vendor.photos,
    address: {
      "@type": "PostalAddress",
      // With several regions there is no telling which one the address is in.
      addressRegion: onlyMarz && otherMarzes.length === 0 ? marzName(onlyMarz) : undefined,
      streetAddress: vendor.address || undefined,
      addressCountry: "AM",
    },
    geo: coords ? { "@type": "GeoCoordinates", latitude: coords[0], longitude: coords[1] } : undefined,
    areaServed:
      vendor.marzes.length >= MARZES.length
        ? { "@type": "Country", name: "Armenia" }
        : vendor.marzes.map((marz) => ({ "@type": "AdministrativeArea", name: marzName(marz) })),
    telephone: vendor.phone || undefined,
    maximumAttendeeCapacity: capacity ?? undefined,
    priceRange: priceRange(vendor),
  };
}

function priceRange({ venue: { priceFrom, priceTo } }: Vendor): string | undefined {
  const prices = [...new Set([priceFrom, priceTo].filter((price) => price !== null))];
  return prices.length > 0 ? `${prices.join("–")} AMD` : undefined;
}
