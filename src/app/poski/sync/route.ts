import crypto from "node:crypto";
import { lastPoskiRuns } from "@/lib/poski/import";
import { startPoski } from "@/lib/poski/jobs";

export const dynamic = "force-dynamic";

/* Regular exchange with Poski REAL (listings, enquiries, waiting exports) for an outside scheduler (Render cron job, cron-job.org …):
   GET or POST /poski/sync with the header "Authorization: Bearer <POSKI_SYNC_TOKEN>". */
async function run(req: Request) {
  const want = process.env.POSKI_SYNC_TOKEN;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = Boolean(want) && got.length === want!.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want!));
  if (!ok) return Response.json({ error: "unauthorized" }, { status: 401 });
  const before = lastPoskiRuns(1)[0]?.id ?? 0;
  await startPoski("all");
  const runs = lastPoskiRuns(10).filter((r) => r.id > before);
  return Response.json({ runs }, { status: runs.some((r) => !r.ok) ? 502 : 200 });
}

export const GET = run;
export const POST = run;
