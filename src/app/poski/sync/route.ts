import crypto from "node:crypto";
import { importFromPoski } from "@/lib/poski/import";

export const dynamic = "force-dynamic";

/* Regular import from Poski REAL for an outside scheduler (Render cron job, cron-job.org …):
   GET or POST /poski/sync with the header "Authorization: Bearer <POSKI_SYNC_TOKEN>". */
async function run(req: Request) {
  const want = process.env.POSKI_SYNC_TOKEN;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = Boolean(want) && got.length === want!.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want!));
  if (!ok) return Response.json({ error: "unauthorized" }, { status: 401 });
  const report = await importFromPoski();
  return Response.json(report, { status: report.errors.length && !(report.created + report.updated + report.unchanged) ? 502 : 200 });
}

export const GET = run;
export const POST = run;
