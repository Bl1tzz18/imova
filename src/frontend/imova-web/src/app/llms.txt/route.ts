import { llmsTxt } from "@/lib/seo/llmsTxt";
import { siteUrl } from "@/lib/site";

// /llms.txt (see lib/seo/llmsTxt.ts). Rendered per request: SITE_URL is the deployment's, not the
// build's.
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(llmsTxt(siteUrl()), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
