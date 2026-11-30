"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { insideMoldova, MAP_ASPECT_RATIO, TOP_PLACES, type MapPlace } from "@/lib/home/moldovaMap";
import { cn } from "@/lib/utils/cn";

export type MoldovaMapPlace = MapPlace & {
  href: string;
  // "Chișinău: 13 anunțuri" — the link's accessible name.
  ariaLabel: string;
  countText: string;
};

// Columns of dots across the map, whatever its size.
const DOT_COLUMNS = 34;

// Moldova as a field of dots (decorative, drawn on a canvas and redrawn when the box resizes) with a
// dot per place that has listings, sized by how many, and beside it the busiest places as a ranked
// list (name, count, a bar against the busiest). The names are only in the list — on a map this
// small the central towns sit millimetres apart and labels would cover each other. Pointing at a row
// lights its dot and the other way round. Every place is a link to it on /map; the dots of listed
// places are hidden from keyboards and screen readers, since their row is the same link.
export function MoldovaMap({
  places,
  ariaLabel,
  listTitle,
  className,
}: {
  places: MoldovaMapPlace[];
  ariaLabel: string;
  listTitle: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const container = box.current;
    const element = canvas.current;
    if (!container || !element) return;

    const draw = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      const ctx = element.getContext("2d");
      if (!ctx || width === 0 || height === 0) return;
      const dpr = window.devicePixelRatio || 1;
      element.width = Math.round(width * dpr);
      element.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(117, 146, 172, 0.55)"; // ink-400

      const step = width / DOT_COLUMNS;
      const radius = step * 0.24;
      for (let y = step / 2; y < height; y += step) {
        for (let x = step / 2; x < width; x += step) {
          if (!insideMoldova({ x: x / width, y: y / height })) continue;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const listed = places.slice(0, TOP_PLACES);
  const listedKeys = new Set(listed.map((p) => p.key));
  const busiest = places[0]?.count ?? 0;
  const hover = (key: string) => ({
    onMouseEnter: () => setActive(key),
    onMouseLeave: () => setActive(null),
    onFocus: () => setActive(key),
    onBlur: () => setActive(null),
  });

  return (
    <nav aria-label={ariaLabel} className={cn("flex flex-col items-center gap-5 sm:flex-row sm:gap-8", className)}>
      <div ref={box} className="relative w-[160px] shrink-0 sm:w-[190px] lg:w-[210px]" style={{ aspectRatio: MAP_ASPECT_RATIO }}>
        <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
        {places.map((place) => {
          if (!place.position) return null;
          const size = 8 + Math.round(place.weight * 12);
          const inList = listedKeys.has(place.key);
          const lit = active === place.key;
          return (
            <Link
              key={place.key}
              href={place.href}
              aria-label={inList ? undefined : place.ariaLabel}
              aria-hidden={inList || undefined}
              tabIndex={inList ? -1 : undefined}
              title={place.name}
              {...hover(place.key)}
              className={cn(
                "group absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent-500",
                lit && "z-10",
              )}
              style={{ left: `${place.position.x * 100}%`, top: `${place.position.y * 100}%` }}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute rounded-full bg-accent-500/20 transition-transform group-hover:scale-125 motion-reduce:transition-none",
                  lit && "scale-150 bg-accent-500/30",
                )}
                style={{ width: size * 2, height: size * 2 }}
              />
              <span
                aria-hidden
                className={cn("relative rounded-full bg-accent-500 transition-transform motion-reduce:transition-none", lit && "scale-125 ring-2 ring-white")}
                style={{ width: size, height: size }}
              />
            </Link>
          );
        })}
      </div>

      {listed.length > 0 && (
        <div className="w-full max-w-xs sm:w-52">
          <p className="mb-1.5 px-2.5 text-xs font-semibold uppercase tracking-[0.07em] text-ink-500">{listTitle}</p>
          <ol>
            {listed.map((place) => (
              <li key={place.key}>
                <Link
                  href={place.href}
                  aria-label={place.ariaLabel}
                  {...hover(place.key)}
                  className={cn(
                    "relative grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg px-2.5 pb-2.5 pt-1.5 text-sm text-ink-800 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-500",
                    active === place.key ? "bg-accent-100/60" : "hover:bg-accent-100/60",
                  )}
                >
                  <span className="truncate font-medium">{place.name}</span>
                  <span className="font-semibold tabular-nums text-ink-950">{place.countText}</span>
                  <span aria-hidden className="absolute inset-x-2.5 bottom-1 h-0.5 rounded-full bg-accent-100">
                    <span className="block h-full rounded-full bg-accent-400" style={{ width: `${(place.count / busiest) * 100}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}
    </nav>
  );
}
