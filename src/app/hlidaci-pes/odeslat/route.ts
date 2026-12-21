import crypto from "node:crypto";
import { sendDigests } from "@/lib/watchdogs";

export const dynamic = "force-dynamic";

/* Daily e-mail to buyers with new listings matching their search, for an outside scheduler:
   GET or POST /hlidaci-pes/odeslat with "Authorization: Bearer <WATCHDOG_TOKEN>".
   Without RESEND_API_KEY and MAIL_FROM nothing is sent (dry run); the office can still send by hand from the admin. */
async function run(req: Request) {
  const want = process.env.WATCHDOG_TOKEN;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = Boolean(want) && got.length === want!.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want!));
  if (!ok) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await sendDigests());
}

export const GET = run;
export const POST = run;
