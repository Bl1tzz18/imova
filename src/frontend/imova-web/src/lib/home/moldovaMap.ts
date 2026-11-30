import { MOLDOVA_OUTLINE } from "@/lib/home/moldovaOutline";
import type { SearchState } from "@/lib/search/filters";
import type { ListingPlace } from "@/types/listing";

// The home page's map of Moldova (MoldovaMap): a field of dots inside the border, with one spot per
// place that has listings. Positions are fractions of the map box (0–1 from the left and from the
// top), so the spots can be laid out with plain percentages and the dots drawn at any size.
// Pure (Vitest-covered).

// Longitude is squeezed by cos(47°), Moldova's middle latitude, so the country keeps its shape.
const LONGITUDE_SCALE = Math.cos((47 * Math.PI) / 180);

const xs = MOLDOVA_OUTLINE.map(([lon]) => lon * LONGITUDE_SCALE);
const ys = MOLDOVA_OUTLINE.map(([, lat]) => lat);
const MIN_X = Math.min(...xs);
const MAX_X = Math.max(...xs);
const MIN_Y = Math.min(...ys);
const MAX_Y = Math.max(...ys);

// Width ÷ height of the country as drawn — the map box takes this aspect ratio.
export const MAP_ASPECT_RATIO = (MAX_X - MIN_X) / (MAX_Y - MIN_Y);

export type MapPoint = { x: number; y: number };

export function project(longitude: number, latitude: number): MapPoint {
  return {
    x: (longitude * LONGITUDE_SCALE - MIN_X) / (MAX_X - MIN_X),
    y: (MAX_Y - latitude) / (MAX_Y - MIN_Y),
  };
}

// Whether a point of the map box (same 0–1 fractions) falls inside the border (ray casting).
export function insideMoldova({ x, y }: MapPoint): boolean {
  const px = MIN_X + x * (MAX_X - MIN_X);
  const py = MAX_Y - y * (MAX_Y - MIN_Y);
  let inside = false;
  for (let i = 0, j = MOLDOVA_OUTLINE.length - 1; i < MOLDOVA_OUTLINE.length; j = i++) {
    const xi = MOLDOVA_OUTLINE[i][0] * LONGITUDE_SCALE;
    const yi = MOLDOVA_OUTLINE[i][1];
    const xj = MOLDOVA_OUTLINE[j][0] * LONGITUDE_SCALE;
    const yj = MOLDOVA_OUTLINE[j][1];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// How many places the map lists beside it, busiest first; the rest are only dots.
export const TOP_PLACES = 5;

export type MapPlace = {
  // Unique across kinds (a raion and a locality can't share a Guid, but the kind keeps it obvious).
  key: string;
  kind: ListingPlace["kind"];
  id: string;
  raionId: string;
  name: string;
  count: number;
  // Where its listings are, on average; null when none of them has coordinates (listed, no dot).
  position: MapPoint | null;
  // 0–1: how big the dot is drawn, by the square root of the count against the busiest place's.
  weight: number;
};

// The API's places (already grouped: a municipality as a whole, otherwise the town or village),
// named in the page's language (CUATM's Russian names, Romanian for the rest) and sorted busiest
// first, then by name.
export function mapPlaces(places: readonly ListingPlace[], locale: string): MapPlace[] {
  const busiest = Math.max(0, ...places.map((p) => p.count));
  return places
    .filter((p) => p.count > 0)
    .map((p) => ({
      key: `${p.kind}:${p.id}`,
      kind: p.kind,
      id: p.id,
      raionId: p.raionId,
      name: (locale === "ru" && p.nameRu?.trim()) || p.nameRo,
      count: p.count,
      position: p.latitude != null && p.longitude != null ? project(p.longitude, p.latitude) : null,
      weight: Math.sqrt(p.count / busiest),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, locale));
}

// The search a place opens: a municipality by its raion, a town or village by its locality.
export function placeSearch(place: Pick<MapPlace, "kind" | "id" | "raionId">): SearchState {
  return place.kind === "raion" ? { raionId: [place.id] } : { raionId: [place.raionId], localitateId: [place.id] };
}
