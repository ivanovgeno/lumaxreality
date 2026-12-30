import { googleFeed } from "@/lib/ads-feeds";

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(googleFeed(), {
    headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "public, max-age=900" },
  });
}
