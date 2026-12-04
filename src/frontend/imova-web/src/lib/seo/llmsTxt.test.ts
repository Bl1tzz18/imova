import { describe, expect, it } from "vitest";
import { llmsTxt } from "./llmsTxt";

describe("llmsTxt", () => {
  const text = llmsTxt("https://imova.md");

  it("starts with the site name and a one-paragraph summary, as llmstxt.org expects", () => {
    expect(text.startsWith("# IMOVA\n\n> ")).toBe(true);
  });

  it("links the public pages with absolute addresses", () => {
    expect(text).toContain("(https://imova.md/search?transactionType=Sale)");
    expect(text).toContain("(https://imova.md/search?transactionType=Rent)");
    expect(text).toContain("(https://imova.md/agencies)");
    expect(text).toContain("https://imova.md/sitemap.xml");
  });

  it("never points at private pages", () => {
    for (const path of ["/account", "/messages", "/admin", "/my-listings", "/properties/new"]) {
      expect(text).not.toContain(`imova.md${path}`);
    }
  });
});
