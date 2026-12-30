import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { dataDir } from "../db";

/* Poski promises its photo links only "at the time of the export", so the website keeps its own copy:
   <data>/uploads/poski/<id>/<hash of the link>.jpg. The same link always gives the same file, so a photo is downloaded once. */

const MAX_BYTES = 20 * 1024 * 1024;
const PARALLEL = 4;

const folder = (poskiId: string) => path.join(dataDir, "uploads", "poski", poskiId);
const safeId = (poskiId: string) => /^[\w-]{1,40}$/.test(poskiId);

function extension(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return ".jpg";
  if (b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return ".png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return ".webp";
  return null;
}

/** Local addresses of the photos in the same order. A photo that cannot be downloaded keeps its Poski link until the next run. */
export async function localPhotos(poskiId: string, urls: string[]): Promise<{ urls: string[]; failed: number }> {
  if (!safeId(poskiId) || !urls.length) return { urls, failed: 0 };
  const dir = folder(poskiId);
  await fs.mkdir(dir, { recursive: true });
  const have = new Map((await fs.readdir(dir)).map((f) => [path.parse(f).name, f]));
  const out = [...urls];
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const i = next++;
      const name = crypto.createHash("sha1").update(urls[i]).digest("hex").slice(0, 20);
      let file = have.get(name);
      if (!file) {
        try {
          if (!/^https?:\/\//i.test(urls[i])) throw new Error("not a link");
          const res = await fetch(urls[i], { signal: AbortSignal.timeout(30_000) });
          if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error(`HTTP ${res.status}`);
          const data = Buffer.from(await res.arrayBuffer());
          const ext = extension(data);
          if (!ext || data.length > MAX_BYTES) throw new Error("not a photo");
          file = name + ext;
          await fs.writeFile(path.join(dir, `${file}.part`), data);
          await fs.rename(path.join(dir, `${file}.part`), path.join(dir, file)); // never a half-written photo
          have.set(name, file);
        } catch {
          failed++;
          continue;
        }
      }
      out[i] = `/media/poski/${poskiId}/${file}`;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return { urls: out, failed };
}

/** Delete the copies this listing no longer shows. */
export async function dropUnusedPhotos(poskiId: string, used: string[]) {
  if (!safeId(poskiId)) return;
  const keep = new Set(used.map((u) => path.basename(u)));
  const files = await fs.readdir(folder(poskiId)).catch(() => [] as string[]);
  for (const f of files) if (!keep.has(f)) await fs.rm(path.join(folder(poskiId), f), { force: true });
}
