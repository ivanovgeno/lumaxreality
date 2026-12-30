import { drawPreview, previewOf } from "@/lib/preview";

export const dynamic = "force-dynamic";

// drawing takes a while and one shared link is asked for by several robots at once
const cache = new Map<string, Promise<{ jpg: Buffer; complete: boolean }>>();
const KEEP = 60;

/* Share preview of a page: /nahled/egypt, /nahled/nemovitost/0061 */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const preview = previewOf((await params).key);
  if (!preview) return new Response("Not found", { status: 404 });
  const id = JSON.stringify(preview); // the content itself, so a changed price is never served from memory
  let job = cache.get(id);
  if (!job) {
    job = drawPreview(preview);
    cache.set(id, job);
    if (cache.size > KEEP) cache.delete(cache.keys().next().value!);
    job.then((r) => r.complete || cache.delete(id)).catch(() => cache.delete(id));
  }
  const { jpg, complete } = await job;
  return new Response(new Uint8Array(jpg), {
    headers: { "content-type": "image/jpeg", "cache-control": `public, max-age=${complete ? 86400 : 60}` },
  });
}
