import Link from "next/link";
import type { User } from "@/lib/users";
import { logout } from "./actions";

type Section = "inzeraty" | "poptavky" | "vykon" | "makleri" | "web" | "ucet";

export function AdminNav({ active, user }: { active: Section; user: User }) {
  const cur = (s: Section) => (active === s ? "page" : undefined);
  return (
    <header className="adm-bar">
      <div className="adm-wrap adm-bar-in">
        <Link href="/admin" className="brand">
          <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} />
        </Link>
        <nav aria-label="Administrace">
          <Link href="/admin" aria-current={cur("inzeraty")}>
            {user.role === "owner" ? "Inzeráty" : "Moje inzeráty"}
          </Link>
          <Link href="/admin/poptavky" aria-current={cur("poptavky")}>
            Poptávky
          </Link>
          <Link href="/admin/vykon" aria-current={cur("vykon")}>
            {user.role === "owner" ? "Výkon" : "Můj výkon"}
          </Link>
          {user.role === "owner" ? (
            <Link href="/admin/makleri" aria-current={cur("makleri")}>
              Makléři
            </Link>
          ) : null}
          {user.role === "owner" ? (
            <Link href="/admin/web" aria-current={cur("web")}>
              Web
            </Link>
          ) : null}
          <Link href="/" target="_blank">
            Zobrazit web
          </Link>
        </nav>
        <Link href="/admin/ucet" className="adm-me" aria-current={cur("ucet")}>
          {user.photo_url ? <img src={user.photo_url} alt="" /> : <span aria-hidden="true">{user.name.slice(0, 1)}</span>}
          <span>
            {user.name}
            <small>{user.role === "owner" ? "Majitel kanceláře" : "Makléř"}</small>
          </span>
        </Link>
        <form action={logout}>
          <button className="btn btn-line adm-sm" type="submit">
            Odhlásit
          </button>
        </form>
      </div>
    </header>
  );
}
