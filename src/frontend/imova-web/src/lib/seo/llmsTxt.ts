import { searchHref } from "@/lib/search/filters";
import { CONTACT_EMAIL } from "./siteJsonLd";

// /llms.txt (llmstxt.org): a short plain-Markdown summary of the site for AI assistants that read
// the web — what IMOVA is and where its public pages are. In English, the language assistants
// handle best; the pages it points at exist in all three. Pure (Vitest).
export function llmsTxt(siteUrl: string): string {
  const link = (label: string, path: string, note: string) => `- [${label}](${siteUrl}${path}): ${note}`;

  return `# IMOVA

> IMOVA (imova.md) is a real estate listings marketplace for the Republic of Moldova: apartments, houses, land, commercial spaces, garages and rooms for sale and for rent, published by private owners and by real estate agencies. Publishing is free for private owners (an account with a confirmed email is needed). Listings are reviewed before they go live and expire after six months unless renewed. The site is in Romanian, Russian and English.

Every page exists in three languages: Romanian without a prefix (${siteUrl}/search), Russian under /ru/ and English under /en/. Prices are shown in the listing's currency (EUR, MDL or USD) with an approximate EUR or MDL equivalent. Contact details of a listing are revealed on request on its page; visitors can also message the publisher in the site after signing in.

## Main pages

${[
  link("Home", "/", "newest listings and a map of Moldova with listings per town"),
  link("Properties for sale", searchHref({ transactionType: ["Sale"] }), "search with filters for type, place, price, area and every property detail"),
  link("Properties for rent", searchHref({ transactionType: ["Rent"] }), "rentals, with rental terms such as deposit, lease period and pets"),
  link("Map search", "/map", "the same search as pins on a map"),
  link("Real estate agencies", "/agencies", "directory of agencies publishing on IMOVA, each with its own page and listings"),
].join("\n")}

## Listings

Each listing has a short number and a readable address: ${siteUrl}/property/<number>-<words-from-the-title>. All public listings are in the sitemap: ${siteUrl}/sitemap.xml

## Policies

${[
  link("Terms of use", "/en/terms", "rules for publishing and using the site"),
  link("Privacy policy", "/en/privacy", "what personal data is processed and why"),
].join("\n")}

## Contact

${CONTACT_EMAIL}
`;
}
