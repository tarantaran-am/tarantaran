import { getTranslations } from "next-intl/server";
import { MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CHURCHES } from "./churches";
import { REGISTRY_OFFICES } from "./registry-offices";
import { MiniMap } from "./PlacesTeaser";

// The two map pages at the foot of the catalog, drawn like the vendor cards above them and headed like
// the guide blocks under a category.
export async function CatalogPlaces() {
  const t = await getTranslations("PlacesTeaser");

  const cards = [
    { href: "/wedding-churches" as const, title: t("churches"), places: CHURCHES },
    { href: "/registry-offices" as const, title: t("offices"), places: REGISTRY_OFFICES },
  ];

  return (
    <section className="mt-20 border-t border-border pt-8">
      <h2 className="mb-2 font-serif text-2xl text-foreground">{t("title")}</h2>
      <p className="mb-6 max-w-[820px] text-sm leading-relaxed text-muted-foreground">{t("description")}</p>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group block overflow-hidden rounded-[20px] border border-border bg-background transition-colors duration-300 hover:border-foreground/25"
          >
            <div className="flex aspect-[4/3] items-center justify-center bg-muted p-6">
              <MiniMap
                places={card.places}
                className="h-full w-auto transition-transform duration-700 group-hover:scale-[1.04]"
              />
            </div>
            <div className="p-5">
              <h3 className="text-[15px] font-medium text-foreground">{card.title}</h3>
              <div className="mt-1 flex items-center gap-1.5">
                <MapPin className="h-3 w-3 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">{t("onMap", { count: card.places.length })}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
