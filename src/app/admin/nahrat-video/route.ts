import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { currentUser } from "@/lib/auth";
import { dataDir } from "@/lib/db";

/* Videos are too big for a form post, so the editor streams the file here first and saves only its address.
   POST raw file body, header x-filename. Signed-in users only. */

const EXT: Record<string, string> = { "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov" };
const MAX = 2 * 1024 ** 3; // 2 GB

export async function POST(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Přihlaste se znovu." }, { status: 401 });
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = EXT[type];
  if (!ext) return Response.json({ error: "Nahrajte video ve formátu MP4, MOV nebo WebM." }, { status: 415 });
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX) return Response.json({ error: "Video je větší než 2 GB. Zkraťte ho nebo nahrajte na YouTube a vložte odkaz." }, { status: 413 });
  if (!req.body) return Response.json({ error: "Soubor je prázdný." }, { status: 400 });

  const month = new Date().toISOString().slice(0, 7);
  const dir = path.join(dataDir, "uploads", month);
  await fsp.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}${ext}`;
  const file = path.join(dir, name);
  let seen = 0;
  const counted = Readable.fromWeb(req.body as never).on("data", (c: Buffer) => {
    seen += c.length;
    if (seen > MAX) counted.destroy(new Error("too big"));
  });
  try {
    await pipeline(counted, fs.createWriteStream(file));
  } catch {
    await fsp.rm(file, { force: true });
    return Response.json({ error: "Nahrávání se přerušilo. Zkuste to znovu." }, { status: 400 });
  }
  return Response.json({ url: `/media/${month}/${name}` });
}
