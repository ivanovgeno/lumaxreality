import "server-only";
import { publicBrokers, type User } from "./users";
import { getContent, hasContent, type Person } from "./content";
import { CONTACT, PEOPLE } from "@/components/site";

/* Who the web shows as the team: public broker profiles from the administration plus people without an account.
   Those people, and the order of everyone, are edited in Administrace → Tým a účty.
   key is what an enquiry form carries; the recipient's address is always looked up here, never taken from the form. */

export type Member = Pick<User, "name" | "title"> &
  Partial<Pick<User, "id" | "phone" | "email" | "photo_url" | "region" | "languages" | "bio" | "whatsapp" | "instagram" | "facebook" | "linkedin">> & { key: string };

// an account may be saved with or without the academic title ("Ing.", "JUDr.")
const bare = (n: string) => n.trim().toLowerCase().replace(/^(?:\p{L}+\.\s*)+/u, "");
const same = (a: string, b: string) => bare(a) === bare(b);

const OFFICE_KEY = "kancelar"; // stands for the owner until the first account exists
/** Rows that only hold the place of an account in the order. */
export const isAccountKey = (key: string) => key === OFFICE_KEY || /^u-\d+$/.test(key);

/** A row of the editor: account rows can only be moved here, their details are edited in the account. */
export type TeamRow = Person & { account: boolean };

/** Everyone in the order of the web; an account takes the place of its row or of a person of the same name. */
function lineup(): { member: Member; row: TeamRow }[] {
  const people = getContent("people");
  const users: Member[] = publicBrokers().map((u) => ({
    ...u,
    // until a photo is uploaded in the account, the one from the list stays
    photo_url: u.photo_url ?? people.find((p) => same(p.name, u.name))?.photo_url ?? PEOPLE.find((p) => same(p.name, u.name))?.photo_url ?? null,
    key: `u-${u.id}`,
  }));
  if (!users.length)
    users.push({ key: OFFICE_KEY, name: CONTACT.person, title: CONTACT.role, phone: CONTACT.phone, email: CONTACT.email, photo_url: "/photos/tym/maxmilian-dlabola.webp" });
  const row = (m: Member, account: boolean, hidden = false): TeamRow => ({
    key: m.key,
    name: m.name,
    title: m.title,
    phone: m.phone ?? "",
    email: m.email ?? "",
    photo_url: m.photo_url ?? null,
    hidden,
    account,
  });
  const waiting = new Set(users);
  const listed = people.flatMap((p) => {
    const u = users.find((x) => x.key === p.key) ?? users.find((x) => same(x.name, p.name));
    if (u) return waiting.delete(u) ? [{ member: u, row: row(u, true) }] : [];
    if (isAccountKey(p.key)) return []; // the account was switched off or hidden from the web
    const m: Member = { key: p.key, name: p.name, title: p.title, phone: p.phone, email: p.email, photo_url: p.photo_url };
    return [{ member: m, row: row(m, false, p.hidden) }];
  });
  const fresh = [...waiting].map((u) => ({ member: u, row: row(u, true) }));
  if (hasContent("people")) return [...listed, ...fresh];
  // nobody has set the order yet: the company directors first, then the brokers
  return [...fresh, ...listed].sort((a, b) => Number(isDirector(b.member)) - Number(isDirector(a.member)));
}

export const team = (): Member[] => lineup().flatMap((x) => (x.row.hidden ? [] : [x.member]));

export const teamRows = (): TeamRow[] => lineup().map((x) => x.row);

export const isDirector = (m: Pick<Member, "title">) => /jednatel/i.test(m.title);

export const memberByKey = (key: string): Member | null => team().find((m) => m.key === key) ?? null;
