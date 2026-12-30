import { metaFeed } from "@/lib/ads-feeds";

export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(await metaFeed(), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" },
  });
}
