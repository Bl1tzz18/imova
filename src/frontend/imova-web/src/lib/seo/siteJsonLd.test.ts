import { describe, expect, it } from "vitest";
import { siteJsonLd } from "./siteJsonLd";

describe("siteJsonLd", () => {
  const data = siteJsonLd("https://imova.md", "Imobiliare în Moldova");
  const graph = data["@graph"] as Record<string, unknown>[];
  const organization = graph.find((node) => node["@type"] === "Organization")!;
  const website = graph.find((node) => node["@type"] === "WebSite")!;

  it("describes IMOVA as an organization with an absolute logo and the contact address", () => {
    expect(organization.name).toBe("IMOVA");
    expect(organization.url).toBe("https://imova.md/");
    expect((organization.logo as { url: string }).url).toBe("https://imova.md/logo.png");
    expect(organization.email).toBe("contact@imova.md");
    expect(organization.description).toBe("Imobiliare în Moldova");
  });

  it("names the website and links it to its publisher", () => {
    expect(website.name).toBe("IMOVA");
    expect(website.url).toBe("https://imova.md/");
    expect(website.publisher).toEqual({ "@id": organization["@id"] });
  });

  it("leaves sameAs out while there are no social profiles", () => {
    expect(organization).not.toHaveProperty("sameAs");
  });
});
