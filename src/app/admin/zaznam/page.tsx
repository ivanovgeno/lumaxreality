import type { Metadata } from "next";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { auditRows } from "@/lib/audit";
import { allUsers } from "@/lib/users";
import { AdminNav } from "../AdminNav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Záznam změn · Administrace", robots: { index: false } };

const SIZE = 50;
const when = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function Zaznam({ searchParams }: { searchParams: Promise<{ makler?: string; strana?: string }> }) {
  const me = await requireOwner();
  const q = await searchParams;
  const userId = Number(q.makler) || undefined;
  const page = Math.max(1, Math.floor(Number(q.strana)) || 1);
  const { rows, total } = auditRows({ userId, page, size: SIZE });
  const pages = Math.max(1, Math.ceil(total / SIZE));
  const to = (p: number) => `/admin/zaznam?${new URLSearchParams({ ...(userId ? { makler: String(userId) } : {}), strana: String(p) })}`;
  return (
    <>
      <AdminNav active="makleri" user={me} />
      <main className="adm-wrap adm-main">
        <p className="crumbs">
          <Link href="/admin/makleri">← Makléři</Link>
        </p>
        <div className="adm-head">
          <h1>Záznam změn</h1>
          <form className="adm-inline-row" action="/admin/zaznam">
            <select name="makler" defaultValue={userId ?? ""} aria-label="Čí změny zobrazit">
              <option value="">Všichni</option>
              {allUsers().map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <button className="btn btn-line adm-sm" type="submit">
              Zobrazit
            </button>
          </form>
        </div>
        <p className="adm-hint">Kdo se přihlásil a co v administraci změnil. Vidí to jen majitel a záznamy se po dvou letech mažou.</p>
        {rows.length ? (
          <ul className="adm-log">
            {rows.map((r) => (
              <li key={r.id} data-bad={r.action.startsWith("Neúspěšné") ? "true" : undefined}>
                <time className="tnum">{when.format(new Date(r.at.replace(" ", "T") + "Z"))}</time>
                <span>{r.user_name}</span>
                <div>
                  <strong>{r.action}</strong>
                  {r.target ? <span> {r.target}</span> : null}
                  {r.detail ? <small>{r.detail}</small> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-empty">Zatím tu nic není. Zapíše se každé přihlášení a každá změna od teď dál.</p>
        )}
        {pages > 1 ? (
          <nav className="adm-inline-row adm-log-pages" aria-label="Stránky záznamu">
            {page > 1 ? <Link className="btn btn-line adm-sm" href={to(page - 1)}>Novější</Link> : null}
            <span className="adm-hint tnum">
              Strana {page} z {pages}
            </span>
            {page < pages ? <Link className="btn btn-line adm-sm" href={to(page + 1)}>Starší</Link> : null}
          </nav>
        ) : null}
      </main>
    </>
  );
}
