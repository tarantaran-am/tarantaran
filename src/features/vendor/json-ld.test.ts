import { describe, expect, it } from "vitest";
import { MARZES } from "@/shared/config/marz";
import type { Vendor } from "@/shared/model/types";
import { vendorJsonLd } from "./json-ld";

const vendor: Vendor = {
  id: "1",
  slug: "hall",
  categorySlug: "venues",
  extraCategorySlugs: [],
  name: "Hall",
  marzes: ["yerevan"],
  address: "",
  description: "A hall",
  phone: "",
  socials: {},
  cover: "",
  photos: [],
  venue: {
    capacity: null,
    priceFrom: null,
    priceTo: null,
    cuisines: [],
    parking: null,
    outdoor: null,
    coords: null,
  },
  isVerified: false,
  canClaim: false,
};

// As the page prints it: undefined values are left out.
const printed = (changes: Partial<Vendor>) =>
  JSON.parse(JSON.stringify(vendorJsonLd({ ...vendor, ...changes }, "https://example.am/hall", (marz) => marz)));

describe("vendorJsonLd", () => {
  it("puts the only region in the address", () => {
    expect(printed({}).address).toEqual({ "@type": "PostalAddress", addressRegion: "yerevan", addressCountry: "AM" });
  });

  it("lists several regions by name and leaves them out of the address", () => {
    const data = printed({ marzes: ["yerevan", "kotayk"] });
    expect(data.address.addressRegion).toBeUndefined();
    expect(data.areaServed.map((area: { name: string }) => area.name)).toEqual(["yerevan", "kotayk"]);
  });

  it("names the country for a vendor working everywhere", () => {
    expect(printed({ marzes: [...MARZES] }).areaServed).toEqual({ "@type": "Country", name: "Armenia" });
  });

  it("says only what is known about a venue", () => {
    expect(Object.keys(printed({}))).not.toEqual(expect.arrayContaining(["geo"]));
    expect(printed({}).priceRange).toBeUndefined();
    const venue = { ...vendor.venue, capacity: 350, priceFrom: 15000, priceTo: 25000 };
    expect(printed({ venue: { ...venue, coords: [40.1, 44.5] } })).toMatchObject({
      maximumAttendeeCapacity: 350,
      priceRange: "15000–25000 AMD",
      geo: { latitude: 40.1, longitude: 44.5 },
    });
    expect(printed({ venue: { ...vendor.venue, priceFrom: 15000 } }).priceRange).toBe("15000 AMD");
  });
});
