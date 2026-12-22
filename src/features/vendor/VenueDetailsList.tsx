import { useLocale, useTranslations } from "next-intl";
import type { VenueDetails } from "@/shared/model/types";

// What is known about a venue, a row each; what isn't known has no row, and with nothing known there is no list.
export function VenueDetailsList({ venue }: { venue: VenueDetails }) {
  const t = useTranslations("VenueDetails");
  const locale = useLocale();
  const amount = (value: number) => new Intl.NumberFormat(locale).format(value);
  const flag = (value: boolean | null) => value !== null && t(value ? "yes" : "no");

  const price = () => {
    const { priceFrom: from, priceTo: to } = venue;
    if (from && to && from !== to) return t("priceRange", { from: amount(from), to: amount(to) });
    if (from && to) return t("priceExact", { price: amount(from) });
    if (from) return t("priceFrom", { from: amount(from) });
    return to && t("priceTo", { to: amount(to) });
  };

  const rows = [
    { key: "capacity", value: venue.capacity && t("capacityValue", { count: venue.capacity }) },
    { key: "price", value: price() },
    { key: "cuisine", value: venue.cuisines.map((cuisine) => t(`cuisines.${cuisine}`)).join(", ") },
    { key: "parking", value: flag(venue.parking) },
    { key: "outdoor", value: flag(venue.outdoor) },
  ] as const;
  const known = rows.filter((row) => row.value);
  if (known.length === 0) return null;

  return (
    <section className="mb-8 max-w-2xl">
      <h2 className="mb-4 font-serif text-xl text-foreground">{t("title")}</h2>
      <dl className="border-t border-border text-sm">
        {known.map(({ key, value }) => (
          <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.618fr)] gap-4 border-b border-border py-3">
            <dt className="text-muted-foreground">{t(key)}</dt>
            <dd className="text-foreground first-letter:uppercase">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
