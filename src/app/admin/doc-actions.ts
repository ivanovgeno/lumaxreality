"use server";

import { revalidatePath } from "next/cache";
import { canEdit, isOwner, requireUser } from "@/lib/auth";
import { getListing } from "@/lib/listings";
import { getCost } from "@/lib/finance";
import { audit } from "@/lib/audit";
import { DOC_KINDS, getDoc, removeDoc, storeDoc, type DocKind } from "@/lib/documents";

export type DocState = { ok?: string; error?: string; n?: number } | null;

export async function uploadDocsAction(_prev: DocState, fd: FormData): Promise<DocState> {
  const me = await requireUser();
  const listing = getListing(Number(fd.get("listing_id")));
  if (!listing || !canEdit(me, listing)) return { error: "K této zakázce nemáte přístup." };
  const kind = String(fd.get("kind"));
  if (!(kind in DOC_KINDS)) return { error: "Vyberte druh dokladu." };
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Vyberte soubor." };
  const title = files.length === 1 ? String(fd.get("title") ?? "") : null;
  const errors: string[] = [];
  for (const f of files) {
    const r = await storeDoc(f, { listing_id: listing.id, cost_id: null, kind: kind as DocKind, title, uploaded_by: me.id });
    if (r.error) errors.push(r.error);
  }
  revalidatePath(`/admin/inzeraty/${listing.id}`);
  const saved = files.length - errors.length;
  if (saved) audit(me, "Nahrán doklad", `${listing.number} ${listing.title}`, `${DOC_KINDS[kind as DocKind]}, souborů: ${saved}`);
  if (errors.length) return { error: `${saved ? `Uloženo ${saved}, ` : ""}${errors.join(" ")}`, n: saved ? Date.now() : undefined };
  return { ok: saved === 1 ? "Doklad uložen." : `Uloženo ${saved} dokladů.`, n: Date.now() };
}

export async function deleteDocAction(fd: FormData) {
  const me = await requireUser();
  const d = getDoc(Number(fd.get("id")));
  if (!d) return;
  const listing = d.listing_id ? getListing(d.listing_id) : null;
  const cost = d.cost_id ? getCost(d.cost_id) : null;
  const allowed = isOwner(me) || d.uploaded_by === me.id || (listing && canEdit(me, listing)) || cost?.broker_id === me.id;
  if (!allowed) return;
  removeDoc(d);
  audit(me, "Smazán doklad", d.title, listing ? `${listing.number} ${listing.title}` : null);
  if (d.listing_id) revalidatePath(`/admin/inzeraty/${d.listing_id}`);
  revalidatePath("/admin/vykon");
}
