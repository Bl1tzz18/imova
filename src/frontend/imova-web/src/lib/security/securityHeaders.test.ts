import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "../../../security-headers.js";

const header = (name: string) => securityHeaders.find((h: { key: string }) => h.key === name)?.value;

describe("securityHeaders", () => {
  it("forbids framing the site (clickjacking)", () => {
    expect(contentSecurityPolicy).toContain("frame-ancestors 'none'");
    expect(header("X-Frame-Options")).toBe("DENY");
  });

  it("keeps the CSP to rules that can't break the pages' scripts, photos or map", () => {
    for (const directive of ["default-src", "script-src", "style-src", "img-src", "connect-src", "upgrade-insecure-requests"]) {
      expect(contentSecurityPolicy).not.toContain(directive);
    }
    expect(contentSecurityPolicy).toContain("base-uri 'self'");
    expect(contentSecurityPolicy).toContain("object-src 'none'");
    expect(contentSecurityPolicy).toContain("form-action 'self'");
  });

  it("sends HSTS, nosniff and a referrer policy that never leaks full URLs elsewhere", () => {
    expect(header("Strict-Transport-Security")).toMatch(/^max-age=\d{8,}; includeSubDomains$/);
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });

  it("lets Google's sign-in popup reach the page", () => {
    expect(header("Cross-Origin-Opener-Policy")).toBe("same-origin-allow-popups");
  });
});
