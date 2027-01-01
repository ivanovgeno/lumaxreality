import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { canManageUser, type Role } from "@/lib/roles";
import { allLevels, allUsers, getUser } from "@/lib/users";
import { AdminNav } from "../../AdminNav";
import { teamRows } from "@/lib/team";
import { twoFactorOn } from "@/lib/totp";
import { resetTwoFactorAction } from "../../actions";
import { ResetPasswordForm, UserForm } from "../UserForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Účet · Administrace", robots: { index: false } };

export default async function Makler({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ulozeno?: string; role?: string; osoba?: string }>;
}) {
  const me = await requireOwner();
  const { id } = await params;
  const { ulozeno, role, osoba } = await searchParams;
  const wanted: Role = role === "admin" || (role === "owner" && me.role === "owner") ? role : "broker";
  const u = id === "novy" ? null : getUser(Number(id));
  if (id !== "novy" && !u) notFound();
  // an account for someone already on the web: what the team list knows is filled in, the photo carries over by the name
  const person = !u && osoba ? teamRows().find((p) => p.key === osoba && !p.account) : undefined;
  const others = allUsers()
    .filter((o) => o.active && o.id !== u?.id)
    .map((o) => ({ id: o.id, name: o.name }));

  return (
    <>
      <AdminNav active="makleri" user={me} />
      <main className="adm-wrap adm-main">
        <p className="crumbs">
          <Link href="/admin/makleri">← Tým a účty</Link>
        </p>
        {ulozeno ? (
          <p className="form-msg" data-kind="ok" role="status" style={{ marginBottom: 16 }}>
            Účet založen. Předejte e-mail a úvodní heslo, přihlášení je na adrese /admin.
          </p>
        ) : null}
        <div className="adm-head">
          <h1>{u ? u.name : wanted === "broker" ? "Nový makléř" : wanted === "admin" ? "Nový admin" : "Nový majitel"}</h1>
          {u ? (
            <Link className="link-arrow" href={`/admin/inzeraty?makler=${u.id}`}>
              Inzeráty
            </Link>
          ) : null}
        </div>
        <div className="adm-edit">
          {u && !canManageUser(me, u) ? (
            <div className="adm-card">
              <h2>Účet majitele</h2>
              <p>Tenhle účet, jeho heslo i ověření mění jen majitel. Jako admin spravujete všechno ostatní.</p>
            </div>
          ) : null}
          {!u || canManageUser(me, u) ? (
          <UserForm u={u ?? { role: wanted, name: person?.name, title: person?.title ?? (wanted === "admin" ? "administrátor" : undefined), phone: person?.phone, email: person?.email }} others={others} isSelf={u?.id === me.id} levels={allLevels()} myRole={me.role} />
          ) : null}
          {u && canManageUser(me, u) ? (
            <aside className="adm-side">
              <ResetPasswordForm id={u.id} />
              {u.id !== me.id && twoFactorOn(u.id) ? (
                <form action={resetTwoFactorAction} className="adm-card form">
                  <input type="hidden" name="id" value={u.id} />
                  <h2>Dvoufázové ověření</h2>
                  <p className="adm-hint">Vypněte ho, když člověk ztratil telefon i záložní kódy. Přihlásí se pak jen heslem a ověření si nastaví znovu.</p>
                  <button className="btn btn-line" type="submit">
                    Vypnout ověření
                  </button>
                </form>
              ) : null}
            </aside>
          ) : null}
        </div>
      </main>
    </>
  );
}
