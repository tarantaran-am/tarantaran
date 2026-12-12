import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { MARZES } from "@/shared/config/marz";
import { Container } from "@/shared/components/container";
import { SectionTitle } from "@/shared/components/SectionTitle";
import { CHURCHES } from "./churches";
import { REGISTRY_OFFICES } from "./registry-offices";
import { ARMENIA_FRAME, MARZ_PATHS } from "./map-geometry";
import { project } from "./projection";
import type { Place } from "./types";

// A still copy of the pages' map: the outline and the dots, nothing to click but the card itself.
export function MiniMap({ places, className }: { places: Place[]; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${ARMENIA_FRAME.width} ${ARMENIA_FRAME.height}`}
      className={className ?? "h-auto w-full max-w-[180px] sm:max-w-[260px]"}
      aria-hidden="true"
    >
      {MARZES.map((marz) => (
        <path
          key={marz}
          d={MARZ_PATHS[marz]}
          className="fill-background stroke-foreground/15 [stroke-width:2] transition-colors group-hover:fill-primary/10"
        />
      ))}
      {places.map((place) => {
        const [x, y] = project(ARMENIA_FRAME, place.coords);
        return <circle key={place.id} cx={x} cy={y} r={11} className="fill-primary" />;
      })}
    </svg>
  );
}

export async function PlacesTeaser() {
  const t = await getTranslations("PlacesTeaser");

  const cards = [
    {
      href: "/wedding-churches" as const,
      title: t("churches"),
      text: t("churchesText", { count: CHURCHES.length }),
      places: CHURCHES,
    },
    {
      href: "/registry-offices" as const,
      title: t("offices"),
      text: t("officesText", { count: REGISTRY_OFFICES.length }),
      places: REGISTRY_OFFICES,
    },
  ];

  return (
    <section className="border-t border-border py-24 md:py-32">
      <Container>
        <SectionTitle
          className="mb-14 max-w-lg"
          eyebrow={t("eyebrow")}
          title={t("title")}
          description={t("description")}
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {cards.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col gap-8 rounded-[28px] bg-muted/60 p-6 transition-colors hover:bg-muted sm:flex-row sm:items-center md:p-8"
            >
              <div className="flex justify-center sm:w-1/2">
                <MiniMap places={card.places} />
              </div>
              <div className="flex flex-col gap-3 sm:w-1/2">
                <h3 className="font-serif text-2xl leading-tight text-foreground">{card.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{card.text}</p>
                <span className="mt-2 flex items-center gap-2 text-sm text-foreground">
                  {t("cta")}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
