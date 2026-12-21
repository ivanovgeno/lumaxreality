import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readSession } from "@/lib/session";

/* Optimistic gate for the administration; every admin server action re-checks the session itself. */
export async function proxy(req: NextRequest) {
  const ok = await readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!ok) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/prihlaseni";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/((?!prihlaseni|nahrat-video).*)"], // the video upload checks the session itself and must not be buffered
};
