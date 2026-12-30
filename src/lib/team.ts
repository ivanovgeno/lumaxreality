import "server-only";
import { publicBrokers, type User } from "./users";
import { CONTACT, PEOPLE } from "@/components/site";

/* Who the web shows as the team: public broker profiles from the administration plus people without an account yet.
   key is what an enquiry form carries; the recipient's address is always looked up here, never taken from the form. */

export type Member = Pick<User, "name" | "title"> &
  Partial<Pick<User, "id" | "phone" | "email" | "photo_url" | "region" | "languages" | "bio" | "whatsapp" | "instagram" | "facebook" | "linkedin">> & { key: string };

// an account may be saved with or without the academic title ("Ing.", "JUDr.")
const bare = (n: string) => n.trim().toLowerCase().replace(/^(?:\p{L}+\.\s*)+/u, "");
const same = (a: string, b: string) => bare(a) === bare(b);

export function team(): Member[] {
  const users: Member[] = publicBrokers().map((u) => ({
    ...u,
    // until a photo is uploaded in the administration, the one from the list stays
    photo_url: u.photo_url ?? PEOPLE.find((p) => same(p.name, u.name))?.photo_url ?? null,
    key: `u-${u.id}`,
  }));
  if (!users.length) users.push({ key: "kancelar", name: CONTACT.person, title: CONTACT.role, phone: CONTACT.phone, email: CONTACT.email, photo_url: "/photos/tym/maxmilian-dlabola.webp" });
  const rest = PEOPLE.filter((p) => !users.some((u) => same(u.name, p.name)));
  // the company directors first, then the brokers
  return [...users, ...rest].sort((a, b) => Number(isDirector(b)) - Number(isDirector(a)));
}

export const isDirector = (m: Pick<Member, "title">) => /jednatel/i.test(m.title);

export const memberByKey = (key: string): Member | null => team().find((m) => m.key === key) ?? null;
