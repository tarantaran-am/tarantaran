import type { MarzSlug } from "@/shared/config/marz";
import type { Locale } from "@/shared/model/types";

export type Localized = Record<Locale, string>;

// A church or a civil registry office on the map pages.
export interface Place {
  id: string;
  marz: MarzSlug;
  name: Localized;
  // The town or village; for Yerevan, the district.
  locality: Localized;
  address?: Localized;
  phone?: string;
  // [latitude, longitude], from OpenStreetMap and checked by hand.
  coords: [number, number];
}

export interface Church extends Place {
  kind: "monastery" | "church" | "cathedral";
  // Roman numerals, e.g. "X–XIII".
  century?: string;
  unesco?: boolean;
  note?: Localized;
}

export interface RegistryOffice extends Place {
  // The Wedding Palace in Yerevan: the only office built for ceremonies alone.
  featured?: boolean;
}
