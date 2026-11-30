// Security headers sent with every response of the web app (next.config.js `headers()`). Plain
// CommonJS so next.config.js can require it; covered by src/lib/security/securityHeaders.test.ts.
//
// The Content-Security-Policy deliberately leaves scripts, styles, images and connections alone:
// the pages load the Google sign-in script, photos from Azure Blob Storage, map tiles and inline
// scripts of their own (Next's, the public config, JSON-LD), and a script allowlist with
// 'unsafe-inline' would add breakage risk without real XSS protection — that needs nonces. What it
// does enforce is cheap and safe: no framing (clickjacking), no <base> or plugin injection, and forms
// only submit to this site.
const contentSecurityPolicy = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  // Browsers ignore it over plain http (localhost), so it's safe to send everywhere. Two years,
  // subdomains included (api.imova.md, dev.imova.md are all https); no "preload" yet — that list is
  // hard to leave.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // For browsers without frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nothing on the site uses these.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // Google's sign-in popup must still be able to talk back to the page.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

module.exports = { securityHeaders, contentSecurityPolicy };
