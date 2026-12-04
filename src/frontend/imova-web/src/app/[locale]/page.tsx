import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/config";
import { localeAlternates } from "@/i18n/localePaths";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/home/Hero";
import { HomeBrowse } from "@/components/home/HomeBrowse";
import { HomeMapSection } from "@/components/home/HomeMapSection";
import { LinkButton } from "@/components/ui/Button";
import { getListingPlaces } from "@/lib/home/api";
import { newestListings } from "@/lib/search/api";
import { NEWEST_COUNT } from "@/components/home/HomeBrowse";
import { jsonLdScript } from "@/lib/listing/seo";
import { siteJsonLd } from "@/lib/seo/siteJsonLd";
import { siteUrl } from "@/lib/site";

// The home page in each language, under its own address (title, description and share card come
// from the layout).
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { alternates: localeAlternates(isLocale(locale) ? locale : "ro", "/") };
}

export default async function Home() {
  const [newest, places, t, tCommon, tMeta] = await Promise.all([
    newestListings(NEWEST_COUNT),
    getListingPlaces(),
    getTranslations("Home"),
    getTranslations("Common"),
    getTranslations("Meta"),
  ]);
  if (!newest) throw new Error("Failed to fetch the newest listings");

  const valueProps = [
    { key: "noCommission", d: "M12 3v18M17 7.5c0-1.7-2.2-3-5-3s-5 1.3-5 3 2.2 3 5 3 5 1.3 5 3-2.2 3-5 3-5-1.3-5-3" },
    {
      key: "directSource",
      d: "M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
    },
    { key: "quickPublish", d: "M12 8v4l3 3M12 3a9 9 0 1 0 9 9" },
    {
      key: "nationalCoverage",
      d: "M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11Z M12 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    },
  ] as const;

  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(siteJsonLd(siteUrl(), tMeta("siteDescription"))) }}
      />
      <main className="flex-1">
        <Hero />

        <HomeBrowse listings={newest.items} totalCount={newest.totalCount} addListingLabel={tCommon("addListing")} />

        <HomeMapSection places={places} />

        {/* For owners: one invitation, with the reasons to list here beside it. */}
        <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 sm:pb-20">
          <div className="grid gap-8 rounded-3xl bg-brand-900 p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14 lg:p-12">
            <div>
              <h2 className="text-balance font-display text-2xl font-medium text-white sm:text-3xl">{t("ctaTitle")}</h2>
              <p className="mt-3 max-w-md text-sm text-brand-100 sm:text-base">{t("ctaSubtitle")}</p>
              <LinkButton href="/properties/new" size="lg" className="mt-6">
                {t("ctaButton")}
              </LinkButton>
            </div>
            <ul className="grid gap-5 sm:grid-cols-2">
              {valueProps.map((item) => (
                <li key={item.key} className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-brand-200">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
                      <path d={item.d} />
                    </svg>
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-white">{t(`valueProps.${item.key}.title`)}</span>
                    <span className="mt-0.5 block text-sm text-brand-100/80">{t(`valueProps.${item.key}.description`)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
