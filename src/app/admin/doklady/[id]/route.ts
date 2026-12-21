import fs from "node:fs";
import path from "node:path";
import { currentUser, isOwner } from "@/lib/auth";
import { getDoc, PRIVATE_DIR } from "@/lib/documents";
import { getListing } from "@/lib/listings";
import { getCost } from "@/lib/finance";

export const dynamic = "force-dynamic";

/* Contracts and receipts: only the owner, the listing's broker, the cost's broker or the uploader get the file. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await currentUser();
  if (!me) return new Response("Přihlaste se.", { status: 401 });
  const doc = getDoc(Number((await params).id));
  if (!doc) return new Response("Nenalezeno.", { status: 404 });
  const allowed =
    isOwner(me) ||
    doc.uploaded_by === me.id ||
    (doc.listing_id != null && getListing(doc.listing_id)?.broker_id === me.id) ||
    (doc.cost_id != null && getCost(doc.cost_id)?.broker_id === me.id);
  if (!allowed) return new Response("Nenalezeno.", { status: 404 });

  const abs = path.join(PRIVATE_DIR, doc.file);
  if (!abs.startsWith(PRIVATE_DIR) || !fs.existsSync(abs)) return new Response("Soubor chybí.", { status: 404 });
  const ext = doc.file.split(".").pop();
  const name = `${doc.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "doklad"}.${ext}`;
  const inline = new URL(req.url).searchParams.get("stahnout") === null && /^(application\/pdf|image\/)/.test(doc.mime);
  return new Response(fs.readFileSync(abs), {
    headers: {
      "content-type": doc.mime,
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="doklad.${ext}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    },
  });
}
