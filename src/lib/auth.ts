import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, readSession } from "./session";
import { getUser, type User, OWNER_FIELDS } from "./users";
import type { Listing } from "./listings";

/** The signed-in, still active user whose session has not been revoked; null otherwise. */
export async function currentUser(): Promise<User | null> {
  const claims = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const u = getUser(claims.userId);
  if (!u || !u.active || u.session_epoch !== claims.epoch) return null;
  // the owner's private notes about a broker never travel to that broker's own pages
  if (u.role !== "owner") for (const f of OWNER_FIELDS) delete u[f];
  return u;
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/admin/prihlaseni");
  return u;
}

export async function requireOwner(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "owner") redirect("/admin?odepreno=1");
  return u;
}

export const isOwner = (u: User) => u.role === "owner";

/** Brokers manage only their own listings; the owner manages all. */
export const canEdit = (u: User, l: Pick<Listing, "broker_id">) => isOwner(u) || l.broker_id === u.id;
