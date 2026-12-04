// The site itself for search engines and AI assistants: schema.org Organization (name, logo,
// contact — what a brand panel or an assistant's answer about IMOVA draws on) and WebSite (the
// site name shown above results). Rendered on the home page only, as Google asks. Pure (Vitest).

export const CONTACT_EMAIL = "contact@imova.md";

// Public profiles elsewhere (Facebook, Instagram, …) — listed as sameAs, which ties them to the
// site as one brand. Add each one when it exists.
export const SOCIAL_PROFILES: readonly string[] = [];

export function siteJsonLd(siteUrl: string, description: string): Record<string, unknown> {
  const organization = {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: "IMOVA",
    url: `${siteUrl}/`,
    logo: { "@type": "ImageObject", url: `${siteUrl}/logo.png`, width: 460, height: 271 },
    description,
    email: CONTACT_EMAIL,
    areaServed: { "@type": "Country", name: "Moldova", identifier: "MD" },
    ...(SOCIAL_PROFILES.length > 0 ? { sameAs: [...SOCIAL_PROFILES] } : {}),
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "IMOVA",
        alternateName: "imova.md",
        url: `${siteUrl}/`,
        inLanguage: ["ro", "ru", "en"],
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };
}
