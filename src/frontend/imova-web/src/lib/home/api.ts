import type { ListingPlace } from "@/types/listing";

// Where the Active listings are, by place, busiest first (the home page's map). Public and the same
// for everyone, so no session. An empty map when the API fails — the rest of the page still works.
export async function getListingPlaces(): Promise<ListingPlace[]> {
  const apiUrl = process.env.API_URL ?? "http://localhost:8080";
  try {
    const res = await fetch(`${apiUrl}/api/v1/listings/places`, { cache: "no-store" });
    return res.ok ? ((await res.json()) as ListingPlace[]) : [];
  } catch {
    return [];
  }
}
