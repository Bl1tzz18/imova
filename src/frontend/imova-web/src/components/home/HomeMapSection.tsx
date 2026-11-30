import { getLocale, getTranslations } from "next-intl/server";
import { MoldovaMap, type MoldovaMapPlace } from "@/components/home/MoldovaMap";
import { LinkButton } from "@/components/ui/Button";
import { mapPlaces, placeSearch } from "@/lib/home/moldovaMap";
import { MAP_PATH, searchHref } from "@/lib/search/filters";
import type { ListingPlace } from "@/types/listing";

// "Caută pe hartă": the map's own section, after the newest listings. A white card — the owners'
// band right under it is already dark — with the invitation on one side and Moldova in dots plus the
// busiest towns on the other, each opening that place on the map. On a phone (and up to a laptop
// width, where the map and its list need the room) the map comes first, as the picture, and the
// button last, within thumb reach.
export async function HomeMapSection({ places }: { places: ListingPlace[] }) {
  const [t, locale] = await Promise.all([getTranslations("HomeMap"), getLocale()]);
  const numbers = new Intl.NumberFormat(locale);
  const shown: MoldovaMapPlace[] = mapPlaces(places, locale).map((place) => ({
    ...place,
    href: searchHref(placeSearch(place), "map"),
    ariaLabel: t("spotLabel", { place: place.name, count: place.count }),
    countText: numbers.format(place.count),
  }));

  return (
    <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
      <div className="grid items-center gap-7 rounded-3xl border border-line bg-white px-5 py-7 sm:px-10 sm:py-9 lg:grid-cols-[1fr_auto] lg:gap-10 lg:px-14">
        <div className="flex flex-col items-stretch gap-3 sm:items-start">
          <span className="text-xs font-bold uppercase tracking-[0.09em] text-accent-600">{t("kicker")}</span>
          <h2 className="text-balance font-display text-2xl font-medium text-ink-950 sm:text-3xl">{t("title")}</h2>
          <p className="max-w-md text-sm text-ink-500 sm:text-base">{t("text")}</p>
          <LinkButton href={MAP_PATH} className="mt-2 justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
              <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14" />
            </svg>
            {t("button")}
          </LinkButton>
        </div>
        <MoldovaMap places={shown} ariaLabel={t("mapLabel")} listTitle={t("topPlaces")} className="order-first lg:order-none" />
      </div>
    </section>
  );
}
