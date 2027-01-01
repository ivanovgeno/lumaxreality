import { servePartnerFeed } from "@/lib/partner-feeds";

export const dynamic = "force-dynamic";

/** /feeds/partner/<token>.xml — the feed of one portal, set up in Administrace → Propojení. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const xml = servePartnerFeed((await params).token.replace(/\.xml$/, ""));
  if (!xml) return new Response("Feed neexistuje nebo je vypnutý.", { status: 404 });
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
