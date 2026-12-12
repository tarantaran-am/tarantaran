"use client";

import { useMemo, useRef, useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";
import { cn } from "cn";
import { MARZES, type MarzSlug } from "@/shared/config/marz";
import { ARMENIA_FRAME, MARZ_LABEL_POINTS, MARZ_PATHS, YEREVAN_FRAME, YEREVAN_PATH } from "./map-geometry";
import { projectPercent } from "./projection";

// One place, already in the page's language.
export interface PlaceView {
  id: string;
  marz: MarzSlug;
  name: string;
  locality: string;
  address?: string;
  phone?: string;
  coords: [number, number];
  // e.g. "Monastery · X–XIII c."
  meta?: string;
  badge?: string;
  note?: string;
  featured?: boolean;
}

export interface ExplorerLabels {
  all: string;
  yerevanInset: string;
  route: string;
  openInMaps: string;
  count: string;
  mapAria: string;
}

const routeUrl = ([lat, lng]: [number, number]) => `https://www.google.com/maps/dir/?api=1&destination=${lat}%2C${lng}`;
const mapsUrl = (place: PlaceView) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name}, ${place.locality}`)}`;

export function PlacesExplorer({
  places,
  marzNames,
  labels,
}: {
  places: PlaceView[];
  marzNames: Record<MarzSlug, string>;
  labels: ExplorerLabels;
}) {
  const [marz, setMarz] = useState<MarzSlug | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const cardRefs = useRef(new Map<string, HTMLLIElement>());

  const counts = useMemo(() => {
    const result = new Map<MarzSlug, number>();
    for (const place of places) result.set(place.marz, (result.get(place.marz) ?? 0) + 1);
    return result;
  }, [places]);

  const visible = marz ? places.filter((place) => place.marz === marz) : places;
  const highlighted = hoverId ?? activeId;
  const yerevanPlaces = places.filter((place) => place.marz === "yerevan");

  function choosePlace(id: string) {
    setActiveId(id);
    const place = places.find((p) => p.id === id);
    if (place && marz && place.marz !== marz) setMarz(null);
    // After the list re-renders with the place in it.
    requestAnimationFrame(() => cardRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }

  function chooseMarz(next: MarzSlug | null) {
    setMarz((current) => (current === next ? null : next));
    setActiveId(null);
  }

  const dot = (place: PlaceView, frame: typeof ARMENIA_FRAME, size: "sm" | "md") => {
    const isOn = highlighted === place.id;
    const isDim = marz !== null && place.marz !== marz;
    return (
      <button
        key={place.id}
        type="button"
        aria-label={place.name}
        onClick={() => choosePlace(place.id)}
        onMouseEnter={() => setHoverId(place.id)}
        onMouseLeave={() => setHoverId(null)}
        onFocus={() => setHoverId(place.id)}
        onBlur={() => setHoverId(null)}
        style={projectPercent(frame, place.coords)}
        className={cn(
          "group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-1.5 outline-none",
          isOn ? "z-20" : "z-10",
          isDim && "opacity-25",
        )}
      >
        {isOn && <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" />}
        <span
          className={cn(
            "relative block rounded-full border-2 border-background bg-primary shadow-sm transition-transform group-focus-visible:ring-2 group-focus-visible:ring-ring",
            size === "sm" ? "size-2.5" : "size-2.5 md:size-3.5",
            place.featured && "bg-foreground",
            isOn && "scale-150",
          )}
        />
        {isOn && (
          <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-[11px] whitespace-nowrap text-background shadow-md">
            {place.name}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
      {/* The map: region outlines in SVG, places as buttons laid over it. */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="relative overflow-hidden rounded-[28px] bg-muted/60 p-3 md:p-6">
          <div className="relative" style={{ aspectRatio: `${ARMENIA_FRAME.width} / ${ARMENIA_FRAME.height}` }}>
            <svg
              viewBox={`0 0 ${ARMENIA_FRAME.width} ${ARMENIA_FRAME.height}`}
              className="absolute inset-0 h-full w-full"
              role="img"
              aria-label={labels.mapAria}
            >
              {MARZES.map((slug) => {
                const isOn = marz === slug;
                const has = counts.has(slug);
                return (
                  <path
                    key={slug}
                    d={MARZ_PATHS[slug]}
                    onClick={has ? () => chooseMarz(slug) : undefined}
                    className={cn(
                      "stroke-foreground/20 [stroke-width:1.5] transition-colors duration-300 [stroke-linejoin:round]",
                      isOn ? "fill-primary/15" : marz ? "fill-background/60" : "fill-background",
                      has && !isOn && "cursor-pointer hover:fill-primary/[0.07]",
                    )}
                  />
                );
              })}
              {MARZES.map((slug) => {
                const [x, y] = MARZ_LABEL_POINTS[slug];
                const count = counts.get(slug);
                if (slug === "yerevan") return null;
                return (
                  <g key={slug} className="pointer-events-none select-none">
                    <text
                      x={x}
                      y={y}
                      textAnchor="middle"
                      className={cn(
                        "fill-muted-foreground text-[15px] tracking-[0.12em] uppercase",
                        marz === slug && "fill-primary",
                      )}
                    >
                      {marzNames[slug]}
                    </text>
                    {count && (
                      <text x={x} y={y + 24} textAnchor="middle" className="fill-foreground font-serif text-[20px]">
                        {count}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {places.filter((place) => place.marz !== "yerevan").map((place) => dot(place, ARMENIA_FRAME, "md"))}

            {/* Yerevan on the big map: one marker that opens the city, whose places sit in the inset. */}
            {yerevanPlaces.length > 0 && (
              <button
                type="button"
                onClick={() => chooseMarz("yerevan")}
                style={projectPercent(ARMENIA_FRAME, [40.1792, 44.5152])}
                className={cn(
                  "absolute z-10 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-background font-serif text-sm shadow-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  marz === "yerevan" ? "bg-primary text-primary-foreground" : "bg-foreground text-background",
                )}
                aria-label={`${marzNames.yerevan}: ${yerevanPlaces.length}`}
              >
                {yerevanPlaces.length}
              </button>
            )}
          </div>

          {/* The Yerevan inset: under the map on phones, in the empty south-west corner on wider screens. */}
          {yerevanPlaces.length > 0 && (
            <div className="mt-3 w-1/2 rounded-[20px] bg-background/90 p-2 shadow-sm ring-1 ring-border backdrop-blur md:absolute md:bottom-6 md:left-6 md:mt-0 md:w-[30%] md:p-3">
              <div className="mb-1 flex items-baseline justify-between px-1">
                <span className="text-[9px] tracking-[0.18em] text-muted-foreground uppercase md:text-[10px]">
                  {labels.yerevanInset}
                </span>
                <span className="font-serif text-sm text-foreground">{yerevanPlaces.length}</span>
              </div>
              <div className="relative" style={{ aspectRatio: `${YEREVAN_FRAME.width} / ${YEREVAN_FRAME.height}` }}>
                <svg
                  viewBox={`0 0 ${YEREVAN_FRAME.width} ${YEREVAN_FRAME.height}`}
                  className="absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <path
                    d={YEREVAN_PATH}
                    onClick={() => chooseMarz("yerevan")}
                    className={cn(
                      "cursor-pointer stroke-border [stroke-width:3] transition-colors",
                      marz === "yerevan" ? "fill-primary/15" : "fill-muted",
                    )}
                  />
                </svg>
                {yerevanPlaces.map((place) => dot(place, YEREVAN_FRAME, "sm"))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* The list. */}
      <div>
        <div className="mb-6 flex flex-wrap gap-2">
          <Chip active={marz === null} onClick={() => chooseMarz(null)} label={labels.all} count={places.length} />
          {MARZES.filter((slug) => counts.has(slug)).map((slug) => (
            <Chip
              key={slug}
              active={marz === slug}
              onClick={() => chooseMarz(slug)}
              label={marzNames[slug]}
              count={counts.get(slug) ?? 0}
            />
          ))}
        </div>

        <p className="mb-4 text-[11px] tracking-[0.15em] text-muted-foreground uppercase" aria-live="polite">
          {labels.count.replace("{count}", String(visible.length))}
        </p>

        <ul className="border-b border-border">
          {visible.map((place) => {
            const isOn = highlighted === place.id;
            return (
              <li
                key={place.id}
                ref={(node) => {
                  if (node) cardRefs.current.set(place.id, node);
                  else cardRefs.current.delete(place.id);
                }}
                onMouseEnter={() => setHoverId(place.id)}
                onMouseLeave={() => setHoverId(null)}
                className={cn(
                  "relative scroll-mt-28 border-t border-border py-5 pl-5 transition-colors",
                  isOn && "bg-muted/50",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-5 bottom-5 left-0 w-0.5 rounded-full transition-colors",
                    isOn ? "bg-primary" : "bg-transparent",
                  )}
                />
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => choosePlace(place.id)}
                      className="text-left font-serif text-lg leading-snug text-foreground transition-colors outline-none hover:text-primary focus-visible:underline"
                    >
                      {place.name}
                    </button>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {place.locality}
                      {place.marz !== "yerevan" && ` · ${marzNames[place.marz]}`}
                      {place.meta && ` · ${place.meta}`}
                    </p>
                  </div>
                  {place.badge && (
                    <span className="shrink-0 rounded-full border border-primary/30 px-2 py-0.5 text-[10px] tracking-[0.12em] text-primary uppercase">
                      {place.badge}
                    </span>
                  )}
                </div>

                {place.note && <p className="mt-2 text-sm leading-relaxed text-foreground/80">{place.note}</p>}

                {(place.address || place.phone) && (
                  <div className="mt-3 flex flex-col gap-1.5 text-xs text-muted-foreground">
                    {place.address && (
                      <span className="flex items-center gap-2">
                        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                        {place.address}
                      </span>
                    )}
                    {place.phone && (
                      <a
                        href={`tel:${place.phone.replace(/\s/g, "")}`}
                        className="flex w-fit items-center gap-2 transition-colors hover:text-foreground"
                      >
                        <Phone aria-hidden="true" className="size-3.5 shrink-0" />
                        {place.phone}
                      </a>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                  <a
                    href={routeUrl(place.coords)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                  >
                    <Navigation aria-hidden="true" className="size-3.5" />
                    {labels.route}
                  </a>
                  <a
                    href={mapsUrl(place)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground underline decoration-muted-foreground/30 underline-offset-4 hover:text-foreground"
                  >
                    {labels.openInMaps}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border text-foreground hover:border-foreground/40",
      )}
    >
      {label}
      <span className={cn("tabular-nums", active ? "text-background/60" : "text-muted-foreground")}>{count}</span>
    </button>
  );
}
