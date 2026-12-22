import { describe, expect, it } from "vitest";
import { contentChanged } from "./content";
import { VENDOR_TEXT_FIELDS, parseCoords, vendorSchema } from "./schema";

const form = {
  ...(Object.fromEntries(VENDOR_TEXT_FIELDS.map((field) => [field, ""])) as Record<
    (typeof VENDOR_TEXT_FIELDS)[number],
    string
  >),
  slug: "hall",
  nameRu: "Hall",
  descriptionRu: "Зал",
  category: "venues",
  extraCategories: [],
  marzes: ["yerevan"],
  cuisines: [],
  isPublished: true,
};

const invalidFields = (changes: object) =>
  vendorSchema.safeParse({ ...form, ...changes }).error?.issues.map((issue) => issue.path[0]);

describe("vendorSchema", () => {
  it("takes a card with no venue details", () => {
    expect(vendorSchema.parse(form)).toMatchObject({
      capacity: null,
      guestPriceFrom: null,
      parking: null,
      latitude: null,
      longitude: null,
    });
  });

  it("reads the venue details the way people type them", () => {
    const data = vendorSchema.parse({
      ...form,
      capacity: "350",
      guestPriceFrom: "15 000",
      guestPriceTo: "25000",
      parking: "yes",
      outdoor: "no",
      coords: "40.1777, 44.5126",
    });
    expect(data).toMatchObject({
      capacity: 350,
      guestPriceFrom: 15000,
      guestPriceTo: 25000,
      parking: true,
      outdoor: false,
      latitude: 40.1777,
      longitude: 44.5126,
    });
    expect(data).not.toHaveProperty("coords");
  });

  it("refuses numbers and coordinates that can't be right", () => {
    expect(invalidFields({ capacity: "много" })).toEqual(["capacity"]);
    expect(invalidFields({ capacity: "0" })).toEqual(["capacity"]);
    expect(invalidFields({ guestPriceFrom: "25000", guestPriceTo: "15000" })).toEqual(["guestPriceTo"]);
    expect(invalidFields({ coords: "44.5126, 40.1777" })).toEqual(["coords"]);
    expect(parseCoords("Ереван")).toBeNull();
  });
});

describe("contentChanged", () => {
  const card = { nameRu: "Hall", phone: null, marzes: ["yerevan", "kotayk"], isPublished: true };

  it("ignores being shown or hidden, and the order of a list", () => {
    expect(contentChanged(card, { ...card, marzes: ["kotayk", "yerevan"], isPublished: false })).toBe(false);
  });

  it("notices a changed or a newly filled field", () => {
    expect(contentChanged(card, { ...card, nameRu: "Hall 2" })).toBe(true);
    expect(contentChanged(card, { ...card, phone: "+374 91 000000" })).toBe(true);
  });
});
