import path from "node:path";
import { createRequire } from "node:module";
import { db } from "@/lib/db";
import { imageBytes } from "@/lib/portals/sreality";

export const dynamic = "force-dynamic";

/* A photo of a free listing as JPG, for the ad catalogues. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const row = Number.isInteger(id)
    ? (db()
        .prepare("SELECT images.url FROM images JOIN listings ON listings.id = images.listing_id WHERE images.id = ? AND images.kind = 'photo' AND listings.status = 'active'")
        .get(id) as { url: string } | undefined)
    : undefined;
  if (!row) return new Response("Not found", { status: 404 });
  try {
    // loaded at runtime so the bundler does not link the native module (fails on some Windows drives)
    const sharp = createRequire(path.join(process.cwd(), "package.json"))(["sh", "arp"].join("")) as typeof import("sharp").default;
    const jpg = await sharp(await imageBytes(row.url))
      .rotate()
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=604800" } });
  } catch {
    return new Response("Photo unavailable", { status: 502 });
  }
}
